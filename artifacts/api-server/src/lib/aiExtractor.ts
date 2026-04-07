import OpenAI from "openai";
import { logger } from "./logger";
import { getExamples, type ApprovedExample } from "./examplesStore";
import { logAiUsage, estimateAiCost } from "./usageTracker";

const AI_TIMEOUT_MS = 30_000;

const AI_SUPPORTED_TYPES = new Set([
  "radio",
  "requisicao-materiais",
  "requisicao-servico",
  "devolucao",
  "nelmac",
  "desktop",
  "notebook",
  "monitor",
  "celular",
  "contas-claro",
  "nfe",
]);

export interface AiExtractionInput {
  docType: string;
  pages: string[];
  pageImages?: string[];
}

export interface AiExtractionResult {
  docType: string;
  collaboratorName: string | null;
  pats: string[];
  nelmacs: string[];
  series: string[];
  imeis: string[];
  object: string | null;
  reviewNeeded: boolean;
  usedModel: string;
}

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    docType: { type: "string" },
    collaboratorName: { type: ["string", "null"] },
    pats: { type: "array", items: { type: "string" } },
    nelmacs: { type: "array", items: { type: "string" } },
    series: { type: "array", items: { type: "string" } },
    imeis: { type: "array", items: { type: "string" } },
    object: { type: ["string", "null"] },
    reviewNeeded: { type: "boolean" },
  },
  required: [
    "docType",
    "collaboratorName",
    "pats",
    "nelmacs",
    "series",
    "imeis",
    "object",
    "reviewNeeded",
  ],
  additionalProperties: false,
};

function buildFewShotSection(examples: ApprovedExample[]): string {
  if (examples.length === 0) return "";
  const blocks = examples.map((ex, i) => {
    const fieldLines = Object.entries(ex.fields)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `  ${k}: ${String(v)}`)
      .join("\n");
    const snippet = ex.ocrSnippet ? `OCR: ${ex.ocrSnippet.slice(0, 300)}\n` : "";
    return `--- Exemplo ${i + 1} (aprovado) ---\n${snippet}Campos aceitos:\n${fieldLines}\nNome gerado: ${ex.nomeFinal}`;
  });
  return `\nEXEMPLOS DE EXTRAÇÕES ANTERIORES APROVADAS PELO USUÁRIO (use como referência de qualidade):\n${blocks.join("\n\n")}\n`;
}

