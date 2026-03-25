import type {
  DocumentType,
  FormularioData,
  Identificador,
  IdentificadorTipo,
} from "@/types/document";
import { NELMAC_TERMO_OPTIONS } from "@/types/document";

/* ═══════════════════════════════════════════════
   UTILIDADES INTERNAS
   ═══════════════════════════════════════════════ */
function norm(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

/** Retorna as linhas próximas (±janela) de uma linha que contenha o rótulo. */
function linhasProximas(
  linhas: string[],
  rotulo: RegExp,
  janela = 3
): string[] {
  const resultado: string[] = [];
  for (let i = 0; i < linhas.length; i++) {
    if (rotulo.test(norm(linhas[i]!))) {
      const inicio = Math.max(0, i - 1);
      const fim = Math.min(linhas.length - 1, i + janela);
      for (let j = inicio; j <= fim; j++) {
        resultado.push(linhas[j]!);
      }
    }
  }
  return resultado;
}

/* ═══════════════════════════════════════════════
   NOME DO COLABORADOR
   ═══════════════════════════════════════════════ */

const REJEITAR_NOME = [
  "CONSORCIO", "CLARO", "CNPJ", "CPF/CNPJ", "TELECOM", "TELECOMUNICACOES",
  "ENDERECO", "SAO PAULO", "VENCIMENTO", "CLIENTE", "EMPRESA", "LTDA",
  "S.A", " SA ", "PREFEITURA", "MUNICIPIO", "GOVERNO", "DIRETORIA",
  "GERENCIA", "COORDENACAO", "SETOR", "DEPARTAMENTO", "CNPJ",
  "INSCRICAO", "RAZAO SOCIAL", "FISCAL", "RG-SUP", "REQUISICAO",
  "TERMO DE", "DESCRICAO", "EQUIPAMENTO", "PATRIMONIO",
];

function ehNomeValido(linha: string): boolean {
  const n = norm(linha).trim();
  // deve ter entre 2 e 6 palavras
  const palavras = n.split(/\s+/).filter(Boolean);
  if (palavras.length < 2 || palavras.length > 6) return false;
  // todas as palavras devem ser alfabéticas (com acentos)
  if (!palavras.every((p) => /^[A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ]+$/.test(p))) return false;
  // sem termos institucionais/rejeição
  if (REJEITAR_NOME.some((r) => n.includes(r))) return false;
  // pelo menos uma palavra com mais de 2 letras
  if (!palavras.some((p) => p.length > 2)) return false;
  return true;
}

const LABELS_NOME =
  /(?:COLABORADOR|FUNCIONARIO|RESPONSAVEL|RECEBEDOR|USUARIO|NOME\s*DO\s*COLABORADOR|NOME\s*DO\s*FUNCIONARIO|NOME\s*COMPLETO|^NOME)[:\s]/;

export function extractPersonName(texto: string): string {
  const linhas = texto.split(/\n/);

  /* 1ª tentativa: logo após os rótulos de nome */
  const proximasLabel = linhasProximas(linhas, LABELS_NOME, 2);
  for (const linha of proximasLabel) {
    const semLabel = norm(linha)
      .replace(
        /(?:COLABORADOR|FUNCIONARIO|RESPONSAVEL|RECEBEDOR|USUARIO|NOME\s*DO\s*COLABORADOR|NOME\s*DO\s*FUNCIONARIO|NOME\s*COMPLETO|^NOME)[:\s]*/,
        ""
      )
      .trim();
    if (ehNomeValido(semLabel)) return semLabel;
    if (ehNomeValido(norm(linha).trim())) return norm(linha).trim();
  }

  /* 2ª tentativa: padrão "EU, NOME, MATRÍCULA/CARGO..." */
  const reEu = /EU,?\s+([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ][A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ\s]{8,55}),?\s+(?:MATRICULA|CARGO|RG|CPF|PORTADOR)/;
  const mEu = reEu.exec(norm(texto));
  if (mEu?.[1] && ehNomeValido(mEu[1])) return mEu[1].trim();

  /* 3ª tentativa: varredura linha a linha, corpo do documento (evita rodapé) */
  const corpo = linhas.slice(0, Math.ceil(linhas.length * 0.80));
  for (const linha of corpo) {
    const n = norm(linha).trim();
    if (n.length >= 8 && n.length <= 60 && ehNomeValido(n)) return n;
  }

  return "";
}

/* ═══════════════════════════════════════════════
   PATS
   ═══════════════════════════════════════════════ */
export function extractPATs(texto: string): string[] {
  const t = norm(texto);
  const vistos = new Set<string>();
  const resultado: string[] = [];

  // Aceita: PAT414, PAT 414, PAT: 414, PAT-414, PAT–414
  const re = /P\s*A\s*T\s*[:\-–]?\s*(\d{2,6})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) {
      vistos.add(v);
      resultado.push(v);
    }
  }

  // Variante: PATRIMONIO: 414
  const reP = /PATRIMONI[OÔ]\s*[:\-–]?\s*N[oº]?\s*[:\-–]?\s*(\d{4,8})/gi;
  while ((m = reP.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) {
      vistos.add(v);
      resultado.push(v);
    }
  }

  return resultado;
}

