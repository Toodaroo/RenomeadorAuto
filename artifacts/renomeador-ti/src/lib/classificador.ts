import type { DocumentType } from "@/types/document";

export interface ResultadoClassificacao {
  tipo: DocumentType | null;
  confianca: number;
  motivo: string;
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function contem(texto: string, termos: string[]): number {
  return termos.filter((t) => texto.includes(t)).length;
}

export function classificarDocumento(texto: string): ResultadoClassificacao {
  const t = normalizar(texto);

  const scores: Array<[DocumentType, number, string]> = [];

  // --- Contas da Claro ---
  {
    const sinais = contem(t, [
      "CLARO",
      "FATURA",
      "TELECOMUNICACOES",
      "CODIGO NET",
      "MES REFERENCIA",
      "MES:",
      "CONTA CLARO",
      "CLARO S.A",
    ]);
    if (sinais >= 2) {
      scores.push(["contas-claro", sinais * 20, "fatura Claro detectada"]);
    } else if (sinais >= 1 && t.includes("CODIGO")) {
      scores.push(["contas-claro", 25, "possível fatura Claro"]);
    }
  }

  // --- Requisição de Serviço / Locações ---
  {
    const sinais = contem(t, [
      "RG-SUP-15",
      "REQUISICAO DE SERVICO E LOCACOES",
      "REQUISIÇÃO DE SERVIÇO E LOCAÇÕES",
    ]);
    if (sinais >= 1) {
      scores.push([
        "requisicao-servico",
        sinais * 80,
        "requisição de serviço identificada",
      ]);
    }
  }

  // --- Requisição de Materiais ---
  {
    const sinais = contem(t, [
      "REQUISICAO DE MATERIAIS",
      "REQUISIÇÃO DE MATERIAIS",
    ]);
    if (sinais >= 1) {
      scores.push([
        "requisicao-materiais",
        sinais * 80,
        "requisição de materiais identificada",
      ]);
    }
  }

  // --- Celular e Linha ---
  {
    const sinais = contem(t, [
      "TELEFONIA MOVEL",
      "USO DE TELEFONIA MOVEL",
      "CELULAR",
      "IMEI",
      "NUMERO DE LINHA",
      "DECLARACAO DE RESPONSABILIDADE POR USO DE TELEFONIA",
    ]);
    if (sinais >= 2) {
      scores.push(["celular", sinais * 18, "documento de celular/linha"]);
    } else if (sinais >= 1 && (t.includes("LINHA") || t.includes("CHIPS"))) {
      scores.push(["celular", 30, "possível celular/linha"]);
    }
  }

  // --- Termo de Devolução ---
  {
    const sinais = contem(t, [
      "TERMO DE DEVOLUCAO",
      "DEVOLUCAO",
      "RETORNO DE EQUIPAMENTO",
      "DEVOLVE",
    ]);
    if (sinais >= 1) {
      scores.push([
        "devolucao",
        sinais * 50,
        "termo de devolução identificado",
      ]);
    }
  }

  // --- Termos com equipamento de TI ---
  const ehTermoTi =
    t.includes("TERMO DE RESPONSABILIDADE") ||
    t.includes("ENTREGA E USO DE EQUIPAMENTO") ||
    (t.includes("EQUIPAMENTO") && t.includes("RESPONSABILIDADE"));

  if (ehTermoTi) {
    // Nelmac
    if (
      /NELMAC\s*[:\-–]?\s*\d/.test(t) ||
      (t.includes("NELMAC") && t.includes("EQUIPAMENTO"))
    ) {
      scores.push(["nelmac", 70, "NELMAC detectado no termo"]);
    }

    // Rádio
    const ehRadio =
      contem(t, ["RADIO", "RÁDIO", "NUMERO DE SERIE", "MOTOROLA", "KENWOOD", "ICOM"]) >= 1 &&
      (t.includes("SERIE") || t.includes("NÚMERO DE SÉRIE"));
    if (ehRadio) {
      scores.push(["radio", 65, "rádio com número de série detectado"]);
    }

    // Monitor
    if (
      (t.includes("MONITOR") &&
        !t.includes("NOTEBOOK") &&
        !t.includes("DESKTOP") &&
        !t.includes("COMPUTADOR")) ||
      (t.includes("MONITOR") && t.includes("PAT") && !t.includes("NELMAC"))
    ) {
      scores.push(["monitor", 55, "monitor detectado"]);
    }

    // Notebook
    if (
      t.includes("NOTEBOOK") ||
      t.includes("LAPTOP") ||
      (t.includes("COMPUTADOR") && t.includes("PORTATIL"))
    ) {
      scores.push(["notebook", 60, "notebook detectado"]);
    }

    // Desktop
    if (
      t.includes("DESKTOP") ||
      t.includes("OPTIPLEX") ||
      t.includes("MICRO COMPUTADOR") ||
      (t.includes("CPU") && !t.includes("NOTEBOOK")) ||
      (t.includes("COMPUTADOR") && !t.includes("PORTATIL") && !t.includes("NOTEBOOK"))
    ) {
      scores.push(["desktop", 58, "desktop/computador detectado"]);
    }

    // Fallback genérico: responsabilidade sem classificar
    if (scores.filter(([, s]) => s > 0).length === 0 && ehTermoTi) {
      scores.push([
        "desktop",
        20,
        "termo de TI genérico — revisar manualmente",
      ]);
    }
  }

  if (scores.length === 0) {
    return { tipo: null, confianca: 0, motivo: "nenhum padrão reconhecido" };
  }

  scores.sort((a, b) => b[1] - a[1]);
  const [tipo, score, motivo] = scores[0]!;

  const confianca = Math.min(100, score);
  return { tipo, confianca, motivo };
}
