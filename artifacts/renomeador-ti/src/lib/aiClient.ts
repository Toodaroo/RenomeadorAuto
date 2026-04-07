import type { DocumentType, FormularioData, Identificador } from "@/types/document";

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

const AI_SUPPORTED_TYPES: DocumentType[] = [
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
];

export function isAiSupportedType(tipo: DocumentType | ""): tipo is DocumentType {
  return AI_SUPPORTED_TYPES.includes(tipo as DocumentType);
}

export async function chamarIaExtract(
  docType: DocumentType,
  pages: string[],
  pageImages?: string[]
): Promise<AiExtractionResult> {
  const res = await fetch("/api/ai/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ docType, pages, pageImages }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Erro HTTP ${res.status} na IA.`);
  }

  const json = (await res.json()) as { ok: boolean; data?: AiExtractionResult; message?: string };

  if (!json.ok || !json.data) {
    throw new Error(json.message ?? "IA retornou resposta inválida.");
  }

  return json.data;
}

export function aiResultToFormulario(
  tipo: DocumentType,
  ai: AiExtractionResult
): Partial<FormularioData> {
  switch (tipo) {
    case "radio":
      return {
        tipo: "radio",
        nome: ai.collaboratorName ?? "",
        series: ai.series,
      };

    case "requisicao-materiais":
      return {
        tipo: "requisicao-materiais",
        objeto: ai.object ?? "",
      };

    case "requisicao-servico":
      return {
        tipo: "requisicao-servico",
        objeto: ai.object ?? "",
      };

    case "devolucao": {
      const identificadores: Identificador[] = [
        ...ai.pats.map((v) => ({ id: crypto.randomUUID(), tipo: "PAT" as const, valor: v })),
        ...ai.nelmacs.map((v) => ({ id: crypto.randomUUID(), tipo: "NELMAC" as const, valor: v })),
        ...ai.series.map((v) => ({ id: crypto.randomUUID(), tipo: "SÉRIE" as const, valor: v })),
        ...ai.imeis.map((v) => ({ id: crypto.randomUUID(), tipo: "IMEI" as const, valor: v })),
      ];
      return {
        tipo: "devolucao",
        nome: ai.collaboratorName ?? "",
        identificadores,
      };
    }

    case "nelmac":
      return {
        tipo: "nelmac",
        nome: ai.collaboratorName ?? "",
        nelmacs: ai.nelmacs,
      };

    case "desktop":
      return {
        tipo: "desktop",
        nome: ai.collaboratorName ?? "",
        pats: ai.pats,
      };

    case "notebook":
      return {
        tipo: "notebook",
        nome: ai.collaboratorName ?? "",
        pats: ai.pats,
      };

    case "monitor":
      return {
        tipo: "monitor",
        nome: ai.collaboratorName ?? "",
        pats: ai.pats,
      };

    case "celular":
      return {
        tipo: "celular",
        nome: ai.collaboratorName ?? "",
      };

    case "contas-claro":
      return {
        tipo: "contas-claro",
        competencia: ai.object ?? "",
        codigo: ai.pats[0] ?? "",
      };

    default:
      return {};
  }
}

export function precisaDeIa(
  tipo: DocumentType,
  formulario: Partial<FormularioData>,
  status: string
): boolean {
  if (!isAiSupportedType(tipo)) return false;
  if (status === "revisar") return true;

  const f = formulario as Record<string, unknown>;

  switch (tipo) {
    case "radio":
      return !f["nome"] || (f["series"] as string[] | undefined)?.length === 0;
    case "requisicao-materiais":
    case "requisicao-servico": {
      const obj = String(f["objeto"] ?? "").trim();
      if (!obj) return true;
      // Objeto com uma única palavra provavelmente está incompleto (ex: "CABO", "BATERIA")
      // A IA faz a sumarização semântica correta nesses casos
      const palavras = obj.split(/\s+/).filter(Boolean);
      return palavras.length === 1;
    }
    case "devolucao":
      return (
        !f["nome"] ||
        !f["identificadores"] ||
        (f["identificadores"] as Identificador[]).length === 0
      );
    default:
      return false;
  }
}