/* ═══════════════════════════════════════════════
   SÉRIES
   ═══════════════════════════════════════════════ */
export function extractSeries(texto: string): string[] {
  const t = norm(texto);
  const vistos = new Set<string>();
  const resultado: string[] = [];

  const re = /(?:S[EÉ]RIE|NUMERO\s+DE\s+S[EÉ]RIE|N[UÚ]M\.\s*S[EÉ]RIE|S\/N)\s*[:\-–]?\s*([A-Z0-9][A-Z0-9\-]{4,})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) {
      vistos.add(v);
      resultado.push(v);
    }
  }

  return resultado;
}

/* ═══════════════════════════════════════════════
   NELMACS
   ═══════════════════════════════════════════════ */
export function extractNelmacs(texto: string): string[] {
  const t = norm(texto);
  const vistos = new Set<string>();
  const resultado: string[] = [];

  const re = /NELMAC\s*[:\-–#]?\s*(\d{2,8})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) {
      vistos.add(v);
      resultado.push(v);
    }
  }

  return resultado;
}

/* ═══════════════════════════════════════════════
   IMEIs
   ═══════════════════════════════════════════════ */
export function extractIMEIs(texto: string): string[] {
  const t = norm(texto);
  const vistos = new Set<string>();
  const resultado: string[] = [];

  const re = /IMEI\s*[:\-–]?\s*(\d{10,20})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) {
      vistos.add(v);
      resultado.push(v);
    }
  }

  return resultado;
}

/* ═══════════════════════════════════════════════
   CAMPOS DA CLARO
   ═══════════════════════════════════════════════ */
const MESES_PT: Record<string, string> = {
  JANEIRO: "01", FEVEREIRO: "02", MARCO: "03", MARÇO: "03",
  ABRIL: "04", MAIO: "05", JUNHO: "06", JULHO: "07",
  AGOSTO: "08", SETEMBRO: "09", OUTUBRO: "10",
  NOVEMBRO: "11", DEZEMBRO: "12",
};

