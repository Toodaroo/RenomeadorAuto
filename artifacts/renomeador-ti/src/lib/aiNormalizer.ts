/**
 * Pós-validação dos resultados brutos da IA.
 *
 * A IA retorna candidatos não classificados — este módulo aplica
 * regras determinísticas para classificar, filtrar e normalizar
 * os valores antes de preencher o formulário.
 */

import type { AiExtractionResult } from "./aiClient";
import type { DocumentType } from "@/types/document";

/* ─────────────────────────────────────────────────────────────
   Tipos internos
───────────────────────────────────────────────────────────── */
type IdTipo = "PAT" | "SÉRIE" | "NELMAC" | "IMEI" | "LINHA";

interface Classified {
  tipo: IdTipo;
  valor: string;
}

/* ─────────────────────────────────────────────────────────────
   classifyIdentifierCandidate
   Recebe uma string candidata e devolve a classificação correta
   ou null se deve ser ignorada (modelo, part number, tag inválido).
───────────────────────────────────────────────────────────── */
export function classifyIdentifierCandidate(raw: string): Classified | null {
  const v = raw.trim().toUpperCase().replace(/\s+/g, " ");
  if (!v || v.length < 2) return null;

  /* 1. CML2-<número> → PAT com apenas o número */
  const cml2 = v.match(/^CML2-(\d+)$/);
  if (cml2) return { tipo: "PAT", valor: cml2[1]! };

  /* 2. PAT<número> ou PAT-<número> → PAT */
  const patExplicit = v.match(/^PAT[-\s]?(\d{3,8})$/);
  if (patExplicit) return { tipo: "PAT", valor: patExplicit[1]! };

  /* 3. Numérico curto (4-8 dígitos) → PAT */
  if (/^\d{4,8}$/.test(v)) return { tipo: "PAT", valor: v };

  /* 3b. LINHA: telefone brasileiro (10-11 dígitos) com prefixo explícito ou candidato limpo */
  if (/^LINHA:(\d{10,11})$/.test(v)) {
    const m = v.match(/^LINHA:(\d{10,11})$/);
    return { tipo: "LINHA", valor: m![1]! };
  }
  if (/^\d{10,11}$/.test(v)) return { tipo: "LINHA", valor: v };

  /* 4. IMEI: exatamente 15 dígitos */
  if (/^\d{15}$/.test(v)) return { tipo: "IMEI", valor: v };

  /* 5. NELMAC <número> */
  const nelmac = v.match(/^NELMAC[-\s]?(\d+)$/);
  if (nelmac) return { tipo: "NELMAC", valor: nelmac[1]! };

  /* ── Padrões a ignorar ── */

  /* 6. Modelo de monitor/display: SE + alfanumérico (ex: SE2216H) */
  if (/^SE[A-Z0-9]{4,}$/.test(v)) return null;

  /* 7. Part numbers com 3+ segmentos longos separados por traço
        Ex: BR-0H5MNV-TVB00-22A-0V51-A03 */
  if (/^[A-Z0-9]{2,6}(-[A-Z0-9]{3,}){3,}$/.test(v)) return null;

  /* 8. Alfanumérico compacto sem traço 6-10 chars (TAG como HHOY0N3) */
  if (/^[A-Z][A-Z0-9]{5,9}$/.test(v) && !v.includes("-")) return null;

  /* 9. Strings com rótulo (contém "NUMBER", "TAG", "SERIE", etc.) */
  const labelWords = new Set([
    "NUMBER", "TAG", "PATRIMONIO", "SERIAL", "SERIE",
    "IMEI", "NELMAC", "FIELD", "CAMPO",
  ]);
  if (v.includes(" ") && v.split(" ").some((w) => labelWords.has(w))) return null;

  /* 10. Strings terminando em "-" ou ":" são rótulos */
  if (v.endsWith("-") || v.endsWith(":")) return null;

  /* Desconhecido no contexto de devolução → ignorar */
  return null;
}

/* ─────────────────────────────────────────────────────────────
   filterInvalidIdentifiers
   Remove strings claramente inválidas de qualquer array.
───────────────────────────────────────────────────────────── */
export function filterInvalidIdentifiers(values: string[]): string[] {
  return values.filter((v) => {
    const t = v.trim();
    if (!t || t.endsWith("-") || t.endsWith(":")) return false;
    if (t.length < 2) return false;
    return true;
  });
}

