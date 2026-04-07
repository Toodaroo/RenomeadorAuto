import type { OcrStatus, OcrProgresso } from "./ocr";

export type DocumentType =
  | "desktop"
  | "notebook"
  | "radio"
  | "nelmac"
  | "monitor"
  | "celular"
  | "devolucao"
  | "requisicao-materiais"
  | "requisicao-servico"
  | "contas-claro"
  | "nfe";

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  desktop: "Desktop",
  notebook: "Notebook",
  radio: "Rádio",
  nelmac: "Nelmac",
  monitor: "Monitor",
  celular: "Celular e Linha",
  devolucao: "Termo de Devolução",
  "requisicao-materiais": "Requisição de Materiais",
  "requisicao-servico": "Requisição de Serviço / Locações",
  "contas-claro": "Contas da Claro",
  nfe: "NFE",
};

export const DOCUMENT_TYPES: DocumentType[] = [
  "desktop",
  "notebook",
  "monitor",
  "radio",
  "nelmac",
  "celular",
  "devolucao",
  "requisicao-materiais",
  "requisicao-servico",
  "contas-claro",
  "nfe",
];

export const NELMAC_TERMO_OPTIONS = [
  "TERMO DE RESPONSABILIDADE",
  "TERMO DE COMODATO",
  "TERMO DE TRANSFERÊNCIA",
];

export type IdentificadorTipo = "PAT" | "NELMAC" | "SÉRIE" | "IMEI" | "LINHA";

export interface Identificador {
  id: string;
  tipo: IdentificadorTipo;
  valor: string;
}

export interface FormularioDesktop {
  nome: string;
  pats: string[];
}

export interface FormularioNotebook {
  nome: string;
  pats: string[];
}

export interface FormularioMonitor {
  nome: string;
  pats: string[];
}

export interface FormularioRadio {
  nome: string;
  series: string[];
}

export interface FormularioNelmac {
  termo: string;
  nome: string;
  nelmacs: string[];
  pats: string[];
}

export interface FormularioCelular {
  nome: string;
  linha?: string;
}

export interface FormularioDevolucao {
  nome: string;
  identificadores: Identificador[];
}

export interface FormularioRequisicaoMateriais {
  objeto: string;
}

export interface FormularioRequisicaoServico {
  objeto: string;
}

export interface FormularioContasClaro {
  competencia: string;
  codigo: string;
}

export interface FormularioNfe {
  numero: string;
  objeto: string;
}

export type FormularioData =
  | ({ tipo: "desktop" } & FormularioDesktop)
  | ({ tipo: "notebook" } & FormularioNotebook)
  | ({ tipo: "monitor" } & FormularioMonitor)
  | ({ tipo: "radio" } & FormularioRadio)
  | ({ tipo: "nelmac" } & FormularioNelmac)
  | ({ tipo: "celular" } & FormularioCelular)
  | ({ tipo: "devolucao" } & FormularioDevolucao)
  | ({ tipo: "requisicao-materiais" } & FormularioRequisicaoMateriais)
  | ({ tipo: "requisicao-servico" } & FormularioRequisicaoServico)
  | ({ tipo: "contas-claro" } & FormularioContasClaro)
  | ({ tipo: "nfe" } & FormularioNfe);

export interface ArquivoItem {
  id: string;
  arquivo: File;
  nomeOriginal: string;
  extensao: string;
  tamanho: number;
  tipoDocumental: DocumentType | "";
  formulario: Partial<FormularioData>;
  previewAberto: boolean;
  ocrStatus: OcrStatus;
  ocrProgresso: OcrProgresso;
  ocrMotivo?: string;
  textoExtraido?: string;
}