export function extractClaroFields(texto: string): {
  competencia: string;
  codigo: string;
} {
  const t = norm(texto);
  const linhas = t.split(/\n/);

  /* ── COMPETÊNCIA ── */
  let competencia = "";

  // "Mês Referência: Fevereiro/2026" ou "Mês: fevereiro de 2026"
  const reMes =
    /(?:MES\s*(?:REFERENCIA|DE\s*REFERENCIA|:)\s*)?(\b(?:JANEIRO|FEVEREIRO|MARCO|MARÇO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\b)\s*[/\-DE\s]+\s*(20\d{2})/i;

  // procurar nas linhas próximas ao rótulo primeiro
  const lsMes = linhasProximas(linhas, /MES\s*(?:REFERENCIA|DE\s*REFERENCIA|:)/, 2);
  for (const l of lsMes) {
    const m = reMes.exec(norm(l));
    if (m) {
      const num = MESES_PT[norm(m[1]!)];
      if (num) { competencia = `${num}${m[2]!}`; break; }
    }
  }

  // fallback: varrer o texto inteiro
  if (!competencia) {
    const m = reMes.exec(t);
    if (m) {
      const num = MESES_PT[norm(m[1]!)];
      if (num) competencia = `${num}${m[2]!}`;
    }
  }

  // fallback numérico: "02/2026"
  if (!competencia) {
    const m = /\b(0[1-9]|1[0-2])\s*[/\-]\s*(20\d{2})\b/.exec(t);
    if (m) competencia = `${m[1]!}${m[2]!}`;
  }

  /* ── CÓDIGO ── */
  let codigo = "";

  // "003/406077330" → "406077330"
  const m1 = /\b003\s*[/\-]\s*(\d{6,12})\b/.exec(t);
  if (m1) { codigo = m1[1]!.trim(); }

  if (!codigo) {
    // "Código NET: 406077330" ou "Código: 406077330"
    const m2 = /C[OÓ]DIGO\s*(?:NET)?\s*[:\-–]?\s*(003\s*[/\-]\s*)?(\d{6,12})/.exec(t);
    if (m2) {
      // remover prefixo 003/ se existir
      codigo = m2[2]!.trim();
    }
  }

  return { competencia, codigo };
}

/* ═══════════════════════════════════════════════
   OBJETO — REQUISIÇÕES
   ═══════════════════════════════════════════════ */

// Rótulos que precedem o objeto
const LABELS_OBJETO =
  /(?:OBJETO|DESCRICAO\s*DO\s*(?:SERVICO|MATERIAL|PEDIDO)|DESCRICAO\s*DO\s*OBJETO|MATERIAL\s*SOLICITADO|SERVICO\s*SOLICITADO|ITEM\s*SOLICITADO)\s*[:\-–]?\s*/;

// Termos a rejeitar (administrativos, assinaturas, datas, aprovações)
const REJEITAR_OBJETO = [
  "ASSINATURA", "DATA:", "APROVADO", "VISTO", "RESPONSAVEL",
  "EMPRESA", "CNPJ", "SOLICITANTE", "SUPERVISOR", "GERENTE",
  "MATRICULA", "CARGO",
];

export function extractObject(texto: string, tipo: DocumentType): string {
  const linhas = texto.split(/\n/);

  /* 1ª tentativa: próximo ao rótulo de objeto */
  const proximas = linhasProximas(linhas, LABELS_OBJETO, 3);
  for (const linha of proximas) {
    const limpa = norm(linha)
      .replace(LABELS_OBJETO, "")
      .trim();
    if (
      limpa.length >= 5 &&
      limpa.length <= 120 &&
      !REJEITAR_OBJETO.some((r) => limpa.includes(r))
    ) {
      return limpa;
    }
  }

  /* 2ª tentativa (requisição de serviço): linhas logo abaixo do título */
  if (tipo === "requisicao-servico") {
    const tituloIdx = linhas.findIndex((l) =>
      norm(l).includes("REQUISICAO DE SERVICO")
    );
    if (tituloIdx >= 0) {
      for (let i = tituloIdx + 1; i <= tituloIdx + 5 && i < linhas.length; i++) {
        const l = norm(linhas[i]!).trim();
        if (
          l.length >= 5 &&
          l.length <= 120 &&
          !REJEITAR_OBJETO.some((r) => l.includes(r))
        ) {
          return l;
        }
      }
    }
  }

  /* 3ª tentativa (requisição de materiais): área central do documento */
  if (tipo === "requisicao-materiais") {
    const corpo = linhas.slice(
      Math.floor(linhas.length * 0.2),
      Math.ceil(linhas.length * 0.75)
    );
    for (const linha of corpo) {
      const l = norm(linha).trim();
      if (
        l.length >= 8 &&
        l.length <= 120 &&
        !REJEITAR_OBJETO.some((r) => l.includes(r)) &&
        !/^\d+$/.test(l)
      ) {
        return l;
      }
    }
  }

  return "";
}

/* ═══════════════════════════════════════════════
   IDENTIFICADORES MISTOS (Devolução)
   ═══════════════════════════════════════════════ */
export function extractIdentificadores(texto: string): Identificador[] {
  const t = norm(texto);
  const resultado: Identificador[] = [];
  let idx = 0;

  const reMap: Array<[IdentificadorTipo, RegExp]> = [
    ["PAT",    /P\s*A\s*T\s*[:\-–]?\s*(\d{2,6})/gi],
    ["NELMAC", /NELMAC\s*[:\-–#]?\s*(\d{2,8})/gi],
    ["SÉRIE",  /(?:S[EÉ]RIE|NUMERO\s+DE\s+S[EÉ]RIE|S\/N)\s*[:\-–]?\s*([A-Z0-9][A-Z0-9\-]{4,})/gi],
    ["IMEI",   /IMEI\s*[:\-–]?\s*(\d{10,20})/gi],
  ];

  const vistos = new Set<string>();
  for (const [tipo, re] of reMap) {
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(t)) !== null) {
      const chave = `${tipo}:${m[1]!.trim()}`;
      if (!vistos.has(chave)) {
        vistos.add(chave);
        resultado.push({ id: String(++idx), tipo, valor: m[1]!.trim() });
      }
    }
  }

  return resultado;
}

/* ═══════════════════════════════════════════════
   TERMO NELMAC
   ═══════════════════════════════════════════════ */
export function extractTermoNelmac(texto: string): string {
  const t = norm(texto);
  for (const termo of NELMAC_TERMO_OPTIONS) {
    if (t.includes(norm(termo))) return termo;
  }
  return NELMAC_TERMO_OPTIONS[0]!;
}

/* ═══════════════════════════════════════════════
   AVALIAÇÃO DE CONFIANÇA
   ═══════════════════════════════════════════════ */
export function avaliarConfiancaFormulario(
  tipo: DocumentType,
  formulario: Partial<FormularioData>
): { confianca: number; camposFaltando: string[] } {
  const f = formulario as Record<string, unknown>;
  const faltando: string[] = [];

  const check = (campo: string, label: string, isList = false) => {
    if (isList) {
      const v = f[campo] as unknown[];
      if (!v || v.length === 0) faltando.push(label);
    } else {
      if (!f[campo] || String(f[campo]).trim() === "") faltando.push(label);
    }
  };

  switch (tipo) {
    case "desktop":
    case "notebook":
    case "monitor":
      check("nome", "nome do colaborador");
      check("pats", "PATs", true);
      break;
    case "radio":
      check("nome", "nome do colaborador");
      check("series", "séries", true);
      break;
    case "nelmac":
      check("termo", "tipo de termo");
      check("nome", "nome do colaborador");
      check("nelmacs", "NELMACs", true);
      break;
    case "celular":
      check("nome", "nome do colaborador");
      break;
    case "devolucao":
      check("nome", "nome do colaborador");
      check("identificadores", "identificadores", true);
      break;
    case "requisicao-materiais":
    case "requisicao-servico":
      check("objeto", "objeto");
      break;
    case "contas-claro":
      check("competencia", "competência");
      check("codigo", "código");
      break;
  }

  const confianca = Math.max(0, Math.round(100 - (faltando.length / 3) * 100));
  return { confianca, camposFaltando: faltando };
}

/* ═══════════════════════════════════════════════
   EXTRATOR PRINCIPAL POR TIPO (2ª etapa)
   ═══════════════════════════════════════════════ */
export function extractFieldsByType(
  texto: string,
  tipo: DocumentType
): Partial<FormularioData> {
  const base = { tipo } as Partial<FormularioData>;

  switch (tipo) {
    case "desktop":
    case "notebook":
    case "monitor":
      return {
        ...base,
        nome: extractPersonName(texto),
        pats: extractPATs(texto),
      } as Partial<FormularioData>;

    case "radio":
      return {
        ...base,
        nome: extractPersonName(texto),
        series: extractSeries(texto),
      } as Partial<FormularioData>;

    case "nelmac":
      return {
        ...base,
        termo: extractTermoNelmac(texto),
        nome: extractPersonName(texto),
        nelmacs: extractNelmacs(texto),
        pats: extractPATs(texto),
      } as Partial<FormularioData>;

    case "celular":
      return {
        ...base,
        nome: extractPersonName(texto),
      } as Partial<FormularioData>;

    case "devolucao":
      return {
        ...base,
        nome: extractPersonName(texto),
        identificadores: extractIdentificadores(texto),
      } as Partial<FormularioData>;

    case "requisicao-materiais":
      return {
        ...base,
        objeto: extractObject(texto, tipo),
      } as Partial<FormularioData>;

    case "requisicao-servico":
      return {
        ...base,
        objeto: extractObject(texto, tipo),
      } as Partial<FormularioData>;

    case "contas-claro": {
      const { competencia, codigo } = extractClaroFields(texto);
      return {
        ...base,
        competencia,
        codigo,
      } as Partial<FormularioData>;
    }

    default:
      return base;
  }
}

/* ═══════════════════════════════════════════════
   ALIASES para retrocompatibilidade com autoPreencher.ts
   ═══════════════════════════════════════════════ */
export const extrairCampos = extractFieldsByType;
export const extrairNomeColaborador = extractPersonName;
export const extrairPats = extractPATs;
export const extrairSeries = extractSeries;
export const extrairNelmacs = extractNelmacs;
export const extrairIdentificadores = extractIdentificadores;
export const extrairCompetenciaClaro = (t: string) =>
  extractClaroFields(t).competencia;
export const extrairCodigoClaro = (t: string) => extractClaroFields(t).codigo;
export const extrairObjeto = extractObject;
export const extrairTermoNelmac = extractTermoNelmac;
