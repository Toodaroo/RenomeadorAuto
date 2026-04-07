import type { FormularioData, Identificador } from "@/types/document";
import { normalizarNome, normalizarObjeto } from "./normalizacao";

function sep(partes: string[]): string {
  return partes.filter(Boolean).join(" - ");
}

function formatarPats(pats: string[]): string[] {
  return pats
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean)
    .map((p) => `PAT${p}`);
}

function formatarSeries(series: string[]): string[] {
  return series
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .map((s) => `SÉRIE ${s}`);
}

function formatarNelmacs(nelmacs: string[]): string[] {
  return nelmacs
    .map((n) => n.trim().toUpperCase())
    .filter(Boolean)
    .map((n) => `NELMAC ${n}`);
}

function formatarIdentificadores(ids: Identificador[]): string[] {
  return ids
    .filter((i) => i.valor.trim())
    .map((i) => {
      const val = i.valor.trim().toUpperCase();
      if (i.tipo === "PAT") return `PAT${val}`;
      if (i.tipo === "NELMAC") return `NELMAC ${val}`;
      if (i.tipo === "SÉRIE") return `SÉRIE ${val}`;
      if (i.tipo === "IMEI") return `IMEI ${val}`;
      if (i.tipo === "LINHA") return `LINHA ${val}`;
      return val;
    });
}

export interface ResultadoNome {
  nome: string;
  valido: boolean;
  erros: string[];
}