/* ─────────────────────────────────────────────────────────────
   mapDevolucaoIdentifiers
   Agrupa todos os candidatos brutos da IA, reclassifica com
   regras determinísticas e devolve buckets limpos.
───────────────────────────────────────────────────────────── */
export function mapDevolucaoIdentifiers(aiResult: AiExtractionResult): {
  pats: string[];
  nelmacs: string[];
  series: string[];
  imeis: string[];
  linhas: string[];
} {
  const allCandidates = [
    ...aiResult.pats,
    ...aiResult.nelmacs,
    ...aiResult.series,
    ...aiResult.imeis,
  ];

  const pats: string[] = [];
  const nelmacs: string[] = [];
  const series: string[] = [];
  const imeis: string[] = [];
  const linhas: string[] = [];
  const seen = new Set<string>();

  for (const candidate of allCandidates) {
    const classified = classifyIdentifierCandidate(candidate);
    if (!classified) continue;

    const key = `${classified.tipo}:${classified.valor}`;
    if (seen.has(key)) continue;
    seen.add(key);

    switch (classified.tipo) {
      case "PAT":    pats.push(classified.valor);    break;
      case "NELMAC": nelmacs.push(classified.valor); break;
      case "SÉRIE":  series.push(classified.valor);  break;
      case "IMEI":   imeis.push(classified.valor);   break;
      case "LINHA":  linhas.push(classified.valor);  break;
    }
  }

  return { pats, nelmacs, series, imeis, linhas };
}

/* ─────────────────────────────────────────────────────────────
   resumirMateriaisLocal
   Fallback: quando a IA não identifica o objeto, analisa o texto
   do OCR e devolve as categorias dominantes encontradas.
───────────────────────────────────────────────────────────── */
const CATEGORIAS: Array<{ palavras: string[]; singular: string; plural: string }> = [
  { palavras: ["PORTEIRO"],                            singular: "PORTEIRO ELETRONICO",  plural: "PORTEIROS ELETRONICOS" },
  { palavras: ["SWITCH", "COMUTADOR"],                 singular: "SWITCH",               plural: "SWITCHES" },
  { palavras: ["ROTEADOR", "ROUTER"],                  singular: "ROTEADOR",             plural: "ROTEADORES" },
  { palavras: ["PATCH PANEL"],                         singular: "PATCH PANEL",          plural: "PATCH PANELS" },
  { palavras: ["RACK"],                                singular: "RACK",                 plural: "RACKS" },
  { palavras: ["NOBREAK", "NO-BREAK", "NO BREAK"],     singular: "NOBREAK",              plural: "NOBREAKS" },
  { palavras: ["ESTABILIZ"],                           singular: "ESTABILIZADOR",        plural: "ESTABILIZADORES" },
  { palavras: ["BATER"],                               singular: "BATERIA",              plural: "BATERIAS" },
  { palavras: ["TONER"],                               singular: "TONER",                plural: "TONERS" },
  { palavras: ["CARTUCHO"],                            singular: "CARTUCHO",             plural: "CARTUCHOS" },
  { palavras: ["WEBCAM"],                              singular: "WEBCAM",               plural: "WEBCAMS" },
  { palavras: ["TELEVISAO", "TELEVISOR", " TV "],      singular: "TV",                   plural: "TVS" },
  { palavras: ["MONITOR"],                             singular: "MONITOR",              plural: "MONITORES" },
  { palavras: ["NOTEBOOK", "LAPTOP"],                  singular: "NOTEBOOK",             plural: "NOTEBOOKS" },
  { palavras: ["COMPUTADOR", "DESKTOP"],               singular: "COMPUTADOR",           plural: "COMPUTADORES" },
  { palavras: ["IMPRESSORA", "PRINTER"],               singular: "IMPRESSORA",           plural: "IMPRESSORAS" },
  { palavras: ["HEADSET", "FONE DE OUVIDO"],           singular: "HEADSET",              plural: "HEADSETS" },
  { palavras: ["CABO", "CABLE"],                       singular: "CABO",                 plural: "CABOS" },
  { palavras: ["ADAPTADOR"],                           singular: "ADAPTADOR",            plural: "ADAPTADORES" },
  { palavras: ["MEMORIA", "HD", "SSD"],                singular: "MEMORIA",              plural: "MEMORIAS" },
  { palavras: ["SERVIDOR"],                            singular: "SERVIDOR",             plural: "SERVIDORES" },
  { palavras: ["TECLADO"],                             singular: "TECLADO",              plural: "TECLADOS" },
  { palavras: ["MOUSE"],                               singular: "MOUSE",                plural: "MOUSES" },
  { palavras: ["RADIO", "RÁDIO"],                      singular: "RADIO",                plural: "RADIOS" },
];

