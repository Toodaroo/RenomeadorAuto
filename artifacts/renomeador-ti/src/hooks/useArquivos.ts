import { useState, useCallback } from "react";
import type { ArquivoItem, DocumentType, FormularioData } from "@/types/document";

function gerarId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getExtensao(nome: string): string {
  const idx = nome.lastIndexOf(".");
  if (idx === -1) return "";
  return nome.slice(idx).toLowerCase();
}

export function useArquivos() {
  const [arquivos, setArquivos] = useState<ArquivoItem[]>([]);

  const adicionarArquivos = useCallback((files: File[]) => {
    const novos: ArquivoItem[] = files.map((f) => ({
      id: gerarId(),
      arquivo: f,
      nomeOriginal: f.name,
      extensao: getExtensao(f.name),
      tamanho: f.size,
      tipoDocumental: "",
      formulario: {},
      previewAberto: false,
    }));
    setArquivos((prev) => [...prev, ...novos]);
  }, []);

  const removerArquivo = useCallback((id: string) => {
    setArquivos((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const atualizarTipo = useCallback((id: string, tipo: DocumentType) => {
    setArquivos((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, tipoDocumental: tipo, formulario: { tipo } as Partial<FormularioData> }
          : a
      )
    );
  }, []);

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

  const fecharPreview = useCallback((id: string) => {
    setArquivos((prev) =>
      prev.map((a) => (a.id === id ? { ...a, previewAberto: false } : a))
    );
  }, []);

  return {
    arquivos,
    adicionarArquivos,
    removerArquivo,
    atualizarTipo,
    atualizarFormulario,
    limparFormulario,
    togglePreview,
    fecharPreview,
  };
}
