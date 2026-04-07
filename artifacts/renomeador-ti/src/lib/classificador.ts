import type { DocumentType } from "@/types/document";

export interface ResultadoClassificacao {
  tipo: DocumentType | null;
  confianca: number;
  motivo: string;
}

/* ─── utilidades ─── */
function norm(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function conta(texto: string, termos: string[]): number {
  return termos.filter((t) => texto.includes(t)).length;
}

/**
 * Divide o texto em "zonas" com pesos diferentes.
 * Cabeçalho (primeiros 25%) = peso 3x
 * Corpo (25%–75%)           = peso 1x
 * Rodapé (últimos 25%)      = peso 0.2x  (rodapés, assinaturas, observações)
 */
function dividirZonas(texto: string): {
  cabecalho: string;
  corpo: string;
  rodape: string;
} {
  const linhas = texto.split(/\n/);
  const total = linhas.length;
  const c1 = Math.ceil(total * 0.25);
  const c2 = Math.ceil(total * 0.75);
  return {
    cabecalho: linhas.slice(0, c1).join("\n"),
    corpo: linhas.slice(c1, c2).join("\n"),
    rodape: linhas.slice(c2).join("\n"),
  };
}

function scoreZonas(
  zonas: { cabecalho: string; corpo: string; rodape: string },
  termos: string[]
): number {
  return (
    conta(norm(zonas.cabecalho), termos) * 3 +
    conta(norm(zonas.corpo), termos) * 1 +
    conta(norm(zonas.rodape), termos) * 0.2
  );
}

/* ─── classificador principal ─── */
export function classificarDocumento(texto: string): ResultadoClassificacao {
  const t = norm(texto);
  const zonas = dividirZonas(texto);

  const scores: Array<[DocumentType, number, string]> = [];

  /* ── NFE (Nota Fiscal Eletrônica) ── */
  {
    const sinaisFortes = conta(t, [
      "NOTA FISCAL ELETRONICA",
      "NOTA FISCAL ELETRONICAA",
      "NF-E",
      "NFE",
      "DANFE",
      "CHAVE DE ACESSO",
      "DADOS DOS PRODUTOS",
    ]);
    const sinaisMedios = conta(t, ["NOTA FISCAL", "PROTOCOLO", "NATUREZA DA OPERACAO"]);
    const score = sinaisFortes * 50 + sinaisMedios * 15 +
      scoreZonas(zonas, ["NOTA FISCAL", "CHAVE DE ACESSO", "DADOS DOS PRODUTOS"]);

    if (sinaisFortes >= 1 || sinaisMedios >= 2) {
      scores.push(["nfe", score, "nota fiscal eletrônica detectada"]);
    }
  }

  /* ── CONTAS DA CLARO ── */
  {
    const sinaisFortes = conta(t, [
      "CLARO S.A",
      "CLARO SA",
      "CLARO NXT",
      "TELECOMUNICACOES",
      "TELECOMUNICAÇÕES",
      "CODIGO NET",
      "MES REFERENCIA",
      "MES DE REFERENCIA",
      "NET SERVICOS",
      "NOTA FISCAL DE SERVICOS DE COMUNICACAO",
      "IDENTIFICACAO PARA DEBITO",
      "NOTA FISCAL CLARO",
      "FATURA CLARO",
    ]);
    const sinaisMedios = conta(t, [
      "CLARO", "FATURA", "CODIGO", "MES:", "VENCIMENTO", "BOLETO BANCARIO", "CLIENTE",
    ]);
    const score =
      sinaisFortes * 35 +
      sinaisMedios * 10 +
      scoreZonas(zonas, ["CLARO", "CODIGO NET", "MES REFERENCIA", "NET SERVICOS"]);

    if (
      sinaisFortes >= 1 ||
      (sinaisMedios >= 3 && t.includes("CLARO")) ||
      (sinaisMedios >= 2 && t.includes("NET SERVICOS"))
    ) {
      scores.push(["contas-claro", score, "fatura Claro detectada"]);
    }
  }

  /* ── REQUISIÇÃO DE SERVIÇO / LOCAÇÕES ── */
  {
    const sinaisFortes = conta(t, [
      "RG-SUP-15",
      "REQUISICAO DE SERVICO E LOCACOES",
      "REQUISICAO DE SERVICO",
    ]);
    if (sinaisFortes >= 1) {
      const score =
        sinaisFortes * 90 +
        scoreZonas(zonas, ["RG-SUP-15", "REQUISICAO DE SERVICO"]);
      scores.push(["requisicao-servico", score, "requisição de serviço identificada"]);
    }
  }

  /* ── REQUISIÇÃO DE MATERIAIS ── */
  {
    const sinaisFortes = conta(t, [
      "REQUISICAO DE MATERIAIS",
      "REQUISIÇÃO DE MATERIAIS",
    ]);
    if (sinaisFortes >= 1) {
      const score =
        sinaisFortes * 90 +
        scoreZonas(zonas, ["REQUISICAO DE MATERIAIS"]);
      scores.push(["requisicao-materiais", score, "requisição de materiais identificada"]);
    }
  }

  /* ── CELULAR E LINHA ── */
  {
    const sinaisFortes = conta(t, [
      "TELEFONIA MOVEL",
      "USO DE TELEFONIA MOVEL",
      "DECLARACAO DE RESPONSABILIDADE POR USO DE TELEFONIA",
      "TERMO DE RESPONSABILIDADE - CELULAR",
    ]);
    const sinaisMedios = conta(t, ["CELULAR", "IMEI", "CHIP", "LINHA MOVEL"]);
    const score =
      sinaisFortes * 60 +
      sinaisMedios * 15 +
      scoreZonas(zonas, ["CELULAR", "IMEI", "TELEFONIA"]);

    if (sinaisFortes >= 1 || sinaisMedios >= 2) {
      scores.push(["celular", score, "documento de celular/linha detectado"]);
    }
  }

  /* ── TERMO DE DEVOLUÇÃO ── */
  {
    const sinaisFortes = conta(t, [
      "TERMO DE DEVOLUCAO",
      "RETORNO DE EQUIPAMENTO",
      "DEVOLUCAO DE EQUIPAMENTO",
    ]);
    const sinaisMedios = conta(t, ["DEVOLUCAO", "DEVOLVER", "DEVOLVE"]);
    const score =
      sinaisFortes * 70 +
      sinaisMedios * 20 +
      scoreZonas(zonas, ["DEVOLUCAO", "RETORNO"]);

    if (sinaisFortes >= 1 || sinaisMedios >= 1) {
      scores.push(["devolucao", score, "termo de devolução identificado"]);
    }
  }

  /* ── TERMOS DE EQUIPAMENTO TI ── */
  const ehTermoTi =
    t.includes("TERMO DE RESPONSABILIDADE") ||
    t.includes("ENTREGA E USO DE EQUIPAMENTO") ||
    t.includes("DESCRICAO DO") ||
    (t.includes("EQUIPAMENTO") && t.includes("RESPONSABILIDADE"));

  if (ehTermoTi) {
    /* NELMAC */
    if (/NELMAC\s*[:\-–]?\s*\d/.test(t) || t.includes("NELMAC")) {
      const score =
        80 + scoreZonas(zonas, ["NELMAC"]);
      scores.push(["nelmac", score, "NELMAC detectado"]);
    }

    /* RÁDIO — tem série mas não tem PAT */
    const temSerie =
      /(?:NUMERO\s+DE\s+SERIE|SERIE|S\/N)\s*[:\-]?\s*[A-Z0-9]{4,}/i.test(t);
    const temMarcaRadio =
      conta(t, ["RADIO", "RÁDIO", "MOTOROLA", "KENWOOD", "ICOM", "HYTERA"]) >= 1;

    if ((temSerie && temMarcaRadio) || conta(t, ["RADIO", "RÁDIO"]) >= 2) {
      const score = 75 + scoreZonas(zonas, ["RADIO", "SERIE"]);
      scores.push(["radio", score, "rádio com número de série detectado"]);
    }

    /* MONITOR */
    if (
      conta(t, ["MONITOR", "TELA", "DISPLAY"]) >= 1 &&
      !t.includes("NOTEBOOK") &&
      !t.includes("LAPTOP") &&
      !t.includes("RADIO") &&
      !t.includes("RÁDIO") &&
      !t.includes("NELMAC")
    ) {
      const score = 60 + scoreZonas(zonas, ["MONITOR"]);
      scores.push(["monitor", score, "monitor detectado"]);
    }

    /* NOTEBOOK */
    if (
      t.includes("NOTEBOOK") ||
      t.includes("LAPTOP") ||
      (t.includes("COMPUTADOR") && t.includes("PORTATIL"))
    ) {
      const score = 70 + scoreZonas(zonas, ["NOTEBOOK", "LAPTOP"]);
      scores.push(["notebook", score, "notebook detectado"]);
    }

    /* DESKTOP */
    if (
      t.includes("DESKTOP") ||
      t.includes("OPTIPLEX") ||
      t.includes("MICRO COMPUTADOR") ||
      (t.includes("COMPUTADOR") && !t.includes("PORTATIL") && !t.includes("NOTEBOOK")) ||
      (t.includes("CPU") && !t.includes("NOTEBOOK") && !t.includes("RADIO"))
    ) {
      const score = 65 + scoreZonas(zonas, ["DESKTOP", "COMPUTADOR", "CPU"]);
      scores.push(["desktop", score, "desktop detectado"]);
    }

    /* Fallback genérico */
    if (scores.filter(([, s]) => s > 0).length === 0) {
      scores.push(["desktop", 20, "termo de TI genérico — revisar manualmente"]);
    }
  }

  if (scores.length === 0) {
    return { tipo: null, confianca: 0, motivo: "nenhum padrão reconhecido" };
  }

  scores.sort((a, b) => b[1] - a[1]);
  const [tipo, score, motivo] = scores[0]!;
  return { tipo, confianca: Math.min(100, Math.round(score)), motivo };
}