function joinSemanticoAi(partes: string[]): string {
  if (partes.length === 0) return "";
  if (partes.length === 1) return partes[0]!;
  if (partes.length === 2) return `${partes[0]} E ${partes[1]}`;
  return partes.slice(0, -1).join(", ") + " E " + partes[partes.length - 1];
}

export function resumirMateriaisLocal(pages: string[]): string | null {
  const text = pages.join(" ").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const encontrados: string[] = [];

  for (const { palavras, singular } of CATEGORIAS) {
    if (palavras.some((p) => text.includes(p)) && !encontrados.includes(singular)) {
      encontrados.push(singular);
    }
  }

  if (encontrados.length === 0) return null;

  // Resolve singular/plural e une com joinSemantico
  const partes = encontrados.slice(0, 4).map((s) => {
    const def = CATEGORIAS.find((c) => c.singular === s)!;
    const count = (text.match(new RegExp(def.palavras[0]!, "g")) ?? []).length;
    return count > 1 ? def.plural : def.singular;
  });
  return joinSemanticoAi(partes);
}

/* ─────────────────────────────────────────────────────────────
   Notebook: classificação e normalização de PATs
   Regras:
     - CML2-<N>  → PAT com valor N
     - PAT<N>    → PAT com valor N
     - <N> puro  → PAT com valor N
     - Qualquer alfanumérico sem prefixo (ex: HFHJK24) → ignorado
     - Valores imediatamente após "TAG NUMBER" → ignorados
   Agrega também PATs de monitores associados no mesmo documento.
───────────────────────────────────────────────────────────── */

function classifyNotebookPatCandidate(raw: string): string | null {
  const v = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!v) return null;

  const cml = v.match(/^CML\s*2?\s*[:\-]?\s*(\d{2,6})$/);
  if (cml) return cml[1]!;

  const pat = v.match(/^PAT[:\-]?(\d{2,6})$/);
  if (pat) return pat[1]!;

  if (/^\d{2,6}$/.test(v)) return v;

  return null;
}

function normalizeNotebookPats(aiPats: string[], pages: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const add = (v: string) => {
    const t = v.trim();
    if (t && !seen.has(t)) { seen.add(t); result.push(t); }
  };

  for (const raw of aiPats) {
    const n = classifyNotebookPatCandidate(raw);
    if (n) add(n);
  }

  for (const page of pages) {
    const norm = (s: string) =>
      s.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const t = norm(page).replace(/TAG\s+NUMBER[^\n]*/g, "TAG NUMBER");

    for (const m of t.matchAll(/P\s*A\s*T\s*[:\-]?\s*(\d{2,6})/g)) add(m[1]!);
    for (const m of t.matchAll(/CML\s*2?\s*[:\-\s]\s*(\d{2,6})/g)) add(m[1]!);
    for (const m of t.matchAll(/PATRIMON[IO][OÔ]?\s*(?:N[O°º]?)?\s*[:\-]?\s*(?:CML\s*2?\s*[:\-\s]?)?\s*(\d{2,6})/g)) add(m[1]!);
  }

  return result;
}

/* ─────────────────────────────────────────────────────────────
   extrairNomeRadioLocal
   Fallback: busca o nome do colaborador no texto da página 2
   usando padrões de rótulo típicos de formulário de rádio.
───────────────────────────────────────────────────────────── */
export function extrairNomeRadioLocal(pages: string[]): string | null {
  const page2 = (pages[1] ?? pages[0] ?? "").toUpperCase();

  const padroes = [
    /NOME\s+DO\s+USU[AÁ]RIO\s*[:\-]?\s*([A-Z][A-Z\s]{4,50})/,
    /USU[AÁ]RIO\s*[:\-]?\s*([A-Z][A-Z\s]{4,50})/,
    /NOME\s*[:\-]\s*([A-Z][A-Z\s]{4,50})/,
    /SOLICITANTE\s*[:\-]?\s*([A-Z][A-Z\s]{4,50})/,
  ];

  for (const padrao of padroes) {
    const match = page2.match(padrao);
    if (match?.[1]) {
      return match[1].trim().replace(/\s+/g, " ");
    }
  }
  return null;
}

