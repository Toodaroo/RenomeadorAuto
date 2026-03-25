import type {
  DocumentType,
  FormularioData,
  Identificador,
  IdentificadorTipo,
} from "@/types/document";
import { NELMAC_TERMO_OPTIONS } from "@/types/document";

function normalizar(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

/* ─────────────────────────────────────────────
   NOME DO COLABORADOR
   ───────────────────────────────────────────── */
const PALAVRAS_INSTITUCIONAIS = new Set([
  "LTDA", "S.A", "SA", "EMPRESA", "COMPANHIA", "CIA", "ME", "EPP",
  "DEPARTAMENTO", "SETOR", "DIRETORIA", "COORDENACAO", "GERENCIA",
  "PREFEITURA", "MUNICIPIO", "ESTADO", "GOVERNO",
]);

function ehNomeInstituicao(palavras: string[]): boolean {
  return palavras.some((p) => PALAVRAS_INSTITUCIONAIS.has(p));
}

function ehNomeCivil(nome: string): boolean {
  const palavras = nome.trim().split(/\s+/);
  if (palavras.length < 2) return false;
  if (ehNomeInstituicao(palavras)) return false;
  if (palavras.some((p) => p.length === 1 && p !== "E")) return false;
  return true;
}

const MARCADORES_COLABORADOR = [
  /(?:COLABORADOR|FUNCIONARIO|RESPONSAVEL|RECEBEDOR|USUARIO|NOME)[:\s]+([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ\s]{10,60})/,
  /(?:EU,?\s+)([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ][A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ\s]{8,55}),?\s+(?:MATRICULA|CARGO|RG|CPF|PORTADOR)/,
  /^([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ][A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ\s]{8,55})$/m,
];

export function extrairNomeColaborador(texto: string): string {
  const t = normalizar(texto);
  const linhas = t.split(/\n/);

  for (const re of MARCADORES_COLABORADOR) {
    const m = re.exec(t);
    if (m?.[1]) {
      const candidato = m[1].trim();
      if (ehNomeCivil(candidato)) return candidato;
    }
  }

  for (const linha of linhas) {
    const limpa = linha.replace(/[^A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇÀÈÌ\s]/g, "").trim();
    if (limpa.length > 10 && limpa.length < 60) {
      const palavras = limpa.split(/\s+/);
      if (palavras.length >= 2 && palavras.length <= 6 && ehNomeCivil(limpa)) {
        return limpa;
      }
    }
  }

  return "";
}

/* ─────────────────────────────────────────────
   PATs
   ───────────────────────────────────────────── */
export function extrairPats(texto: string): string[] {
  const t = normalizar(texto);
  const resultados = new Set<string>();

  const re = /(?:PAT|PATRIMONIO|PATRIM[ÔO]NIO)[:\s#]*(\d{4,8})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    resultados.add(m[1]!.trim());
  }

  // números isolados próximos a "PAT"
  const reAlt = /\bPAT\s*[:\-–]?\s*(\d{4,8})\b/g;
  while ((m = reAlt.exec(t)) !== null) {
    resultados.add(m[1]!.trim());
  }

  return [...resultados];
}

/* ─────────────────────────────────────────────
   SÉRIES
   ───────────────────────────────────────────── */
export function extrairSeries(texto: string): string[] {
  const t = normalizar(texto);
  const resultados = new Set<string>();

  const re = /(?:N[UÚ]MERO\s+DE\s+S[EÉ]RIE|S[EÉ]RIE|S\/N)[:\s]*([A-Z0-9]{4,20})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    resultados.add(m[1]!.trim());
  }

  return [...resultados];
}

/* ─────────────────────────────────────────────
   NELMACS
   ───────────────────────────────────────────── */
export function extrairNelmacs(texto: string): string[] {
  const t = normalizar(texto);
  const resultados = new Set<string>();

  const re = /NELMAC[:\s#]*([A-Z0-9]{4,20})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    resultados.add(m[1]!.trim());
  }

  return [...resultados];
}

/* ─────────────────────────────────────────────
   IDENTIFICADORES MISTOS (Devolução)
   ───────────────────────────────────────────── */
