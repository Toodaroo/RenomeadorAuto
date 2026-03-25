import { useState } from "react";
import {
  File,
  Trash2,
  RotateCcw,
  Download,
  Eye,
  CheckCircle,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import type { ArquivoItem, DocumentType } from "@/types/document";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/types/document";
import type { FormularioData } from "@/types/document";
import { FormularioDinamico } from "./FormularioDinamico";
import { PdfViewer } from "./PdfViewer";
import { gerarNomeFinal } from "@/lib/geradorNome";
import { baixarArquivoRenomeado } from "@/lib/download";
import { formatarTamanho } from "@/lib/normalizacao";

interface CardArquivoProps {
  arquivo: ArquivoItem;
  onRemover: () => void;
  onAtualizarTipo: (tipo: DocumentType) => void;
  onAtualizarFormulario: (dados: Partial<FormularioData>) => void;
  onLimpar: () => void;
}

export function CardArquivo({
  arquivo,
  onRemover,
  onAtualizarTipo,
  onAtualizarFormulario,
  onLimpar,
}: CardArquivoProps) {
  const [previewAberto, setPreviewAberto] = useState(false);

  const resultado = gerarNomeFinal(arquivo.formulario, arquivo.extensao);
  const temTipo = arquivo.tipoDocumental !== "";
  const pronto = resultado.valido;

  return (
    <>
      <div
        className={`
          rounded-2xl border transition-all duration-300
          ${pronto
            ? "border-success/40 bg-card shadow-success-glow"
            : temTipo
            ? "border-border bg-card hover:border-primary/40"
            : "border-border bg-card hover:border-border"
          }
        `}
      >
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                className={`
                  shrink-0 rounded-xl p-2.5 
                  ${pronto ? "bg-success/10" : "bg-muted"}
                `}
              >
                <File
                  className={`h-5 w-5 ${pronto ? "text-success" : "text-muted-foreground"}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="text-sm font-medium text-foreground truncate"
                  title={arquivo.nomeOriginal}
                >
                  {arquivo.nomeOriginal}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-muted-foreground">
                    {formatarTamanho(arquivo.tamanho)}
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs font-mono text-primary/70 uppercase">
                    {arquivo.extensao.replace(".", "") || "sem ext"}
                  </span>
                  {pronto && (
                    <>
                      <span className="text-xs text-muted-foreground">·</span>
                      <span className="flex items-center gap-1 text-xs text-success font-medium">
                        <CheckCircle className="h-3 w-3" />
                        Pronto
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setPreviewAberto(true)}
                aria-label="Visualizar PDF"
                title="Visualizar PDF"
                className="p-2 rounded-lg text-muted-foreground hover:text-arcano hover:bg-arcano/10 transition-all"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                onClick={onLimpar}
                aria-label="Limpar formulário"
                title="Limpar formulário"
                className="p-2 rounded-lg text-muted-foreground hover:text-warning hover:bg-warning/10 transition-all"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={onRemover}
                aria-label="Remover arquivo"
                title="Remover arquivo"
                className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
              Tipo Documental
            </label>
            <div className="relative">
              <select
                value={arquivo.tipoDocumental}
                onChange={(e) => onAtualizarTipo(e.target.value as DocumentType)}
                className="w-full appearance-none rounded-lg border border-border bg-background px-3 py-2 pr-8 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all cursor-pointer"
              >
                <option value="">Selecione o tipo documental...</option>
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {DOCUMENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          {temTipo && (
            <div className="mt-4 pt-4 border-t border-border/60">
              <FormularioDinamico
                tipo={arquivo.tipoDocumental as DocumentType}
                formulario={arquivo.formulario}
                onChange={onAtualizarFormulario}
              />
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-border/60">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Nome final gerado
                </p>
                {resultado.valido ? (
                  <div className="rounded-lg border border-success/30 bg-success/5 px-3 py-2">
                    <p
                      className="text-sm font-mono text-success font-medium break-all"
                      title={resultado.nome}
                    >
                      {resultado.nome}
                    </p>
                  </div>
                ) : resultado.erros.length > 0 && temTipo ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 space-y-1">
                    {resultado.erros.map((erro, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <AlertCircle className="h-3 w-3 text-destructive shrink-0" />
                        <p className="text-xs text-destructive">{erro}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
                    <p className="text-sm text-muted-foreground italic">
                      {!temTipo
                        ? "Selecione o tipo documental para começar"
                        : "Preencha os campos obrigatórios"}
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  if (resultado.valido) {
                    baixarArquivoRenomeado(arquivo.arquivo, resultado.nome);
                  }
                }}
                disabled={!resultado.valido}
                className={`
                  shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200
                  ${resultado.valido
                    ? "bg-gradient-primary text-white shadow-glow hover:shadow-glow-strong hover:scale-[1.02] active:scale-[0.98]"
                    : "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                  }
                `}
                title={resultado.valido ? "Baixar arquivo renomeado" : "Preencha todos os campos obrigatórios"}
              >
                <Download className="h-4 w-4" />
                Baixar
              </button>
            </div>
          </div>
        </div>
      </div>

      {previewAberto && (
        <PdfViewer
          arquivo={arquivo.arquivo}
          nomeOriginal={arquivo.nomeOriginal}
          onFechar={() => setPreviewAberto(false)}
        />
      )}
    </>
  );
}