function buildSystemPrompt(docType: string, examples: ApprovedExample[] = []): string {
  const typeInstructions: Record<string, string> = {
    radio: `
TIPO: Rádio de Comunicação
- A PÁGINA 1 contém o número de série do rádio. Extraia o campo "series".
- A PÁGINA 2 contém o nome do colaborador. Procure especificamente pelo rótulo "Nome do usuário:" ou "Nome:".
- NUNCA use o cabeçalho, assinatura, rodapé ou campo de observações como nome do colaborador.
- O nome deve ser completo, em maiúsculas, sem cargos ou títulos.`,

    "requisicao-materiais": `
TIPO: Requisição de Materiais
- Extraia o campo "object" a partir dos ITENS DA TABELA de materiais visível na imagem ou no texto.
- Olhe principalmente a coluna "DESCRIÇÃO" ou "ITEM" da tabela.
- Resuma semanticamente as categorias principais dos itens em MAIÚSCULAS.
- Exemplos: "CABO DE REDE", "BATERIAS E ESTABILIZADOR", "NOBREAK E CABO USB".
- Se não conseguir identificar nenhum item da tabela, retorne object=null (NUNCA use "NAO IDENTIFICADO").
- Não use o título do documento como objeto.`,

    "requisicao-servico": `
TIPO: Requisição de Serviço
- Extraia o campo "object" a partir da DESCRIÇÃO PRINCIPAL do serviço solicitado.
- Use o detalhamento apenas como complemento.
- Corrija erros de OCR óbvios (ex: "MOTAROTA" → "MOTOROLA", "COMUNICACAO" → "COMUNICACAO").
- Se não conseguir identificar, retorne object=null (NUNCA use "NAO IDENTIFICADO").
- Exemplo esperado: "MANUTENCAO DE RADIO DE COMUNICACAO MOTOROLA"`,

    desktop: `
TIPO: Termo de Responsabilidade de Desktop
- Extraia o nome do colaborador do campo rotulado "Nome", "Nome do Colaborador" ou "Responsável".
- NUNCA use o cabeçalho, rodapé, assinatura ou cargo como nome.
- Extraia os números de PAT/Patrimônio do equipamento — geralmente precedidos de "PAT", "PATRIMÔNIO" ou "N° PAT".
  Coloque apenas o número no array "pats" (ex: "12345", "6789").
- Se não encontrar o nome, retorne collaboratorName=null e reviewNeeded=true.`,

    notebook: `
TIPO: Termo de Responsabilidade de Notebook
- Extraia o nome do colaborador do campo rotulado "Nome", "Nome do Colaborador" ou "Responsável".
- NUNCA use o cabeçalho, rodapé, assinatura ou cargo como nome.
- Extraia os números de PAT/Patrimônio do equipamento — geralmente precedidos de "PAT", "PATRIMÔNIO" ou "N° PAT".
  Coloque apenas o número no array "pats" (ex: "12345", "6789").
- Se não encontrar o nome, retorne collaboratorName=null e reviewNeeded=true.`,

    monitor: `
TIPO: Termo de Responsabilidade de Monitor
- Extraia o nome do colaborador do campo rotulado "Nome", "Nome do Colaborador" ou "Responsável".
- NUNCA use o cabeçalho, rodapé, assinatura ou cargo como nome.
- Extraia os números de PAT/Patrimônio do monitor — geralmente precedidos de "PAT", "PATRIMÔNIO" ou "N° PAT".
  Coloque apenas o número no array "pats" (ex: "12345", "6789").
- Se não encontrar o nome, retorne collaboratorName=null e reviewNeeded=true.`,

    celular: `
TIPO: Termo de Responsabilidade de Celular / Linha Telefônica
- Extraia o nome do colaborador do campo rotulado "Nome", "Nome do Colaborador", "Usuário" ou similar.
- NUNCA use o cabeçalho, rodapé, assinatura ou cargo como nome.
- O nome deve ser completo, em maiúsculas, sem títulos ou cargos.
- Se não encontrar o nome, retorne collaboratorName=null e reviewNeeded=true.`,

    nfe: `
TIPO: Nota Fiscal Eletrônica (NFE / DANFE)
- Extraia o número da nota fiscal e coloque como único elemento em "pats".
  Aceite formatos: "N° 006349", "N.000248676", "NF-e Nº 123456".
  Remova zeros à esquerda: "006349" → "6349", "000248676" → "248676".
  Coloque apenas o número (ex: "6349", "248676") em pats[0].
- Extraia o objeto/resumo dos produtos ou serviços em "object".
  Priorize a seção "DADOS DOS PRODUTOS/SERVIÇOS" ou "DESCRIÇÃO DOS ITENS".
  Resuma semanticamente e em MAIÚSCULAS:
    - Se houver computador + monitor → ex: "MICRO COMPUTADOR I5 E MONITOR 24 LENOVO"
    - Se for toner/cartuchos → "CARTUCHOS DE TONER"
    - Se for periféricos → "TECLADOS E MOUSES"
  Ignore dados fiscais, chave de acesso, CNPJ, protocolo, destinatário e rodapé.
- Se não encontrar o número, retorne pats=[] e reviewNeeded=true.`,

    "contas-claro": `
TIPO: Fatura / Conta da Claro
- Extraia a data de VENCIMENTO da fatura (campo "Vencimento") e coloque em "object".
  Formato obrigatório: "MMYYYY" (mês e ano do vencimento, sem separador, 6 dígitos).
  Ex: Vencimento 25/03/2026 → "032026". Vencimento 25/01/2026 → "012026".
  Se o vencimento for DD/MM/YYYY, use apenas o mês (MM) e o ano (YYYY).
  NÃO use o campo "Mês Referência" — use SOMENTE o Vencimento.
- Extraia o código da conta/cliente Claro (campo "Código", "Código NET" ou "Conta") e coloque em "pats" como único elemento.
  Remova o prefixo "003/" se existir. Ex: "003/406077330" → "406077330".
  Coloque apenas o número final, sem traços, barras ou espaços.
- Se não encontrar o vencimento, retorne object=null e reviewNeeded=true.`,

    nelmac: `
TIPO: Termo de Responsabilidade / NELMAC
- Extraia o nome do colaborador do campo rotulado "Nome", "Nome do Colaborador" ou similar.
- NUNCA use o cabeçalho, rodapé, assinatura ou cargo como nome.
- O nome deve ser completo, em maiúsculas, sem títulos ou cargos.
- Extraia os números NELMAC — geralmente precedidos pela palavra "NELMAC" seguida de número (ex: "NELMAC 1302").
  Coloque apenas o número no array "nelmacs" (ex: "1302", "2079").
- Se não encontrar o nome, retorne collaboratorName=null e reviewNeeded=true.`,

    devolucao: `
TIPO: Termo de Devolução
- O nome do colaborador deve vir do campo rotulado "Nome" no formulário.
- NUNCA use o cabeçalho do documento como nome.
- Extraia identificadores do conteúdo do formulário com atenção aos tipos:
  * PAT/PATRIMÔNIO: código patrimonial interno da empresa — geralmente um número curto (ex: "12345", "PAT001"). Coloque em "pats".
  * SÉRIE: número de série do fabricante — alfanumérico, formato do fabricante (ex: "CML2-211", "SN-2024-001"). Coloque em "series".
  * IMEI: número de 15 dígitos de celulares. Coloque em "imeis".
  * LINHA: número de telefone celular brasileiro (10 ou 11 dígitos). Quando aparecer "LINHA", "CHIP" ou número de telefone, coloque os dígitos em "series" com prefixo "LINHA:" (ex: "LINHA:11919476323"). NÃO confunda com IMEI.
- Se o documento listar apenas números de série (sem PAT explícito), coloque em "series", não em "pats".`,
  };

  const typeRule = typeInstructions[docType] ?? `TIPO: ${docType}`;
  const fewShot = buildFewShotSection(examples);

  return `Você é um extrator de campos estruturados para documentos de TI corporativa.

REGRAS GERAIS:
- Não invente valores. Se não encontrar, retorne null ou array vazio.
- Ignore cabeçalho institucional, rodapé, assinatura e carimbo como fontes de nome.
- Priorize campos com rótulos explícitos no formulário.
- Se houver dúvida sobre um campo obrigatório, retorne null e defina reviewNeeded=true.
- Retorne SOMENTE o JSON no schema definido. Nenhum texto extra.
- Todos os textos extraídos devem estar em MAIÚSCULAS e sem acentos.
- Não renomeie o arquivo. Apenas extraia os campos.

${typeRule}${fewShot}`;
}