/* ─────────────────────────────────────────────────────────────
   normalizeClaroMonth
   Converte qualquer representação de mês/ano retornada pela IA
   para o formato obrigatório MMYYYY (6 dígitos).
   Aceita: "FEV2026", "FE2026", "FEVEREIRO2026", "FEV/2026",
           "02/2026", "022026" (já correto), etc.
───────────────────────────────────────────────────────────── */
const CLARO_MONTH_MAP: Record<string, string> = {
  JAN: "01", FEV: "02", MAR: "03", ABR: "04",
  MAI: "05", JUN: "06", JUL: "07", AGO: "08",
  SET: "09", OUT: "10", NOV: "11", DEZ: "12",
  JANEIRO: "01", FEVEREIRO: "02", MARCO: "03", MARÇO: "03",
  ABRIL: "04", MAIO: "05", JUNHO: "06", JULHO: "07",
  AGOSTO: "08", SETEMBRO: "09", OUTUBRO: "10",
  NOVEMBRO: "11", DEZEMBRO: "12",
  JA: "01", FE: "02", MA: "03", AB: "04",
  MI: "05", JO: "06", JL: "07", AG: "08",
  SE: "09", OU: "10", NO: "11", DE: "12",
};

export function normalizeClaroMonth(raw: string): string {
  const trimmed = raw.trim().toUpperCase();

  /* Formato DD/MM/YYYY (ex: "25/03/2026") — extrair mês e ano */
  const ddmmyyyy = trimmed.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](20\d{2})$/);
  if (ddmmyyyy) {
    const mm = ddmmyyyy[2]!.padStart(2, "0");
    const yyyy = ddmmyyyy[3]!;
    if (parseInt(mm) >= 1 && parseInt(mm) <= 12) return `${mm}${yyyy}`;
  }

  const v = trimmed.replace(/[\s\-/]/g, "");

  /* Já no formato correto MMYYYY */
  if (/^\d{6}$/.test(v)) return v;

  /* Formato numérico MMYYYY sem separador (ex: "032026") */
  if (/^\d{1,2}\d{4}$/.test(v)) {
    const mm = v.slice(0, v.length - 4).padStart(2, "0");
    const yyyy = v.slice(-4);
    if (parseInt(mm) >= 1 && parseInt(mm) <= 12) return `${mm}${yyyy}`;
  }

  /* Formato com nome do mês: "MAR2026", "MARCO2026", "FEV2026", "FE2026" */
  const yearMatch = v.match(/(\d{4})$/);
  if (!yearMatch) return "";
  const yyyy = yearMatch[1]!;
  const prefix = v.slice(0, v.length - 4);

  for (const [key, num] of Object.entries(CLARO_MONTH_MAP)) {
    if (prefix === key || prefix.startsWith(key)) {
      return `${num}${yyyy}`;
    }
  }

  return "";
}

/* ─────────────────────────────────────────────────────────────
   normalizeClaroCode
   Remove o prefixo "003/" ou "003" colado pelo OCR/IA do código
   da conta Claro. Códigos úteis têm 9 dígitos.
   Aceita: "003/406077330", "003406077330", "406077330"
───────────────────────────────────────────────────────────── */
export function normalizeClaroCode(raw: string): string {
  const v = raw.trim().replace(/[\s/\-]/g, "");

  if (/^\d{9}$/.test(v)) return v;

  if (/^003\d{9}$/.test(v)) return v.slice(3);

  if (/^003\d{6,12}$/.test(v)) return v.slice(3);

  const m = v.match(/^(?:003)?(\d{6,12})$/);
  if (m) return m[1]!;

  return v;
}

