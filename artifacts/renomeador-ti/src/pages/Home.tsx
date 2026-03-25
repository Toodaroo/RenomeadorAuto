import { useArquivos } from "@/hooks/useArquivos";
import type { DocumentType, FormularioData } from "@/types/document";
import { DropZone } from "@/components/DropZone";
import { CardArquivo } from "@/components/CardArquivo";
import { EstadoVazio } from "@/components/EstadoVazio";
import { CheckCircle } from "lucide-react";
import { gerarNomeFinal } from "@/lib/geradorNome";

export function Home() {
  const {
    arquivos,
    adicionarArquivos,
    removerArquivo,
    atualizarTipo,
    atualizarFormulario,
    limparFormulario,
  } = useArquivos();

  const prontos = arquivos.filter((a) =>
    gerarNomeFinal(a.formulario, a.extensao).valido
  ).length;

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-foreground">
          Upload de Documentos
        </h2>
        <p className="text-sm text-muted-foreground">
          Selecione os PDFs, escolha o tipo documental e preencha os dados para renomear.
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
              <div className="flex items-center gap-1.5 text-sm text-success font-medium">
                <CheckCircle className="h-4 w-4" />
                {prontos} pronto{prontos !== 1 ? "s" : ""}
              </div>
            )}
          </div>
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
            />
          ))}
        </div>
      )}
    </main>
  );
}