export function gerarNomeFinal(
  formulario: Partial<FormularioData>,
  extensao: string
): ResultadoNome {
  const erros: string[] = [];

  if (!formulario.tipo) {
    return { nome: "", valido: false, erros: ["Selecione o tipo documental"] };
  }

  let nome = "";

  switch (formulario.tipo) {
    case "desktop": {
      const f = formulario as { tipo: "desktop"; nome?: string; pats?: string[] };
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      const patsValidos = (f.pats ?? []).filter((p) => p.trim());
      if (patsValidos.length === 0) erros.push("Informe ao menos um PAT");
      if (erros.length === 0) {
        nome = sep([
          "TERMO DE RESPONSABILIDADE",
          normalizarNome(f.nome!),
          ...formatarPats(patsValidos),
        ]);
      }
      break;
    }

    case "notebook": {
      const f = formulario as { tipo: "notebook"; nome?: string; pats?: string[] };
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      const patsValidos = (f.pats ?? []).filter((p) => p.trim());
      if (patsValidos.length === 0) erros.push("Informe ao menos um PAT");
      if (erros.length === 0) {
        nome = sep([
          "TERMO DE NOTEBOOK",
          normalizarNome(f.nome!),
          ...formatarPats(patsValidos),
        ]);
      }
      break;
    }

    case "monitor": {
      const f = formulario as { tipo: "monitor"; nome?: string; pats?: string[] };
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      const patsValidos = (f.pats ?? []).filter((p) => p.trim());
      if (patsValidos.length === 0) erros.push("Informe ao menos um PAT");
      if (erros.length === 0) {
        nome = sep([
          "TERMO DE MONITOR",
          normalizarNome(f.nome!),
          ...formatarPats(patsValidos),
        ]);
      }
      break;
    }

    case "radio": {
      const f = formulario as { tipo: "radio"; nome?: string; series?: string[] };
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      const seriesValidas = (f.series ?? []).filter((s) => s.trim());
      if (seriesValidas.length === 0) erros.push("Informe ao menos um número de série");
      if (erros.length === 0) {
        nome = sep([
          "TERMO DE RADIO",
          normalizarNome(f.nome!),
          ...formatarSeries(seriesValidas),
        ]);
      }
      break;
    }

    case "nelmac": {
      const f = formulario as {
        tipo: "nelmac";
        termo?: string;
        nome?: string;
        nelmacs?: string[];
        pats?: string[];
      };
      if (!f.termo?.trim()) erros.push("Selecione o tipo de termo");
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      const nelmacValidos = (f.nelmacs ?? []).filter((n) => n.trim());
      if (nelmacValidos.length === 0) erros.push("Informe ao menos um NELMAC");
      if (erros.length === 0) {
        const patsValidos = (f.pats ?? []).filter((p) => p.trim());
        nome = sep([
          f.termo!,
          normalizarNome(f.nome!),
          ...formatarNelmacs(nelmacValidos),
          ...formatarPats(patsValidos),
        ]);
      }
      break;
    }

    case "celular": {
      const f = formulario as { tipo: "celular"; nome?: string; linha?: string };
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      if (erros.length === 0) {
        const partes: string[] = ["TERMO DE RESPONSABILIDADE", normalizarNome(f.nome!)];
        if (f.linha?.trim()) partes.push(`LINHA ${f.linha.trim()}`);
        nome = sep(partes);
      }
      break;
    }

    case "devolucao": {
      const f = formulario as {
        tipo: "devolucao";
        nome?: string;
        identificadores?: Array<{ id: string; tipo: string; valor: string }>;
      };
      if (!f.nome?.trim()) erros.push("Nome do colaborador é obrigatório");
      const idsValidos = (f.identificadores ?? []).filter((i) => i.valor.trim());
      if (idsValidos.length === 0)
        erros.push("Informe ao menos um identificador");
      if (erros.length === 0) {
        nome = sep([
          "TERMO DE DEVOLUÇÃO",
          normalizarNome(f.nome!),
          ...formatarIdentificadores(
            idsValidos as Array<{ id: string; tipo: "PAT" | "NELMAC" | "SÉRIE" | "IMEI" | "LINHA"; valor: string }>
          ),
        ]);
      }
      break;
    }

    case "nfe": {
      const f = formulario as { tipo: "nfe"; numero?: string; objeto?: string };
      if (!f.numero?.trim()) erros.push("Número da NFE é obrigatório");
      if (!f.objeto?.trim()) erros.push("Objeto é obrigatório");
      if (erros.length === 0) {
        nome = sep(["NFE", f.numero!.trim(), normalizarObjeto(f.objeto!)]);
      }
      break;
    }

    case "requisicao-materiais": {
      const f = formulario as { tipo: "requisicao-materiais"; objeto?: string };
      if (!f.objeto?.trim()) erros.push("Objeto é obrigatório");
      if (erros.length === 0) {
        nome = sep(["REQUISIÇÃO DE MATERIAIS", normalizarObjeto(f.objeto!)]);
      }
      break;
    }

    case "requisicao-servico": {
      const f = formulario as { tipo: "requisicao-servico"; objeto?: string };
      if (!f.objeto?.trim()) erros.push("Objeto é obrigatório");
      if (erros.length === 0) {
        nome = sep([
          "RG-SUP-15-REQUISIÇÃO DE SERVIÇO E LOCAÇÕES",
          normalizarObjeto(f.objeto!),
        ]);
      }
      break;
    }

    case "contas-claro": {
      const f = formulario as {
        tipo: "contas-claro";
        competencia?: string;
        codigo?: string;
      };
      if (!f.competencia?.trim()) erros.push("Competência é obrigatória (MMAAAA)");
      else if (!/^\d{6}$/.test(f.competencia.trim()))
        erros.push("Competência deve ter 6 dígitos (MMAAAA)");
      if (!f.codigo?.trim()) erros.push("Código é obrigatório");
      if (erros.length === 0) {
        nome = sep([f.competencia!.trim(), f.codigo!.trim().toUpperCase()]);
      }
      break;
    }

    default:
      erros.push("Tipo documental inválido");
  }

  if (nome && !nome.endsWith(extensao)) {
    nome = `${nome}${extensao}`;
  }

  return {
    nome,
    valido: erros.length === 0 && nome.length > 0,
    erros,
  };
}