/* ─────────────────────────────────────────────────────────────
   normalizeAiExtraction
   Ponto de entrada principal: recebe o resultado bruto da IA
   e aplica normalização específica para cada tipo de documento.
───────────────────────────────────────────────────────────── */
export function normalizeAiExtraction(
  tipo: DocumentType,
  aiResult: AiExtractionResult,
  pages: string[]
): AiExtractionResult {
  switch (tipo) {
    case "devolucao": {
      /* Reclassifica todos os candidatos com regras determinísticas */
      const { pats, nelmacs, series, imeis, linhas } = mapDevolucaoIdentifiers(aiResult);
      /* Codifica linhas de volta em series com prefixo "LINHA:" para o aiClient detectar */
      const seriesComLinhas = [...series, ...linhas.map((l) => `LINHA:${l}`)];
      return { ...aiResult, pats, nelmacs, series: seriesComLinhas, imeis };
    }

    case "radio": {
      /* Fallback local se a IA não preencheu o nome */
      const nome = aiResult.collaboratorName?.trim();
      if (!nome) {
        const nomeLocal = extrairNomeRadioLocal(pages);
        if (nomeLocal) return { ...aiResult, collaboratorName: nomeLocal };
      }
      return aiResult;
    }

    case "notebook": {
      /* Normaliza PATs: descarta TAG NUMBER, classifica CML2-<N> → N */
      const pats = normalizeNotebookPats(aiResult.pats, pages);
      /* Fallback de nome */
      const nome = aiResult.collaboratorName?.trim();
      if (!nome) {
        const nomeLocal = extrairNomeRadioLocal(pages);
        if (nomeLocal) return { ...aiResult, pats, collaboratorName: nomeLocal };
      }
      return { ...aiResult, pats };
    }

    case "desktop":
    case "monitor":
    case "celular": {
      /* Fallback local se a IA não preencheu o nome — mesmos rótulos dos demais termos */
      const nome = aiResult.collaboratorName?.trim();
      if (!nome) {
        const nomeLocal = extrairNomeRadioLocal(pages);
        if (nomeLocal) return { ...aiResult, collaboratorName: nomeLocal };
      }
      return aiResult;
    }

    case "contas-claro": {
      const objectRaw = aiResult.object ?? "";
      const codigoRaw = aiResult.pats[0] ?? "";
      const competenciaNorm = normalizeClaroMonth(objectRaw);
      const codigoNorm = normalizeClaroCode(codigoRaw);
      return {
        ...aiResult,
        object: competenciaNorm || objectRaw,
        pats: codigoNorm ? [codigoNorm, ...aiResult.pats.slice(1)] : aiResult.pats,
      };
    }

    case "nelmac": {
      /* Fallback local para o nome do colaborador (mesmos rótulos do rádio) */
      const nome = aiResult.collaboratorName?.trim();
      if (!nome) {
        /* Nelmac tem o nome na página 1; tenta p1 primeiro, depois p2 */
        const p1 = (pages[0] ?? "").toUpperCase();
        const padroes = [
          /NOME\s+DO\s+COLAB[A-Z]*\s*[:\-]?\s*([A-Z][A-Z\s]{4,50})/,
          /NOME\s+DO\s+FUNC[A-Z]*\s*[:\-]?\s*([A-Z][A-Z\s]{4,50})/,
          /NOME\s*[:\-]\s*([A-Z][A-Z\s]{4,50})/,
          /RESPONS[AÁ]VEL\s*[:\-]?\s*([A-Z][A-Z\s]{4,50})/,
        ];
        for (const padrao of padroes) {
          const m = p1.match(padrao);
          if (m?.[1]) {
            return { ...aiResult, collaboratorName: m[1].trim().replace(/\s+/g, " ") };
          }
        }
        /* Tenta a mesma função que usa a página 2 */
        const nomeLocal = extrairNomeRadioLocal(pages);
        if (nomeLocal) return { ...aiResult, collaboratorName: nomeLocal };
      }
      return aiResult;
    }

    case "requisicao-materiais": {
      /* Fallback local se a IA não identificou o objeto */
      const obj = aiResult.object?.trim();
      if (!obj) {
        const objLocal = resumirMateriaisLocal(pages);
        if (objLocal) return { ...aiResult, object: objLocal };
      }
      return aiResult;
    }

    default:
      return aiResult;
  }
}
