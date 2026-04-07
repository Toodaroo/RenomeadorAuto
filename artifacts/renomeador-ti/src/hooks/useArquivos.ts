import { useState, useCallback } from "react";
import type { ArquivoItem, DocumentType, FormularioData } from "@/types/document";
import type { OcrStatus, OcrProgressoCallback } from "@/types/ocr";
import { autoPreencherArquivo } from "@/lib/autoPreencher";

function gerarId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getExtensao(nome: string): string {
  const idx = nome.lastIndexOf(".");
  if (idx === -1) return "";
  return nome.slice(idx).toLowerCase();
}

function itemInicial(f: File): ArquivoItem {
  return {
    id: gerarId(),
    arquivo: f,
    nomeOriginal: f.name,
    extensao: getExtensao(f.name),
    tamanho: f.size,
    tipoDocumental: "",
    formulario: {},
    previewAberto: false,
    ocrStatus: "idle",
    ocrProgresso: { etapa: "", porcentagem: 0 },
  };
}

export interface ProgressoTodos {
  atual: number;
  total: number;
}

export function useArquivos() {
  const [arquivos, setArquivos] = useState<ArquivoItem[]>([]);
  const [processandoTodos, setProcessandoTodos] = useState(false);
  const [progressoTodos, setProgressoTodos] = useState<ProgressoTodos | null>(null);

  const atualizarItem = useCallback(
    (id: string, patch: Partial<ArquivoItem>) => {
      setArquivos((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...patch } : a))
      );
    },
    []
  );

  const adicionarArquivos = useCallback((files: File[]) => {
    const novos: ArquivoItem[] = files.map(itemInicial);
    setArquivos((prev) => [...prev, ...novos]);
  }, []);

  const removerArquivo = useCallback((id: string) => {
    setArquivos((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const atualizarTipo = useCallback(
    (id: string, tipo: DocumentType) => {
      setArquivos((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                tipoDocumental: tipo,
                formulario: { tipo } as Partial<FormularioData>,
                ocrStatus: a.ocrStatus === "erro" ? "idle" : a.ocrStatus,
              }
            : a
        )
      );
    },
    []
  );

  const atualizarFormulario = useCallback(
    (id: string, dados: Partial<FormularioData>) => {
      setArquivos((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, formulario: { ...a.formulario, ...dados } } : a
        )
      );
    },
    []
  );

  const limparFormulario = useCallback((id: string) => {
    setArquivos((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              tipoDocumental: "",
              formulario: {},
              ocrStatus: "idle",
              ocrProgresso: { etapa: "", porcentagem: 0 },
              ocrMotivo: undefined,
            }
          : a
      )
    );
  }, []);

  const togglePreview = useCallback((id: string) => {
    setArquivos((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, previewAberto: !a.previewAberto } : a
      )
    );
  }, []);

  /* ── Núcleo: processa um ArquivoItem diretamente ──
     Não depende de `arquivos`, portanto não fica stale entre iterações. */
  const processarItem = useCallback(
    async (item: ArquivoItem) => {
      const id = item.id;

      atualizarItem(id, {
        ocrStatus: "processando",
        ocrProgresso: { etapa: "Iniciando...", porcentagem: 0 },
        ocrMotivo: undefined,
      });

      const onProgresso: OcrProgressoCallback = (etapa, porcentagem) => {
        setArquivos((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...a, ocrProgresso: { etapa, porcentagem } }
              : a
          )
        );
      };

      const resultado = await autoPreencherArquivo(item.arquivo, onProgresso);
      const novoStatus: OcrStatus = resultado.status;

      setArquivos((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          return {
            ...a,
            ocrStatus: novoStatus,
            ocrProgresso: { etapa: "Concluído", porcentagem: 100 },
            ocrMotivo: resultado.motivo,
            tipoDocumental: resultado.tipoDetectado ?? a.tipoDocumental,
            formulario:
              Object.keys(resultado.formularioSugerido).length > 0
                ? resultado.formularioSugerido
                : a.formulario,
            textoExtraido: resultado.textoExtraido ?? a.textoExtraido,
          };
        })
      );
    },
    [atualizarItem]
  );

  /* ── Botão individual por card ── */
  const iniciarOcr = useCallback(
    async (id: string) => {
      const item = arquivos.find((a) => a.id === id);
      if (!item) return;
      await processarItem(item);
    },
    [arquivos, processarItem]
  );

  /* ── Botão global: processa todos em sequência ──
     Pula arquivos já em "pronto" e os que estão atualmente "processando".
     Erros individuais não interrompem o lote. */
  const iniciarOcrTodos = useCallback(async () => {
    if (processandoTodos) return;

    const paraProcessar = arquivos.filter(
      (a) => a.ocrStatus !== "pronto" && a.ocrStatus !== "processando"
    );
    if (paraProcessar.length === 0) return;

    setProcessandoTodos(true);
    setProgressoTodos({ atual: 0, total: paraProcessar.length });

    for (let i = 0; i < paraProcessar.length; i++) {
      const item = paraProcessar[i]!;
      setProgressoTodos({ atual: i + 1, total: paraProcessar.length });
      try {
        await processarItem(item);
      } catch {
        /* Continua o próximo mesmo se este falhar */
      }
    }

    setProcessandoTodos(false);
    setProgressoTodos(null);
  }, [processandoTodos, arquivos, processarItem]);

  return {
    arquivos,
    adicionarArquivos,
    removerArquivo,
    atualizarTipo,
    atualizarFormulario,
    limparFormulario,
    togglePreview,
    iniciarOcr,
    iniciarOcrTodos,
    processandoTodos,
    progressoTodos,
  };
}