function buildUserPrompt(docType: string, pages: string[]): string {
  const pageBlocks = pages
    .map((text, i) => `=== PÁGINA ${i + 1} ===\n${text}`)
    .join("\n\n");

  return `Documento do tipo: ${docType}

Texto extraído via OCR por página:

${pageBlocks}

Extraia os campos conforme o schema JSON definido.`;
}

function validateResult(data: unknown): data is Omit<AiExtractionResult, "usedModel"> {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d["docType"] === "string" &&
    (d["collaboratorName"] === null || typeof d["collaboratorName"] === "string") &&
    Array.isArray(d["pats"]) &&
    Array.isArray(d["nelmacs"]) &&
    Array.isArray(d["series"]) &&
    Array.isArray(d["imeis"]) &&
    (d["object"] === null || typeof d["object"] === "string") &&
    typeof d["reviewNeeded"] === "boolean"
  );
}

function getModels(): { primary: string; fallback: string } {
  return {
    primary: process.env["OPENAI_AI_PRIMARY_MODEL"] ?? "gpt-4o-mini",
    fallback: process.env["OPENAI_AI_FALLBACK_MODEL"] ?? "gpt-4o-mini",
  };
}

function isModelError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: number; message?: string };
  return (
    e.status === 404 ||
    e.status === 400 ||
    (typeof e.message === "string" &&
      (e.message.includes("model") || e.message.includes("does not exist")))
  );
}

interface ModelCallResult {
  extracted: Omit<AiExtractionResult, "usedModel">;
  inputTokens: number;
  outputTokens: number;
}

async function callModel(
  client: OpenAI,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  signal: AbortSignal,
  pageImages?: string[]
): Promise<ModelCallResult> {
  /* Monta conteúdo do usuário: texto + imagens opcionais */
  type ContentPart =
    | { type: "input_text"; text: string }
    | { type: "input_image"; image_url: string; detail: "low" | "high" | "auto" | "original" };

  const userContent: ContentPart[] = [{ type: "input_text", text: userPrompt }];

  if (pageImages && pageImages.length > 0) {
    for (const b64 of pageImages) {
      if (b64) {
        userContent.push({
          type: "input_image",
          image_url: `data:image/jpeg;base64,${b64}`,
          detail: "auto",
        });
      }
    }
  }

  const response = await client.responses.create(
    {
      model,
      input: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "ai_extraction_result",
          strict: true,
          schema: RESPONSE_SCHEMA,
        },
      },
    },
    { signal }
  );

  const inputTokens = (response.usage as { input_tokens?: number } | null)?.input_tokens ?? 0;
  const outputTokens = (response.usage as { output_tokens?: number } | null)?.output_tokens ?? 0;

  const raw = response.output_text;
  if (!raw) throw new Error("IA retornou resposta vazia.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`IA retornou JSON inválido: ${raw.slice(0, 200)}`);
  }

  if (!validateResult(parsed)) {
    throw new Error("Resposta da IA não corresponde ao schema esperado.");
  }

  return { extracted: parsed, inputTokens, outputTokens };
}

