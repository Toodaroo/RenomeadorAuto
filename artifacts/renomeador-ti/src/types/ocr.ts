import type { DocumentType, FormularioData } from "./document";

export type OcrStatus =
  | "idle"
  | "processando"
  | "pronto"
  | "revisar"
  | "erro";

export interface OcrProgresso {
  etapa: string;
  porcentagem: number;
}

export interface OcrResultado {
  status: OcrStatus;
  textoExtraido: string;
  tipoDetectado: DocumentType | null;
  formularioSugerido: Partial<FormularioData>;
  confianca: number;
  motivo?: string;
}

export type OcrProgressoCallback = (etapa: string, porcentagem: number) => void;