export function extrairIdentificadores(texto: string): Identificador[] {
  const t = normalizar(texto);
  const resultados: Identificador[] = [];
  let idx = 0;

  const reMap: Array<[IdentificadorTipo, RegExp]> = [
    ["PAT", /(?:PAT|PATRIMONIO)[:\s#]*(\d{4,8})/g],
    ["NELMAC", /NELMAC[:\s#]*([A-Z0-9]{4,20})/g],
    ["SÉRIE", /(?:N[UÚ]MERO\s+DE\s+S[EÉ]RIE|S[EÉ]RIE|S\/N)[:\s]*([A-Z0-9]{4,20})/g],
    ["IMEI", /IMEI[:\s]*(\d{14,15})/g],
  ];

  for (const [tipo, re] of reMap) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      resultados.push({ id: String(++idx), tipo, valor: m[1]!.trim() });
    }
  }

  return resultados;
}

/* ─────────────────────────────────────────────
   COMPETÊNCIA E CÓDIGO — CONTAS CLARO
   ───────────────────────────────────────────── */
const MESES_PT: Record<string, string> = {
  JANEIRO: "01", FEVEREIRO: "02", MARCO: "03", ABRIL: "04",
  MAIO: "05", JUNHO: "06", JULHO: "07", AGOSTO: "08",
  SETEMBRO: "09", OUTUBRO: "10", NOVEMBRO: "11", DEZEMBRO: "12",
};

export function extrairCompetenciaClaro(texto: string): string {
  const t = normalizar(texto);

  // ex: "Março/2025", "03/2025", "MÊS: Março de 2025"
  const reNomeMes =
    /(?:MES[:\s]+|MES REFERENCIA[:\s]+)?(\w+)\s*[/\-DE\s]+(\d{4})/g;
  let m: RegExpExecArray | null;
  while ((m = reNomeMes.exec(t)) !== null) {
    const nomeMes = normalizar(m[1]!);
    const ano = m[2]!;
    const num = MESES_PT[nomeMes];
    if (num && ano.length === 4) return `${num}${ano}`;
  }

  // ex: "03/2025"
  const reNumMes = /\b(0[1-9]|1[0-2])\s*[/\-]\s*(\d{4})\b/;
  const m2 = reNumMes.exec(t);
  if (m2) return `${m2[1]!}${m2[2]!}`;

  return "";
}

export function extrairCodigoClaro(texto: string): string {
  const t = normalizar(texto);

  // "003/406077330" → "406077330"
  const reComPrefixo = /\b003\s*[/\-]\s*(\d{6,12})\b/;
  const m1 = reComPrefixo.exec(t);
  if (m1) return m1[1]!.trim();

  // "Código NET: 123456789"
  const reCodigo = /(?:CODIGO\s+NET|CODIGO|COD)[:\s]*(\d{6,12})/;
  const m2 = reCodigo.exec(t);
  if (m2) return m2[1]!.trim();

  return "";
}

/* ─────────────────────────────────────────────
   OBJETO — REQUISIÇÕES
   ───────────────────────────────────────────── */
export function extrairObjeto(texto: string, tipo: DocumentType): string {
  const t = normalizar(texto);

  const reObjeto = /(?:OBJETO|DESCRICAO|FINALIDADE|MATERIAL)[:\s]+([^\n]{5,80})/;
  const m = reObjeto.exec(t);
  if (m?.[1]) return m[1].trim();

  if (tipo === "requisicao-servico") {
    const re = /REQUISICAO DE SERVICO E LOCACOES[:\s]*[\-–]?\s*([^\n]{5,80})/;
    const ms = re.exec(t);
    if (ms?.[1]) return ms[1].trim();
  }

  return "";
}

/* ─────────────────────────────────────────────
   TERMO NELMAC
   ───────────────────────────────────────────── */
export function extrairTermoNelmac(texto: string): string {
  const t = normalizar(texto);
  for (const termo of NELMAC_TERMO_OPTIONS) {
    if (t.includes(normalizar(termo))) return termo;
  }
  return NELMAC_TERMO_OPTIONS[0]!;
}

/* ─────────────────────────────────────────────
   EXTRATOR PRINCIPAL
   ───────────────────────────────────────────── */
export function extrairCampos(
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
        nome: extrairNomeColaborador(texto),
        pats: extrairPats(texto),
      } as Partial<FormularioData>;

    case "radio":
      return {
        ...base,
        nome: extrairNomeColaborador(texto),
        series: extrairSeries(texto),
      } as Partial<FormularioData>;

    case "nelmac":
      return {
        ...base,
        termo: extrairTermoNelmac(texto),
        nome: extrairNomeColaborador(texto),
        nelmacs: extrairNelmacs(texto),
        pats: extrairPats(texto),
      } as Partial<FormularioData>;

    case "celular":
      return {
        ...base,
        nome: extrairNomeColaborador(texto),
      } as Partial<FormularioData>;

    case "devolucao":
      return {
        ...base,
        nome: extrairNomeColaborador(texto),
        identificadores: extrairIdentificadores(texto),
      } as Partial<FormularioData>;

    case "requisicao-materiais":
      return {
        ...base,
        objeto: extrairObjeto(texto, tipo),
      } as Partial<FormularioData>;

    case "requisicao-servico":
      return {
        ...base,
        objeto: extrairObjeto(texto, tipo),
      } as Partial<FormularioData>;

    case "contas-claro":
      return {
        ...base,
        competencia: extrairCompetenciaClaro(texto),
        codigo: extrairCodigoClaro(texto),
      } as Partial<FormularioData>;

    default:
      return base;
  }
}

/* ─────────────────────────────────────────────
   AVALIAÇÃO DE CONFIANÇA DO FORMULÁRIO
   ───────────────────────────────────────────── */
export function avaliarConfiancaFormulario(
  tipo: DocumentType,
  formulario: Partial<FormularioData>
): { confianca: number; camposFaltando: string[] } {
  const f = formulario as Record<string, unknown>;
  const faltando: string[] = [];

  const verificar = (campo: string, label: string, lista?: boolean) => {
    if (lista) {
      const val = f[campo] as unknown[];
      if (!val || val.length === 0) faltando.push(label);
    } else {
      if (!f[campo] || String(f[campo]).trim() === "") faltando.push(label);
    }
  };

  switch (tipo) {
    case "desktop":
    case "notebook":
    case "monitor":
      verificar("nome", "nome do colaborador");
      verificar("pats", "PATs", true);
      break;
    case "radio":
      verificar("nome", "nome do colaborador");
      verificar("series", "séries", true);
      break;
    case "nelmac":
      verificar("termo", "tipo de termo");
      verificar("nome", "nome do colaborador");
      verificar("nelmacs", "NELMACs", true);
      break;
    case "celular":
      verificar("nome", "nome do colaborador");
      break;
    case "devolucao":
      verificar("nome", "nome do colaborador");
      verificar("identificadores", "identificadores", true);
      break;
    case "requisicao-materiais":
    case "requisicao-servico":
      verificar("objeto", "objeto");
      break;
    case "contas-claro":
      verificar("competencia", "competência");
      verificar("codigo", "código");
      break;
  }

  const confianca = Math.round(100 - (faltando.length / 3) * 100);
  return { confianca: Math.max(0, confianca), camposFaltando: faltando };
}
