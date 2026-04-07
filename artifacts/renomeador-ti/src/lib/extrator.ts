import type {
  DocumentType,
  FormularioData,
  Identificador,
  IdentificadorTipo,
} from "@/types/document";
import { NELMAC_TERMO_OPTIONS } from "@/types/document";

/* ═══════════════════════════════════════════════
   UTILIDADES
   ═══════════════════════════════════════════════ */
function norm(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function limparEspacos(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Retorna as linhas da janela ao redor da primeira ocorrência do rótulo. */
function linhasAposLabel(
  texto: string,
  labelRe: RegExp,
  janela = 3
): string[] {
  const linhas = texto.split(/\n/);
  for (let i = 0; i < linhas.length; i++) {
    if (labelRe.test(norm(linhas[i]!))) {
      return linhas.slice(i, Math.min(linhas.length, i + janela + 1));
    }
  }
  return [];
}

/** Extrai o texto que vem logo após um label na mesma linha ou na próxima. */
function valorAposLabel(texto: string, labelRe: RegExp): string {
  const linhas = texto.split(/\n/);
  for (let i = 0; i < linhas.length; i++) {
    const ln = norm(linhas[i]!);
    if (labelRe.test(ln)) {
      // valor na mesma linha após o label
      const mInline = ln.replace(labelRe, "").trim();
      if (mInline.length > 1) return mInline;
      // valor na próxima linha
      const next = linhas[i + 1] ? norm(linhas[i + 1]!).trim() : "";
      if (next.length > 1) return next;
    }
  }
  return "";
}

/** Extrai o bloco de texto entre um cabeçalho de seção e o próximo. */
function extrairBloco(texto: string, inicioRe: RegExp): string {
  const t = norm(texto);
  const linhas = t.split(/\n/);
  let dentro = false;
  const bloco: string[] = [];
  for (const linha of linhas) {
    if (!dentro && inicioRe.test(linha)) { dentro = true; continue; }
    if (dentro) {
      // Para no próximo cabeçalho maiúsculo relevante ou linha em branco dupla
      if (/^[A-Z]{4,}/.test(linha) && !inicioRe.test(linha) && linha.length < 60) break;
      bloco.push(linha);
    }
  }
  return bloco.join("\n");
}

/* ═══════════════════════════════════════════════
   NOME DO COLABORADOR
   ═══════════════════════════════════════════════ */
const REJEITAR_NOME = new Set([
  "CONSORCIO", "CLARO", "CNPJ", "TELECOM", "TELECOMUNICACOES",
  "ENDERECO", "SAO PAULO", "VENCIMENTO", "CLIENTE", "EMPRESA",
  "LTDA", "ME", "EPP", "S A", "PREFEITURA", "MUNICIPIO", "GOVERNO",
  "DIRETORIA", "GERENCIA", "COORDENACAO", "SETOR", "DEPARTAMENTO",
  "INSCRICAO", "RAZAO SOCIAL", "FISCAL", "RG-SUP", "REQUISICAO",
  "DESCRICAO", "EQUIPAMENTO", "PATRIMONIO", "VIVO", "RG", "CPF",
  "CARGO", "ASSINATURA",
  // Termos estruturais de cabeçalho que nunca são nomes
  "TERMO", "RESPONSABILIDADE", "DEVOLUCAO", "TECNOLOGIA",
  "RECEBIMENTO", "REVISAO", "COMODATO", "TRANSFERENCIA",
  "NOTEBOOK", "DESKTOP", "MONITOR", "RADIO", "NELMAC",
]);

/** Palavras adicionais que contaminam o nome em tipos específicos. */
const REJEITAR_NOME_ESTRUTURAL = [
  "TERMO", "RESPONSABILIDADE", "DEVOLUCAO", "USO", "TECNOLOGIA",
  "RECEBIMENTO", "EQUIPAMENTO", "CODIGO", "REVISAO", "OBRA",
];

/** Verifica se uma string de nome contém palavras estruturais de cabeçalho. */
function ehNomeContaminado(texto: string, extras: string[] = []): boolean {
  const t = norm(texto);
  const bloqueio = [...REJEITAR_NOME_ESTRUTURAL, ...extras];
  return bloqueio.some((b) => t.includes(b));
}

/** Valida sanidade de uma string de objeto (rejeita lixo de OCR). */
function isValidObject(s: string): boolean {
  if (s.length < 4) return false;
  const words = s.split(/\s+/).filter(Boolean);
  // Mais de 40% de palavras de 1 caractere = lixo de OCR
  const singles = words.filter((w) => w.length === 1).length;
  if (words.length > 2 && singles / words.length > 0.35) return false;
  // Menos de 55% de caracteres alfabéticos = string com muitos símbolos
  const alpha = s.replace(/[^A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇ\s]/g, "").length;
  if (alpha / s.length < 0.55) return false;
  return true;
}

function ehNomeValido(linha: string): boolean {
  const n = norm(linha).trim();
  const palavras = n.split(/\s+/).filter(Boolean);
  if (palavras.length < 2 || palavras.length > 6) return false;
  if (!palavras.every((p) => /^[A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ]+$/.test(p))) return false;
  if (palavras.some((p) => REJEITAR_NOME.has(p))) return false;
  if (!palavras.some((p) => p.length > 2)) return false;
  return true;
}

/**
 * Extrai nome SOMENTE do campo com label explícito.
 * Estratégia mais estrita — usada para documentos com label "Nome do usuário:".
 */
export function extractPersonNameFromLabeledField(texto: string): string {
  const LABEL_RE =
    /NOME\s+DO\s+USUARIO\s*[:\-–]?\s*|NOME\s+DO\s+COLABORADOR\s*[:\-–]?\s*|NOME\s+DO\s+FUNCIONARIO\s*[:\-–]?\s*|NOME\s+COMPLETO\s*[:\-–]?\s*|^NOME\s*[:\-–]\s*/;

  const linhas = texto.split(/\n/);
  for (let i = 0; i < linhas.length; i++) {
    const ln = norm(linhas[i]!);
    if (LABEL_RE.test(ln)) {
      // Inline após label
      const semLabel = ln.replace(LABEL_RE, "").trim();
      if (semLabel.length > 3 && ehNomeValido(semLabel) && !ehNomeContaminado(semLabel))
        return limparEspacos(semLabel);
      // Próxima linha
      const next = linhas[i + 1] ? norm(linhas[i + 1]!).trim() : "";
      if (next.length > 3 && ehNomeValido(next) && !ehNomeContaminado(next))
        return limparEspacos(next);
    }
  }
  return "";
}

/* ── Label fuzzy helpers ── */

/**
 * Verifica (com tolerância a OCR) se uma linha contém um label de nome.
 * Aceita variações como "Nome do usuario:", "Nome do us uario:", "Nome:"
 */
function isNomeLabel(ln: string): boolean {
  if (/NOME\s+DO\s+US[A-Z]{3,9}\s*[:\-–]?/.test(ln)) return true;  // "NOME DO USUARIO(S)"
  if (/NOME\s+DO\s+COLAB[A-Z]*\s*[:\-–]?/.test(ln)) return true;    // "NOME DO COLABORADOR"
  if (/NOME\s+DO\s+FUNC[A-Z]*\s*[:\-–]?/.test(ln)) return true;     // "NOME DO FUNCIONARIO"
  if (/NOME\s+COMPL[A-Z]*\s*[:\-–]?/.test(ln)) return true;         // "NOME COMPLETO"
  if (/^\s*NOME\s*[:\-–]/.test(ln)) return true;                     // linha começa com "NOME:"
  return false;
}

/**
 * Remove o label de nome de uma linha, retornando só o valor.
 * Estratégia 1: tudo após o primeiro ":" ou "–" da linha.
 * Estratégia 2 (sem colon no OCR): corta após as palavras de label.
 */
function removerLabelNome(ln: string): string {
  // Estratégia 1: corta no primeiro ":" ou "–"
  const colonIdx = ln.search(/[:\-–]/);
  if (colonIdx >= 0 && colonIdx < ln.length - 2) {
    const after = ln.slice(colonIdx + 1).trim();
    if (after.length > 2) return after;
  }

  // Estratégia 2: corta após palavras conhecidas de label
  // (quando o OCR não gerou dois-pontos)
  const LABEL_WORDS = new Set([
    "NOME", "DO", "DA", "DE", "DOS",
    "USUARIO", "USUARIOS", "COLABORADOR", "COLABORADORES",
    "FUNCIONARIO", "FUNCIONARIOS", "COMPLETO",
  ]);
  const partes = ln.split(/\s+/);
  let fimLabel = 0;
  for (let i = 0; i < Math.min(partes.length, 6); i++) {
    const w = (partes[i] ?? "").replace(/[:\-–]+$/, "").trim();
    if (LABEL_WORDS.has(w)) { fimLabel = i + 1; } else { break; }
  }
  if (fimLabel > 0 && fimLabel < partes.length) {
    return partes.slice(fimLabel).join(" ").trim();
  }

  return "";
}

/**
 * Extrai nome estrito: apenas do label, sem fallback de varredura geral.
 * Usa label matching flexível para tolerar OCR ruidoso.
 * Usado em Rádio e Devolução.
 */
function extractPersonNameStrictLabel(texto: string, extraBloqueio: string[] = []): string {
  const linhas = texto.split(/\n/);
  for (let i = 0; i < linhas.length; i++) {
    const ln = norm(linhas[i]!);
    if (!isNomeLabel(ln)) continue;

    // Valor inline (após label na mesma linha)
    const semLabel = removerLabelNome(ln);
    if (semLabel.length > 3 && ehNomeValido(semLabel) && !ehNomeContaminado(semLabel, extraBloqueio))
      return limparEspacos(semLabel);

    // Valor na linha seguinte
    for (let j = i + 1; j <= Math.min(i + 3, linhas.length - 1); j++) {
      const next = norm(linhas[j]!).trim();
      if (next.length > 3 && ehNomeValido(next) && !ehNomeContaminado(next, extraBloqueio))
        return limparEspacos(next);
      // Parar se outra linha de label aparecer
      if (next.length > 2 && /^[A-Z]{3,}.*[:\-–]/.test(next)) break;
    }
  }
  return "";
}

/**
 * Escaneia a região CENTRAL da página (evita cabeçalho e rodapé/assinatura).
 * Usado como segundo fallback para Rádio e Devolução quando o label não bate.
 */
function extractNomeFromPageMiddle(texto: string, extraBloqueio: string[] = []): string {
  const linhas = texto.split(/\n/);
  const inicio = Math.floor(linhas.length * 0.20);
  const fim = Math.ceil(linhas.length * 0.72);
  for (let i = inicio; i < fim; i++) {
    const n = norm(linhas[i]!).trim();
    if (n.length >= 8 && n.length <= 55 && ehNomeValido(n) && !ehNomeContaminado(n, extraBloqueio))
      return limparEspacos(n);
  }
  return "";
}

/**
 * Extrai nome com estratégia mais ampla (fallback).
 * Busca próximo a rótulos e depois por varredura.
 */
export function extractPersonName(texto: string): string {
  // 1ª: por label explícito (mais confiável)
  const fromLabel = extractPersonNameFromLabeledField(texto);
  if (fromLabel) return fromLabel;

  // 2ª: "EU, NOME, MATRÍCULA..."
  const reEu =
    /EU,?\s+([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ][A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ\s]{8,55}),?\s+(?:MATRICULA|CARGO|RG|CPF|PORTADOR)/;
  const mEu = reEu.exec(norm(texto));
  if (mEu?.[1] && ehNomeValido(mEu[1])) return limparEspacos(mEu[1]);

  // 3ª: varredura no corpo (evita rodapé — primeiros 80%)
  const linhas = texto.split(/\n/);
  const corpo = linhas.slice(0, Math.ceil(linhas.length * 0.80));
  for (const linha of corpo) {
    const n = norm(linha).trim();
    if (n.length >= 8 && n.length <= 60 && ehNomeValido(n)) return limparEspacos(n);
  }

  return "";
}

/* ═══════════════════════════════════════════════
   PATs  (inclui CML2-XXX → PATXXX)
   ═══════════════════════════════════════════════ */
export function extractPATs(texto: string): string[] {
  const t = norm(texto);
  const vistos = new Set<string>();
  const resultado: string[] = [];

  const adicionar = (v: string) => {
    const n = v.trim().replace(/^0+/, "") || "0";
    if (n && !vistos.has(n)) { vistos.add(n); resultado.push(n); }
  };

  // PAT209 / PAT 209 / PAT: 209 / PAT-209
  const re1 = /P\s*A\s*T\s*[:\-–]?\s*(\d{2,6})/g;
  let m: RegExpExecArray | null;
  while ((m = re1.exec(t)) !== null) adicionar(m[1]!);

  // CML2-209 / CML2 209 / CML 2-209  → PAT209
  const re2 = /CML\s*2?\s*[:\-–\s]\s*(\d{2,6})/g;
  while ((m = re2.exec(t)) !== null) adicionar(m[1]!);

  // PATRIMONIO 209 / PATRIMONIO CML2-209
  const re3 =
    /PATRIMONI[OÔ]\s*(?:N[OOº°]?)?\s*[:\-–]?\s*(?:CML\s*2\s*[:\-–\s]?)?\s*(\d{2,6})/g;
  while ((m = re3.exec(t)) !== null) adicionar(m[1]!);

  return resultado;
}

/* ═══════════════════════════════════════════════
   SÉRIES
   ═══════════════════════════════════════════════ */
export function extractSeries(texto: string): string[] {
  const t = norm(texto);
  const vistos = new Set<string>();
  const resultado: string[] = [];

  const re =
    /(?:S[EÉ]RIE|NUMERO\s+DE\s+S[EÉ]RIE|N[UÚ]M\.?\s*S[EÉ]RIE|S\/N)\s*[:\-–]?\s*([A-Z0-9][A-Z0-9\-]{3,})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) { vistos.add(v); resultado.push(v); }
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

  const re = /NELMAC\s*[:\-–#]?\s*(\d{2,8})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) { vistos.add(v); resultado.push(v); }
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

  const re = /IMEI\s*[:\-–]?\s*(\d{10,20})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    const v = m[1]!.trim();
    if (!vistos.has(v)) { vistos.add(v); resultado.push(v); }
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

const CLARO_SINAIS_ALTOS = [
  "CODIGO NET", "MES REFERENCIA", "NET SERVICOS", "IDENTIFICACAO PARA DEBITO",
  "NOTA FISCAL DE SERVICOS DE COMUNICACAO", "CLARO NXT", "BOLETO BANCARIO",
  "CLIENTE", "VENCIMENTO", "CODIGO", "MES:",
];
const CLARO_SINAIS_BAIXOS = [
  "MINHA CLARO", "BAIXE", "APLICATIVO", "GOOGLE PLAY", "APP STORE",
  "QR CODE", "WHATSAPP", "FUTEBOL", "BENEFICIO", "PROPAGANDA",
];

/**
 * Dá um score a uma página para determinar quão útil ela é para extrair
 * dados de uma conta Claro. Páginas promocionais recebem score negativo.
 */
function scoreClaroPage(pagina: string): number {
  const t = norm(pagina);
  let score = 0;
  for (const sinal of CLARO_SINAIS_ALTOS) {
    if (t.includes(sinal)) score += 10;
  }
  for (const sinal of CLARO_SINAIS_BAIXOS) {
    if (t.includes(sinal)) score -= 8;
  }
  return score;
}

/** Extrai MMYYYY do primeiro DD/MM/YYYY encontrado numa string. */
function parseDDMMYYYY(linha: string): string {
  const m = /\b(\d{1,2})\s*[/\-]\s*(\d{1,2})\s*[/\-]\s*(20\d{2})\b/.exec(linha);
  if (!m) return "";
  const mm = m[2]!.padStart(2, "0");
  const yyyy = m[3]!;
  return parseInt(mm) >= 1 && parseInt(mm) <= 12 ? `${mm}${yyyy}` : "";
}

function extrairCompetenciaDeTexto(t: string, textoOriginal: string): string {
  /* 1ª: Prioridade máxima — "Vencimento: DD/MM/YYYY" na mesma linha */
  const reVenc =
    /VENCIMENTO\s*[:\-]?\s*(\d{1,2})\s*[/\-]\s*(\d{1,2})\s*[/\-]\s*(20\d{2})/i;
  const mVenc = reVenc.exec(t);
  if (mVenc) {
    const mm = mVenc[2]!.padStart(2, "0");
    const yyyy = mVenc[3]!;
    if (parseInt(mm) >= 1 && parseInt(mm) <= 12) return `${mm}${yyyy}`;
  }

  /* 1b: "Vencimento" como cabeçalho de coluna — data na linha seguinte */
  const lsVenc = linhasAposLabel(textoOriginal, /VENCIMENTO/, 2);
  for (const l of lsVenc) {
    const res = parseDDMMYYYY(norm(l));
    if (res) return res;
  }

  /* 2ª: Fallback — Mês Referência por extenso */
  const reMes =
    /\b(JANEIRO|FEVEREIRO|MARCO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\b\s*[/\-DE\s]+\s*(20\d{2})/i;

  const lsMes = linhasAposLabel(textoOriginal, /MES\s*(?:REFERENCIA|DE\s*REFERENCIA|:)/, 2);
  for (const l of lsMes) {
    const m = reMes.exec(norm(l));
    if (m) {
      const num = MESES_PT[norm(m[1]!)];
      if (num) return `${num}${m[2]!}`;
    }
  }

  const m = reMes.exec(t);
  if (m) {
    const num = MESES_PT[norm(m[1]!)];
    if (num) return `${num}${m[2]!}`;
  }

  /* 3ª: Fallback numérico MM/YYYY */
  const m2 = /\b(0[1-9]|1[0-2])\s*[/\-]\s*(20\d{2})\b/.exec(t);
  if (m2) return `${m2[1]!}${m2[2]!}`;

  return "";
}

function extrairCodigoDeTexto(t: string): string {
  const re = /C[OÓ]DIGO(?:\s*NET)?\s*[:\.\-–]?\s*(?:003\s*[/\-]\s*)?(\d{6,12})/i;
  const m = re.exec(t);
  if (m) return m[1]!.trim();

  const m2 = /\b003\s*[/\-]\s*(\d{6,12})\b/.exec(t);
  if (m2) return m2[1]!.trim();

  return "";
}

/**
 * Extrai campos da conta Claro analisando TODAS as páginas por score,
 * escolhendo a melhor página como fonte principal de extração.
 * Se código e competência estiverem em páginas diferentes, combina ambas.
 */
export function extractClaroFields(
  paginasOuTexto: string[] | string
): { competencia: string; codigo: string } {
  const paginas: string[] =
    Array.isArray(paginasOuTexto) ? paginasOuTexto : [paginasOuTexto];

  const scored = paginas
    .map((p, i) => ({ pagina: p, score: scoreClaroPage(p), idx: i }))
    .sort((a, b) => b.score - a.score);

  let competencia = "";
  let codigo = "";

  for (const { pagina } of scored) {
    const t = norm(pagina);
    if (!competencia) competencia = extrairCompetenciaDeTexto(t, pagina);
    if (!codigo) codigo = extrairCodigoDeTexto(t);
    if (competencia && codigo) break;
  }

  return { competencia, codigo };
}

/* ═══════════════════════════════════════════════
   NFE — Nota Fiscal Eletrônica
   ═══════════════════════════════════════════════ */

/** Remove zeros à esquerda mas preserva ao menos 1 dígito. */
function stripLeadingZeros(s: string): string {
  return s.replace(/^0+(\d)/, "$1");
}

export function extractInvoiceNumber(texto: string): string {
  const t = norm(texto);
  const patterns: RegExp[] = [
    /N[°º\.]\s*N[°º]?\s*0*(\d{1,12})/,                             // N° Nº 006349
    /NOTA\s*FISCAL\s*(?:ELETR[OÔ]NICA\s*)?N[°º]?\s*:?\s*0*(\d{1,12})/, // NOTA FISCAL N° 006349
    /NF[-\s]?E\s*N[°º]?\s*:?\s*0*(\d{1,12})/,                      // NF-E N° 123456
    /N[°º\.]\s*0*(\d{1,12})/,                                       // N° 006349 / N.000248676
    /NUMERO\s+(?:DA\s+)?(?:NF|NFE|NOTA)\s*[:\-]?\s*0*(\d{1,12})/,  // NUMERO DA NFE 006349
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m?.[1] && m[1].length >= 1) return stripLeadingZeros(m[1]);
  }
  return "";
}

const NFE_CATS: Array<{ singular: string; plural: string; keys: string[] }> = [
  { singular: "MICRO COMPUTADOR", plural: "MICRO COMPUTADORES", keys: ["MICRO COMPUTADOR", "COMPUTADOR DESKTOP", "DESKTOP"] },
  { singular: "NOTEBOOK",         plural: "NOTEBOOKS",          keys: ["NOTEBOOK", "LAPTOP"] },
  { singular: "MONITOR",          plural: "MONITORES",          keys: ["MONITOR"] },
  { singular: "CARTUCHO DE TONER", plural: "CARTUCHOS DE TONER", keys: ["TONER", "CARTUCHO"] },
  { singular: "IMPRESSORA",       plural: "IMPRESSORAS",        keys: ["IMPRESSORA"] },
  { singular: "TECLADO",          plural: "TECLADOS",           keys: ["TECLADO"] },
  { singular: "MOUSE",            plural: "MOUSES",             keys: ["MOUSE"] },
  { singular: "NOBREAK",          plural: "NOBREAKS",           keys: ["NOBREAK", "NO-BREAK"] },
  { singular: "BATERIA",          plural: "BATERIAS",           keys: ["BATERIA"] },
  { singular: "CABO",             plural: "CABOS",              keys: ["CABO"] },
  { singular: "SWITCH",           plural: "SWITCHES",           keys: ["SWITCH", "ROTEADOR"] },
  { singular: "SERVIDOR",         plural: "SERVIDORES",         keys: ["SERVIDOR"] },
  { singular: "CELULAR",          plural: "CELULARES",          keys: ["CELULAR", "SMARTPHONE"] },
];

const NFE_IGNORAR = [
  "CNPJ", "CPF", "CHAVE", "PROTOCOLO", "FATURA", "NOTA FISCAL",
  "DESTINATARIO", "EMITENTE", "VALOR TOTAL", "BASE DE CALCULO",
  "ICMS", "IPI", "COFINS", "PIS", "CFOP", "NCM", "CEST",
  "ASSINATURA", "NATUREZA", "INSCRICAO",
];

export function summarizeNfeObject(texto: string): string {
  const t = norm(texto);

  // Tenta a seção DADOS DOS PRODUTOS
  const prodBloco = extrairBloco(t, /DADOS\s+DOS\s+PRODUTOS|DESCRI[CÇ][AÃ]O\s+DOS\s+PRODUTOS|PRODUTOS\s*[\/E]\s*SERVICOS/);
  const fonte = prodBloco.length > 20 ? prodBloco : t;
  const linhas = fonte.split(/\n/);

  const contagens = new Map<string, number>();

  for (const linha of linhas) {
    const l = linha.trim();
    if (l.length < 4) continue;
    if (NFE_IGNORAR.some((ig) => l.includes(ig))) continue;
    if (/^\d[\d\s,\.]*$/.test(l)) continue;

    for (const cat of NFE_CATS) {
      if (cat.keys.some((k) => l.includes(k))) {
        contagens.set(cat.singular, (contagens.get(cat.singular) ?? 0) + 1);
        break;
      }
    }
  }

  if (contagens.size === 0) {
    // Fallback: pega a primeira linha descritiva da seção de produtos
    for (const linha of linhas) {
      const l = norm(linha).trim();
      if (l.length >= 8 && l.length <= 120 &&
          !NFE_IGNORAR.some((ig) => l.includes(ig)) &&
          !/^\d[\d\s,\.]*$/.test(l) &&
          isValidObject(l)) {
        return limparEspacos(l);
      }
    }
    return "";
  }

  // Monta resumo semântico
  // Especial: MICRO COMPUTADOR + MONITOR → combinação descritiva
  const temCpu = contagens.has("MICRO COMPUTADOR");
  const temMonitor = contagens.has("MONITOR");
  if (temCpu && temMonitor) {
    const ordered = [...contagens.entries()]
      .filter(([k]) => k !== "MICRO COMPUTADOR" && k !== "MONITOR")
      .sort((a, b) => b[1] - a[1]);
    const extras = ordered.map(([k]) => {
      const def = NFE_CATS.find((c) => c.singular === k)!;
      return (contagens.get(k) ?? 0) > 1 ? def.plural : def.singular;
    });
    const base = "MICRO COMPUTADOR E MONITOR";
    return extras.length > 0 ? `${base} E ${extras.join(" E ")}` : base;
  }

  const ordenadas = [...contagens.entries()].sort((a, b) => b[1] - a[1]);
  const partes = ordenadas.map(([cat, qtd]) => {
    const def = NFE_CATS.find((c) => c.singular === cat)!;
    return qtd > 1 ? def.plural : def.singular;
  });
  return partes.join(" E ");
}

export function extractNfeFields(texto: string): { numero: string; objeto: string } {
  return {
    numero: extractInvoiceNumber(texto),
    objeto: summarizeNfeObject(texto),
  };
}

/* ═══════════════════════════════════════════════
   LINHA TELEFÔNICA
   ═══════════════════════════════════════════════ */

/** Normaliza um número de telefone brasileiro para somente dígitos (10-11). */
export function normalizePhoneLine(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 10 && digits.length <= 11) return digits;
  return "";
}

/** Extrai número de linha telefônica do texto (próximo a "LINHA", "CHIP" etc.). */
export function extractLinha(texto: string): string {
  const t = norm(texto);

  // 1ª: próximo a rótulos de LINHA/CHIP/TELEFONE — permite operadora (VIVO, TIM…) entre o rótulo e o número
  const reLabeled =
    /(?:LINHA(?:\s+(?:CHIP|MOVEL|TELEFONICA))?|CHIP|NUMERO\s+DO\s+(?:CHIP|CELULAR|TELEFONE)|TELEFONE(?:\s+MOVEL)?)\b[^0-9(\n]{0,30}(\(?\d[\d\s\(\)\-\.]{8,23})/g;
  let m: RegExpExecArray | null;
  while ((m = reLabeled.exec(t)) !== null) {
    const d = normalizePhoneLine(m[1]!);
    if (d) return d;
  }

  // 2ª: padrão DDD entre parênteses seguido de número
  const reDDD = /\(\s*(\d{2})\s*\)\s*(\d[\d\s\-\.]{7,12})/g;
  while ((m = reDDD.exec(t)) !== null) {
    const d = normalizePhoneLine(m[1]! + m[2]!);
    if (d) return d;
  }

  return "";
}

/* ═══════════════════════════════════════════════
   HELPER DE JUNÇÃO SEMÂNTICA
   ═══════════════════════════════════════════════ */

/** Une categorias como "A", "A E B" ou "A, B E C". */
function joinSemantico(partes: string[]): string {
  if (partes.length === 0) return "";
  if (partes.length === 1) return partes[0]!;
  if (partes.length === 2) return `${partes[0]} E ${partes[1]}`;
  return partes.slice(0, -1).join(", ") + " E " + partes[partes.length - 1];
}

/* ═══════════════════════════════════════════════
   REQUISIÇÃO DE MATERIAIS — parser semântico
   ═══════════════════════════════════════════════ */

const MAT_CATS: Array<{ singular: string; plural: string; keys: string[] }> = [
  { singular: "PORTEIRO ELETRONICO", plural: "PORTEIROS ELETRONICOS", keys: ["PORTEIRO"] },
  { singular: "SWITCH",             plural: "SWITCHES",              keys: ["SWITCH"] },
  { singular: "ROTEADOR",           plural: "ROTEADORES",            keys: ["ROTEADOR", "ROUTER"] },
  { singular: "MODEM",              plural: "MODEMS",                keys: ["MODEM"] },
  { singular: "RACK",               plural: "RACKS",                 keys: ["RACK"] },
  { singular: "PATCH PANEL",        plural: "PATCH PANELS",          keys: ["PATCH PANEL"] },
  { singular: "NOBREAK",            plural: "NOBREAKS",              keys: ["NOBREAK", "NO-BREAK"] },
  { singular: "ESTABILIZADOR",      plural: "ESTABILIZADORES",       keys: ["ESTABILIZADOR"] },
  { singular: "BATERIA",            plural: "BATERIAS",              keys: ["BATERIA"] },
  { singular: "TONER",              plural: "TONERS",                keys: ["TONER"] },
  { singular: "CARTUCHO",           plural: "CARTUCHOS",             keys: ["CARTUCHO"] },
  { singular: "WEBCAM",             plural: "WEBCAMS",               keys: ["WEBCAM", "CAMERA WEB"] },
  { singular: "TV",                 plural: "TVS",                   keys: ["TELEVISAO", "TELEVISOR", " TV "] },
  { singular: "MONITOR",            plural: "MONITORES",             keys: ["MONITOR"] },
  { singular: "NOTEBOOK",           plural: "NOTEBOOKS",             keys: ["NOTEBOOK", "LAPTOP"] },
  { singular: "COMPUTADOR",         plural: "COMPUTADORES",          keys: ["COMPUTADOR", "DESKTOP", "MICRO COMPUTADOR"] },
  { singular: "IMPRESSORA",         plural: "IMPRESSORAS",           keys: ["IMPRESSORA"] },
  { singular: "TECLADO",            plural: "TECLADOS",              keys: ["TECLADO"] },
  { singular: "MOUSE",              plural: "MOUSES",                keys: ["MOUSE"] },
  { singular: "HEADSET",            plural: "HEADSETS",              keys: ["HEADSET", "FONE DE OUVIDO"] },
  { singular: "CABO",               plural: "CABOS",                 keys: ["CABO"] },
  { singular: "ADAPTADOR",          plural: "ADAPTADORES",           keys: ["ADAPTADOR"] },
  { singular: "FONTE",              plural: "FONTES",                keys: ["FONTE DE ALIMENTACAO", "FONTE ALIMENTACAO"] },
  { singular: "MEMORIA",            plural: "MEMORIAS",              keys: ["MEMORIA", " HD ", " SSD ", "DISCO"] },
  { singular: "SERVIDOR",           plural: "SERVIDORES",            keys: ["SERVIDOR"] },
  { singular: "RADIO",              plural: "RADIOS",                keys: ["RADIO", "RÁDIO"] },
  { singular: "FERRAMENTA",         plural: "FERRAMENTAS",           keys: ["FERRAMENTA"] },
];

const MAT_IGNORAR = [
  "ASSINATURA", "APROVADO", "CNPJ", "REVISAO", "MATRICULA", "CARGO",
  "TOTAL:", "SOLICITANTE:", "DESCRICAO DOS MATERIAIS", "UNIDADE", "QUANTIDADE",
  "ITEM", "UNID", "QTDE", "QTDADE", "VALOR", "R$", "VISTO",
];

/** Limpeza final de um objeto de material: remove quantidades, códigos, valores monetários. */
export function cleanMaterialObject(texto: string): string {
  if (!texto) return "";
  let s = norm(texto);
  s = s.replace(/^\d+\s*(?:UN(?:IDADE)?|PCS?|X|CX)?\s*/i, "");
  s = s.replace(/^[A-Z]{0,3}\d{3,6}[\.\-\s]+/, "");
  s = s.replace(/R\$[\s\d,\.]+/g, "");
  s = s.replace(/\s+\d{4,}\s*$/, "");
  return limparEspacos(s);
}

/** Conta categorias semânticas dentro de um bloco de texto. */
function inferirCategoriasMateriaisBloco(bloco: string): string {
  const t = norm(bloco);
  const linhas = t.split(/\n/);
  const contagens = new Map<string, number>();

  for (const linha of linhas) {
    const l = linha.trim();
    if (l.length < 4) continue;
    if (MAT_IGNORAR.some((ig) => l.includes(ig))) continue;
    if (/^\d[\d\s,\.]*$/.test(l)) continue;

    for (const cat of MAT_CATS) {
      if (cat.keys.some((k) => l.includes(k))) {
        contagens.set(cat.singular, (contagens.get(cat.singular) ?? 0) + 1);
        break;
      }
    }
  }

  if (contagens.size === 0) return "";

  const ordenadas = [...contagens.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const partes = ordenadas.map(([cat, qtd]) => {
    const def = MAT_CATS.find((c) => c.singular === cat)!;
    return qtd > 1 ? def.plural : def.singular;
  });
  return joinSemantico(partes);
}

/**
 * Resumo semântico do objeto da Requisição de Materiais.
 * Prioridade: tabela de itens (DESCRIÇÃO/ESPECIFICAÇÃO) → documento inteiro →
 *             campo EQUIPAMENTO → campo OBJETO/FINALIDADE.
 */
export function summarizeMaterialRequestObject(texto: string): string {
  const t = norm(texto);

  // 1ª: bloco DESCRIÇÃO DOS MATERIAIS (seção da tabela)
  const blocoDesc = extrairBloco(t, /DESCRI[CÇ][AÃ]O\s*DOS?\s*MATERIAIS?/);
  if (blocoDesc.length > 10) {
    const res = inferirCategoriasMateriaisBloco(blocoDesc);
    if (res) return res;
  }

  // 2ª: bloco ESPECIFICAÇÃO
  const blocoEspec = extrairBloco(t, /ESPECIFICA[CÇ][AÃ]O/);
  if (blocoEspec.length > 10) {
    const res = inferirCategoriasMateriaisBloco(blocoEspec);
    if (res) return res;
  }

  // 3ª: inferência no documento inteiro (mais permissiva)
  const resGlobal = inferirCategoriasMateriaisBloco(t);
  if (resGlobal) return resGlobal;

  // 4ª: campo EQUIPAMENTO (label estruturado)
  const vEq = valorAposLabel(texto, /(?:^|\n)\s*EQUIPAMENTO\s*[:\-–]/);
  if (vEq.length > 3 && isValidObject(vEq)) return cleanMaterialObject(norm(vEq));

  // 5ª: campo OBJETO / FINALIDADE / MATERIAL SOLICITADO
  const vObj = valorAposLabel(texto, /(?:OBJETO|FINALIDADE|MATERIAL\s+SOLICITADO)\s*[:\-–]/);
  if (vObj.length > 3 && isValidObject(vObj)) return cleanMaterialObject(norm(vObj));

  return "";
}

/**
 * Mantida por compatibilidade. Delega para summarizeMaterialRequestObject.
 */
export function extractObjectFromMaterialItems(texto: string): string {
  return summarizeMaterialRequestObject(texto);
}

/* ═══════════════════════════════════════════════
   REQUISIÇÃO DE SERVIÇO / LOCAÇÕES — parser aprimorado
   ═══════════════════════════════════════════════ */

/** Dicionário de correções de OCR para marcas e palavras em serviços. */
const CORRECOES_OCR: Array<[RegExp, string]> = [
  [/\bMETORATA\b/g,   "MOTOROLA"],
  [/\bMOTORATA\b/g,   "MOTOROLA"],
  [/\bMATOROLA\b/g,   "MOTOROLA"],
  [/\bMETROLA\b/g,    "MOTOROLA"],
  [/\bMOT0ROLA\b/g,   "MOTOROLA"],
  [/\bMOTOROIA\b/g,   "MOTOROLA"],
  [/\bMANUTANCOA\b/g, "MANUTENCAO"],
  [/\bMANUTENCAO\b/g, "MANUTENCAO"],
  [/\bCOMUNICACAO\b/g,"COMUNICACAO"],
  [/\bCOMUN1CACAO\b/g,"COMUNICACAO"],
  [/\bLlCENCA\b/g,    "LICENCA"],
  [/\bS0FTWARE\b/g,   "SOFTWARE"],
  [/\bANTIV1RUS\b/g,  "ANTIVIRUS"],
  [/\bNOTEB00K\b/g,   "NOTEBOOK"],
];

const SERV_TOKENS_REMOVER = new Set([
  "CANTOR", "SETOR", "CUSTO", "INICIO", "OBRA", "TAREFA",
  "APROVADO", "VISTO", "ASSINATURA", "DATA", "REVISAO",
  "GERENTE", "SUPERVISOR", "COORDENADOR", "DIRETOR",
]);

const SERV_BLOCKLIST_LINHAS = [
  "ASSINATURA", "APROVADO", "VISTO", "CNPJ", "CPF",
  "MATRICULA", "CARGO", "SOLICITANTE:", "REVISAO",
  "DATA DE", "DATA:", "NECESSIDADE", "SETOR DE CUSTO", "SETOR:",
  "TAREFA", "OBRA", "ENDERE", "NUMERO DO PEDIDO",
  "N DO PEDIDO", "CUSTO:", "VALOR", "R$", "CONTRATO",
];

/**
 * Limpeza aprimorada do objeto de Serviço/Locações:
 * – corrige OCR por dicionário expandido
 * – remove datas em múltiplos formatos
 * – remove tokens administrativos e palavras sem vogal (lixo OCR)
 * – limita comprimento razoável (80 chars)
 */
export function cleanServiceObjectFinal(texto: string): string {
  if (!texto) return "";
  let s = norm(texto);

  for (const [re, fix] of CORRECOES_OCR) s = s.replace(re, fix);

  s = s.replace(/\b\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2,4}\b/g, "");
  s = s.replace(/\b\d{1,2}\s+DE\s+[A-Z]+\s+DE\s+\d{4}\b/g, "");
  s = s.replace(/\b\d{6,8}\b/g, "");

  const tokens = s.split(/\s+/).filter((tok) => {
    if (!tok) return false;
    if (SERV_TOKENS_REMOVER.has(tok)) return false;
    if (tok.length > 2 && !/[AEIOU]/.test(tok)) return false;
    return true;
  });

  s = limparEspacos(tokens.join(" "));
  if (s.length > 80) s = s.slice(0, 80).replace(/\s+\S*$/, "").trim();

  return isValidObject(s) ? s : "";
}

/** Alias de compatibilidade — delega para cleanServiceObjectFinal. */
export function cleanServiceObject(texto: string): string {
  return cleanServiceObjectFinal(texto);
}

/**
 * Resumo semântico do objeto da Requisição de Serviço / Locações.
 * Prioridade: DESCRIÇÃO (seção/label) → Detalhamento → OBJETO/FINALIDADE.
 */
export function summarizeServiceRequestObject(texto: string): string {
  // 1ª: seção DESCRIÇÃO DO SERVIÇO
  const blocoDesc = extrairBloco(
    texto,
    /DESCRI[CÇ][AÃ]O\s*(?:DO\s*SERVICO|DOS?\s*SERVICOS?|:)?/
  );
  if (blocoDesc.trim().length > 3) {
    for (const l of blocoDesc.split(/\n/)) {
      const ln = norm(l).trim();
      if (ln.length < 5) continue;
      if (SERV_BLOCKLIST_LINHAS.some((b) => ln.includes(b))) continue;
      const cleaned = cleanServiceObjectFinal(ln);
      if (cleaned.length >= 5) return cleaned;
    }
  }

  // 2ª: campo DESCRIÇÃO (label direto)
  const vDescLabel = valorAposLabel(texto, /DESCRI[CÇ][AÃ]O\s*[:\-–]/);
  if (vDescLabel.length > 4) {
    const cleaned = cleanServiceObjectFinal(vDescLabel);
    if (cleaned.length >= 5 && isValidObject(cleaned)) return cleaned;
  }

  // 3ª: Detalhamento do Serviço (label direto)
  const vDet = valorAposLabel(texto, /DETALHAMENTO\s+DO\s+SERVICO\s*[:\-–]?/);
  if (vDet.length > 4) {
    const cleaned = cleanServiceObjectFinal(vDet);
    if (cleaned.length >= 5 && isValidObject(cleaned)) return cleaned;
  }

  // 4ª: bloco Detalhamento (seção)
  const blocoDetalhe = extrairBloco(texto, /DETALHAMENTO\s+DO\s+SERVICO/);
  if (blocoDetalhe.trim().length > 3) {
    for (const l of blocoDetalhe.split(/\n/)) {
      const ln = norm(l).trim();
      if (ln.length < 5) continue;
      if (SERV_BLOCKLIST_LINHAS.some((b) => ln.includes(b))) continue;
      const cleaned = cleanServiceObjectFinal(ln);
      if (cleaned.length >= 5 && isValidObject(cleaned)) return cleaned;
    }
  }

  // 5ª: campo OBJETO / FINALIDADE
  const vObj = valorAposLabel(texto, /(?:OBJETO|FINALIDADE)\s*[:\-–]/);
  if (vObj.length > 3) {
    const cleaned = cleanServiceObjectFinal(vObj);
    if (cleaned.length >= 5 && isValidObject(cleaned)) return cleaned;
  }

  return "";
}

/* ═══════════════════════════════════════════════
   OBJETO — REQUISIÇÕES (orientado por campo estruturado)
   ═══════════════════════════════════════════════ */
const REJEITAR_OBJETO = [
  "ASSINATURA", "DATA:", "APROVADO", "VISTO", "RESPONSAVEL",
  "EMPRESA", "CNPJ", "SOLICITANTE", "SUPERVISOR", "GERENTE",
  "MATRICULA", "CARGO", "RODAPE", "INSTRUCAO", "PREENCHIMENTO",
];

/** Extrai o objeto de Requisição de Materiais. Delega para summarizeMaterialRequestObject. */
export function extractObjectFromMaterialRequest(texto: string): string {
  return summarizeMaterialRequestObject(texto);
}

/** Extrai o objeto de Requisição de Serviço / Locações. Delega para summarizeServiceRequestObject. */
export function extractObjectFromServiceRequest(texto: string): string {
  return summarizeServiceRequestObject(texto);
}

/** Legado — mantido para compatibilidade. Internamente despacha para as funções específicas. */
export function extractObjectFromStructuredField(
  texto: string,
  tipo: DocumentType
): string {
  if (tipo === "requisicao-materiais") return extractObjectFromMaterialRequest(texto);
  if (tipo === "requisicao-servico") return extractObjectFromServiceRequest(texto);

  // Fallback genérico (outros tipos)
  const linhas = texto.split(/\n/);
  const candidatos: string[] = [];

  const blocoEq = extrairBloco(texto, /EQUIPAMENTO\s*[:\-–]?|MATERIAL\s*SOLICITADO\s*[:\-–]?/);
  if (blocoEq.trim().length > 3) {
    const l = blocoEq.split(/\n/).find(
      (x) => x.trim().length >= 5 && !REJEITAR_OBJETO.some((r) => x.toUpperCase().includes(r))
    );
    if (l) candidatos.push(norm(l).trim());
  }

  if (candidatos.length === 0) {
    const corpo = linhas.slice(Math.floor(linhas.length * 0.15), Math.ceil(linhas.length * 0.70));
    for (const l of corpo) {
      const ln = norm(l).trim();
      if (ln.length >= 8 && ln.length <= 120 &&
          !REJEITAR_OBJETO.some((r) => ln.includes(r)) && !/^\d+$/.test(ln)) {
        candidatos.push(ln);
        break;
      }
    }
  }

  return candidatos[0] ? limparEspacos(candidatos[0]) : "";
}

/* ═══════════════════════════════════════════════
   IDENTIFICADORES MISTOS (Devolução)
   ═══════════════════════════════════════════════ */
export function extractIdentificadores(texto: string): Identificador[] {
  const t = norm(texto);
  const resultado: Identificador[] = [];
  const vistos = new Set<string>();
  let idx = 0;

  const adicionar = (tipo: IdentificadorTipo, valor: string) => {
    const v = valor.trim();
    const chave = `${tipo}:${v}`;
    if (!vistos.has(chave) && v.length > 0) {
      vistos.add(chave);
      resultado.push({ id: String(++idx), tipo, valor: v });
    }
  };

  // PAT e CML2 → PAT
  const rePat = /P\s*A\s*T\s*[:\-–]?\s*(\d{2,6})/g;
  let m: RegExpExecArray | null;
  while ((m = rePat.exec(t)) !== null) adicionar("PAT", m[1]!);

  const reCml = /CML\s*2?\s*[:\-–\s]\s*(\d{2,6})/g;
  while ((m = reCml.exec(t)) !== null) adicionar("PAT", m[1]!);

  // NELMAC
  const reNelmac = /NELMAC\s*[:\-–#]?\s*(\d{2,8})/g;
  while ((m = reNelmac.exec(t)) !== null) adicionar("NELMAC", m[1]!);

  // SÉRIE
  const reSerie =
    /(?:S[EÉ]RIE|NUMERO\s+DE\s+S[EÉ]RIE|S\/N)\s*[:\-–]?\s*([A-Z0-9][A-Z0-9\-]{3,})/g;
  while ((m = reSerie.exec(t)) !== null) adicionar("SÉRIE", m[1]!);

  // IMEI
  const reImei = /IMEI\s*[:\-–]?\s*(\d{10,20})/g;
  while ((m = reImei.exec(t)) !== null) adicionar("IMEI", m[1]!);

  // LINHA telefônica — permite operadora (VIVO, TIM…) entre o rótulo e o número
  const reLinha =
    /(?:LINHA(?:\s+(?:CHIP|MOVEL|TELEFONICA))?|CHIP|NUMERO\s+DO\s+(?:CHIP|CELULAR|TELEFONE)|TELEFONE(?:\s+MOVEL)?)\b[^0-9(\n]{0,30}(\(?\d[\d\s\(\)\-\.]{8,23})/g;
  while ((m = reLinha.exec(t)) !== null) {
    const d = normalizePhoneLine(m[1]!);
    if (d) adicionar("LINHA", d);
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
   NORMALIZAÇÃO DE SAÍDA
   ═══════════════════════════════════════════════ */
export function normalizeOutput<T extends Record<string, unknown>>(obj: T): T {
  const result = { ...obj } as Record<string, unknown>;
  for (const [k, v] of Object.entries(result)) {
    if (typeof v === "string") {
      result[k] = limparEspacos(v.toUpperCase());
    }
  }
  return result as T;
}

/* ═══════════════════════════════════════════════
   EXTRATOR ORIENTADO POR PÁGINA (API PRINCIPAL)
   ═══════════════════════════════════════════════ */

/**
 * Recebe o texto dividido por página e extrai os campos certos
 * da página certa para cada tipo documental.
 *
 * paginas[0] = página 1, paginas[1] = página 2, etc.
 */
export function extractFieldsByTypePaged(
  paginas: string[],
  tipo: DocumentType
): Partial<FormularioData> {
  const p1 = paginas[0] ?? "";
  const p2 = paginas[1] ?? "";
  const textoCompleto = paginas.join("\n");
  const base = { tipo } as Partial<FormularioData>;

  const BLOCO_DESC_RE = /DESCRI[CÇ][AÃ]O\s+DO\s*\(S\)?\s*EQUIPAMENTO/;

  switch (tipo) {
    /* ── Desktop / Monitor: PATs do bloco de descrição da pág 1 ── */
    case "desktop":
    case "monitor": {
      const blocoDesc = extrairBloco(p1, BLOCO_DESC_RE);
      const fontePat = blocoDesc.length > 10 ? blocoDesc : p1;
      const pats = extractPATs(fontePat);

      const nome =
        extractPersonNameFromLabeledField(p2) ||
        extractPersonNameFromLabeledField(p1) ||
        extractPersonName(p2) ||
        extractPersonName(p1);

      return { ...base, nome, pats } as Partial<FormularioData>;
    }

    /* ── Notebook: agrega TODOS os PATs da página 1 inteira (notebook + acessórios) ── */
    case "notebook": {
      // Primeiro tenta o bloco específico; depois varre a página inteira para não perder
      // patrimônios de equipamentos associados (ex.: monitor no mesmo termo)
      const blocoDesc = extrairBloco(p1, BLOCO_DESC_RE);
      const patsBlocoDesc = blocoDesc.length > 10 ? extractPATs(blocoDesc) : [];
      const patsPag1Completa = extractPATs(p1);

      // Une os dois conjuntos preservando a ordem e sem duplicatas
      const vistos = new Set<string>();
      const pats: string[] = [];
      for (const v of [...patsBlocoDesc, ...patsPag1Completa]) {
        if (!vistos.has(v)) { vistos.add(v); pats.push(v); }
      }

      const nome =
        extractPersonNameFromLabeledField(p2) ||
        extractPersonNameFromLabeledField(p1) ||
        extractPersonName(p2) ||
        extractPersonName(p1);

      return { ...base, nome, pats } as Partial<FormularioData>;
    }

    /* ── Rádio: série da pág 1, nome do label "Nome do usuário:" (fuzzy) ── */
    case "radio": {
      const blocoDesc = extrairBloco(p1, BLOCO_DESC_RE);
      const fonteSerie = blocoDesc.length > 10 ? blocoDesc : p1;
      const series = extractSeries(fonteSerie);

      const RADIO_BLOCKLIST = [
        "TERMO", "RESPONSABILIDADE", "EQUIPAMENTO", "RECEBIMENTO",
        "CODIGO", "REVISAO", "EMPRESA", "AREA", "CPF", "OBSERVACOES", "ASSINATURA",
      ];
      // 1ª tentativa: label fuzzy em pág 2, depois pág 1
      // 2ª tentativa: região central da pág 2 (entre linhas 20%-72%)
      const nome =
        extractPersonNameStrictLabel(p2, RADIO_BLOCKLIST) ||
        extractPersonNameStrictLabel(p1, RADIO_BLOCKLIST) ||
        extractNomeFromPageMiddle(p2, RADIO_BLOCKLIST) ||
        extractNomeFromPageMiddle(p1, RADIO_BLOCKLIST);

      return { ...base, nome, series } as Partial<FormularioData>;
    }

    case "nelmac": {
      const blocoDesc = extrairBloco(p1, BLOCO_DESC_RE);
      const fonteNelmac = blocoDesc.length > 10 ? blocoDesc : p1;
      const nelmacs = extractNelmacs(fonteNelmac);
      const pats = extractPATs(fonteNelmac);
      const termo = extractTermoNelmac(textoCompleto);

      const nome =
        extractPersonNameFromLabeledField(p2) ||
        extractPersonNameFromLabeledField(p1) ||
        extractPersonName(p2) ||
        extractPersonName(p1);

      return { ...base, termo, nome, nelmacs, pats } as Partial<FormularioData>;
    }

    /* ── Celular: nome pode estar em pág 1 (corpo) ou pág 2 (assinatura) ── */
    case "celular": {
      const nomeP1 = extractPersonNameFromLabeledField(p1) || extractPersonName(p1);
      const nomeP2 = extractPersonNameFromLabeledField(p2) || extractPersonName(p2);
      const nome =
        nomeP1.split(" ").length >= nomeP2.split(" ").length
          ? nomeP1 || nomeP2
          : nomeP2 || nomeP1;
      const linha = extractLinha(textoCompleto);
      return { ...base, nome, ...(linha ? { linha } : {}) } as Partial<FormularioData>;
    }

    /* ── NFE: número + objeto dos produtos ── */
    case "nfe": {
      const { numero, objeto } = extractNfeFields(textoCompleto);
      return { ...base, numero, objeto } as Partial<FormularioData>;
    }

    /* ── Devolução: nome SOMENTE do campo "Nome", nunca do cabeçalho ── */
    case "devolucao": {
      const DEV_BLOCKLIST = [
        "DEVOLUCAO", "EQUIPAMENTO", "TECNOLOGIA", "USO", "TERMO",
        "EMPRESA", "AREA", "CPF", "OBSERVACOES", "ASSINATURA",
      ];
      // 1ª: label fuzzy, 2ª: região central (pular cabeçalho "DEVOLUÇÃO EQUIPAMENTOS TI")
      const nomeBruto =
        extractPersonNameStrictLabel(textoCompleto, DEV_BLOCKLIST) ||
        extractNomeFromPageMiddle(p1, DEV_BLOCKLIST) ||
        extractNomeFromPageMiddle(p2, DEV_BLOCKLIST);

      const nome =
        nomeBruto && ehNomeValido(nomeBruto) && !ehNomeContaminado(nomeBruto, DEV_BLOCKLIST)
          ? limparEspacos(norm(nomeBruto))
          : "";

      const identificadores = extractIdentificadores(textoCompleto);
      return { ...base, nome, identificadores } as Partial<FormularioData>;
    }

    /* ── Requisição de Materiais: inferência semântica da tabela, depois campo Equipamento ── */
    case "requisicao-materiais": {
      // Prioridade 1: contar itens da tabela de descrição e resumir por categoria
      const objetoTabela = extractObjectFromMaterialItems(textoCompleto);
      // Prioridade 2: campo "Equipamento:" estruturado
      const objetoCampo = extractObjectFromMaterialRequest(textoCompleto);
      const objeto = objetoTabela || objetoCampo;
      return { ...base, objeto } as Partial<FormularioData>;
    }

    /* ── Requisição de Serviço: extração + limpeza semântica obrigatória ── */
    case "requisicao-servico": {
      const bruto = extractObjectFromServiceRequest(textoCompleto);
      const objeto = cleanServiceObject(bruto);
      return { ...base, objeto } as Partial<FormularioData>;
    }

    /* ── Contas Claro ── */
    case "contas-claro": {
      const { competencia, codigo } = extractClaroFields(paginas);
      return { ...base, competencia, codigo } as Partial<FormularioData>;
    }

    default:
      return base;
  }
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
    case "nfe":
      check("numero", "número da NFE");
      check("objeto", "objeto");
      break;
  }

  const confianca = Math.max(0, Math.round(100 - (faltando.length / 3) * 100));
  return { confianca, camposFaltando: faltando };
}

/* ═══════════════════════════════════════════════
   ALIASES para retrocompatibilidade
   ═══════════════════════════════════════════════ */
export const extrairCampos = (texto: string, tipo: DocumentType) =>
  extractFieldsByTypePaged([texto], tipo);
export const extrairNomeColaborador = extractPersonName;
export const extrairPats = extractPATs;
export const extrairSeries = extractSeries;
export const extrairNelmacs = extractNelmacs;
export const extrairIdentificadores = extractIdentificadores;
export const extrairCompetenciaClaro = (t: string) => extractClaroFields(t).competencia;
export const extrairCodigoClaro = (t: string) => extractClaroFields(t).codigo;
export const extrairObjeto = extractObjectFromStructuredField;
export const extrairTermoNelmac = extractTermoNelmac;
export const extractFieldsByType = (texto: string, tipo: DocumentType) =>
  extractFieldsByTypePaged([texto], tipo);
