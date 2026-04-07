import { useState } from "react";
import { useArquivos } from "@/hooks/useArquivos";
import type { DocumentType, FormularioData } from "@/types/document";
import { DropZone } from "@/components/DropZone";
import { CardArquivo } from "@/components/CardArquivo";
import { EstadoVazio } from "@/components/EstadoVazio";
import { CheckCircle, Download, Loader2, Wand2 } from "lucide-react";
import { gerarNomeFinal } from "@/lib/geradorNome";
import { baixarTudoZip } from "@/lib/download";

export function Home() {
  const {
    arquivos,
    adicionarArquivos,
    removerArquivo,
    atualizarTipo,
    atualizarFormulario,
    limparFormulario,
    iniciarOcr,
    iniciarOcrTodos,
    processandoTodos,
    progressoTodos,
  } = useArquivos();

  const [gerandoZip, setGerandoZip] = useState(false);

  const prontos = arquivos.filter((a) =>
    gerarNomeFinal(a.formulario, a.extensao).valido
  ).length;

  async function handleBaixarTudo() {
    if (gerandoZip) return;
    const validos = arquivos
      .map((a) => ({ arquivo: a.arquivo, resultado: gerarNomeFinal(a.formulario, a.extensao) }))
      .filter(({ resultado }) => resultado.valido)
      .map(({ arquivo, resultado }) => ({ arquivo, nomeNovo: resultado.nome }));
    if (validos.length === 0) return;
    setGerandoZip(true);
    try {
      await baixarTudoZip(validos);
    } finally {
      setGerandoZip(false);
    }
  }

  const pendentes = arquivos.filter(
    (a) => a.ocrStatus !== "pronto" && a.ocrStatus !== "processando"
  ).length;

  const labelBotaoTodos = processandoTodos
    ? progressoTodos
      ? `Auto preenchendo ${progressoTodos.atual}/${progressoTodos.total}`
      : "Processando..."
    : "Auto preencher todos";

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-foreground">
          Upload de Documentos
        </h2>
        <p className="text-sm text-muted-foreground">
          Envie os PDFs, clique em{" "}
          <strong className="text-primary font-semibold">Auto preencher</strong>{" "}
          para OCR automático ou preencha manualmente.
        </p>
      </div>

      <DropZone onArquivos={adicionarArquivos} />

      {arquivos.length > 0 && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-foreground">
              {arquivos.length} arquivo{arquivos.length !== 1 ? "s" : ""}
            </span>
            {prontos > 0 && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 text-sm text-success font-medium">
                  <CheckCircle className="h-4 w-4" />
                  {prontos} pronto{prontos !== 1 ? "s" : ""}
                </div>
                <button
                  onClick={handleBaixarTudo}
                  disabled={gerandoZip}
                  aria-label="Baixar todos os arquivos válidos em ZIP"
                  className={`
                    flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                    border transition-all duration-200
                    ${gerandoZip
                      ? "border-success/30 bg-success/5 text-success cursor-not-allowed"
                      : "border-success/30 bg-success/5 text-success hover:bg-success/10 hover:border-success/50"
                    }
                  `}
                >
                  {gerandoZip ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {gerandoZip ? "Gerando ZIP..." : "Baixar tudo"}
                </button>
              </div>
            )}
          </div>

          {pendentes > 0 && (
            <button
              onClick={iniciarOcrTodos}
              disabled={processandoTodos}
              aria-label="Auto preencher todos os arquivos"
              className={`
                flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                border transition-all duration-200
                ${processandoTodos
                  ? "border-arcano/30 bg-arcano/5 text-arcano cursor-not-allowed"
                  : "border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 hover:border-primary/50"
                }
              `}
            >
              {processandoTodos ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              {labelBotaoTodos}
            </button>
          )}
        </div>
      )}

      {arquivos.length === 0 ? (
        <EstadoVazio />
      ) : (
        <div className="space-y-4">
          {arquivos.map((arquivo) => (
            <CardArquivo
              key={arquivo.id}
              arquivo={arquivo}
              onRemover={() => removerArquivo(arquivo.id)}
              onAtualizarTipo={(tipo: DocumentType) =>
                atualizarTipo(arquivo.id, tipo)
              }
              onAtualizarFormulario={(dados: Partial<FormularioData>) =>
                atualizarFormulario(arquivo.id, dados)
              }
              onLimpar={() => limparFormulario(arquivo.id)}
              onAutoPreenchimento={() => iniciarOcr(arquivo.id)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