export function isAiSupportedType(docType: string): boolean {
  return AI_SUPPORTED_TYPES.has(docType);
}

/**
 * Remove valores que são claramente rótulos de formulário, não valores reais.
 * Ex: "TAG NUMBER -", "PATRIMÔNIO:", "SERIAL NUMBER -"
 */
function limparIdentificadores(valores: string[]): string[] {
  const LABEL_WORDS = new Set([
    "NUMBER", "NUMERO", "TAG", "PATRIMONIO", "PAT", "SERIE",
    "SERIAL", "IMEI", "NELMAC", "FIELD", "CAMPO", "LABEL",
  ]);

  return valores.filter((v) => {
    const trimmed = v.trim();
    if (!trimmed || trimmed.endsWith("-") || trimmed.endsWith(":")) return false;
    /* Se tem espaço E alguma palavra é um rótulo típico → provavelmente é label */
    if (trimmed.includes(" ")) {
      const words = trimmed.toUpperCase().split(/\s+/);
      if (words.some((w) => LABEL_WORDS.has(w))) return false;
    }
    return true;
  });
}

export async function extractWithAi(
  input: AiExtractionInput
): Promise<AiExtractionResult> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new Error("OPENAI_API_KEY não configurada.");

  const client = new OpenAI({ apiKey });
  const { primary, fallback } = getModels();

  const examples = getExamples(input.docType, 3);
  const systemPrompt = buildSystemPrompt(input.docType, examples);
  const userPrompt = buildUserPrompt(input.docType, input.pages);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const hasImages = (input.pageImages?.length ?? 0) > 0;
    logger.info({ docType: input.docType, model: primary, hasImages }, "Extração via IA — modelo primário");

    /* Tenta com o modelo primário */
    try {
      const { extracted, inputTokens, outputTokens } = await callModel(
        client, primary, systemPrompt, userPrompt, controller.signal, input.pageImages
      );
      const result = {
        ...extracted,
        pats: limparIdentificadores(extracted.pats),
        nelmacs: limparIdentificadores(extracted.nelmacs),
        series: limparIdentificadores(extracted.series),
        imeis: limparIdentificadores(extracted.imeis),
      };
      logAiUsage({
        ts: new Date().toISOString(),
        docType: input.docType,
        model: primary,
        inputTokens,
        outputTokens,
        estimatedCostUsd: estimateAiCost(primary, inputTokens, outputTokens),
        status: "ok",
      });
      logger.info({ docType: input.docType, model: primary, reviewNeeded: result.reviewNeeded, inputTokens, outputTokens, result }, "IA concluída");
      return { ...result, usedModel: primary };
    } catch (primaryErr) {
      /* Fallback apenas se o erro for de modelo (não de quota/auth/timeout) */
      if (!isModelError(primaryErr)) {
        logAiUsage({
          ts: new Date().toISOString(),
          docType: input.docType,
          model: primary,
          inputTokens: 0,
          outputTokens: 0,
          estimatedCostUsd: 0,
          status: "error",
        });
        throw primaryErr;
      }

      logger.warn(
        { docType: input.docType, primaryModel: primary, fallbackModel: fallback, err: primaryErr },
        "Modelo primário indisponível — usando fallback"
      );

      const { extracted: extFallback, inputTokens: inFb, outputTokens: outFb } = await callModel(
        client, fallback, systemPrompt, userPrompt, controller.signal, input.pageImages
      );
      const resultFallback = {
        ...extFallback,
        pats: limparIdentificadores(extFallback.pats),
        nelmacs: limparIdentificadores(extFallback.nelmacs),
        series: limparIdentificadores(extFallback.series),
        imeis: limparIdentificadores(extFallback.imeis),
      };
      logAiUsage({
        ts: new Date().toISOString(),
        docType: input.docType,
        model: fallback,
        inputTokens: inFb,
        outputTokens: outFb,
        estimatedCostUsd: estimateAiCost(fallback, inFb, outFb),
        status: "fallback",
      });
      logger.info({ docType: input.docType, model: fallback, reviewNeeded: resultFallback.reviewNeeded, inputTokens: inFb, outputTokens: outFb }, "IA concluída (fallback)");
      return { ...resultFallback, usedModel: fallback };
    }
  } finally {
    clearTimeout(timer);
  }
}
