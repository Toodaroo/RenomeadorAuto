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
  Wand2,
  Loader2,
  Info,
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
  onAutoPreenchimento: () => void;
}

const STATUS_CONFIG = {
  idle: null,
  processando: {
    cor: "text-arcano",
    bg: "bg-arcano/10 border-arcano/30",
    icone: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
  },
  pronto: {
    cor: "text-success",
    bg: "bg-success/10 border-success/30",
    icone: <CheckCircle className="h-3.5 w-3.5" />,
  },
  revisar: {
    cor: "text-warning",
    bg: "bg-warning/10 border-warning/30",
    icone: <AlertCircle className="h-3.5 w-3.5" />,
  },
  erro: {
    cor: "text-destructive",
    bg: "bg-destructive/10 border-destructive/30",
    icone: <AlertCircle className="h-3.5 w-3.5" />,
  },
};

const STATUS_LABELS = {
  processando: "Processando...",
  pronto: "Auto preenchido",
  revisar: "Revisar",
  erro: "Erro no OCR",
};

export function CardArquivo({
  arquivo,
  onRemover,
  onAtualizarTipo,
  onAtualizarFormulario,
  onLimpar,
  onAutoPreenchimento,
}: CardArquivoProps) {
  const [previewAberto, setPreviewAberto] = useState(false);

  const resultado = gerarNomeFinal(arquivo.formulario, arquivo.extensao);
  const temTipo = arquivo.tipoDocumental !== "";
  const pronto = resultado.valido;
  const isProcessando = arquivo.ocrStatus === "processando";
  const statusConfig =
    arquivo.ocrStatus !== "idle" ? STATUS_CONFIG[arquivo.ocrStatus] : null;

  return (
    <>
      <div
        className={`
          rounded-2xl border transition-all duration-300
          ${pronto
            ? "border-success/40 bg-card shadow-success-glow"
            : arquivo.ocrStatus === "revisar"
            ? "border-warning/30 bg-card"
            : arquivo.ocrStatus === "erro"
            ? "border-destructive/30 bg-card"
            : "border-border bg-card hover:border-primary/40"
          }
        `}
      >
        <div className="p-4">
          {/* ── Cabeçalho ── */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                className={`
                  shrink-0 rounded-xl p-2.5 transition-colors
                  ${pronto
                    ? "bg-success/10"
                    : arquivo.ocrStatus === "revisar"
                    ? "bg-warning/10"
                    : "bg-muted"
                  }
                `}
              >
                <File
                  className={`h-5 w-5 ${
                    pronto
                      ? "text-success"
                      : arquivo.ocrStatus === "revisar"
                      ? "text-warning"
                      : "text-muted-foreground"
                  }`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="text-sm font-medium text-foreground truncate"
                  title={arquivo.nomeOriginal}
                >
                  {arquivo.nomeOriginal}
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-xs text-muted-foreground">
                    {formatarTamanho(arquivo.tamanho)}
                  </span>
                  <span className="text-muted-foreground text-xs">·</span>
                  <span className="text-xs font-mono text-primary/70 uppercase">
                    {arquivo.extensao.replace(".", "") || "sem ext"}
                  </span>
                  {pronto && (
                    <>
                      <span className="text-muted-foreground text-xs">·</span>
                      <span className="flex items-center gap-1 text-xs text-success font-medium">
                        <CheckCircle className="h-3 w-3" />
                        Pronto para baixar
                      </span>
                    </>
                  )}
                  {statusConfig && !pronto && arquivo.ocrStatus !== "idle" && (
                    <>
                      <span className="text-muted-foreground text-xs">·</span>
                      <span
                        className={`flex items-center gap-1 text-xs font-medium ${statusConfig.cor}`}
                      >
                        {statusConfig.icone}
                        {STATUS_LABELS[arquivo.ocrStatus as keyof typeof STATUS_LABELS]}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={onAutoPreenchimento}
                disabled={isProcessando}
                aria-label="Auto preencher com OCR"
                title="Auto preencher com OCR"
                className={`
                  flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium
                  border transition-all duration-200
                  ${isProcessando
                    ? "border-arcano/30 bg-arcano/5 text-arcano cursor-not-allowed"
                    : "border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 hover:border-primary/50"
                  }
                `}
              >
                {isProcessando ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                {isProcessando ? "Processando..." : "Auto preencher"}
              </button>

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

          {/* ── Progresso OCR ── */}
          {isProcessando && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-arcano font-medium">
                  {arquivo.ocrProgresso.etapa || "Iniciando..."}
                </span>
                <span className="text-xs font-mono text-arcano">
                  {arquivo.ocrProgresso.porcentagem}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-arcano transition-all duration-300"
                  style={{ width: `${arquivo.ocrProgresso.porcentagem}%` }}
                />
              </div>
            </div>
          )}

          {/* ── Aviso pós OCR ── */}
          {arquivo.ocrStatus === "revisar" && arquivo.ocrMotivo && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2">
              <Info className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
              <p className="text-xs text-warning">{arquivo.ocrMotivo}</p>
            </div>
          )}
          {arquivo.ocrStatus === "erro" && arquivo.ocrMotivo && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
              <AlertCircle className="h-3.5 w-3.5 text-destructive shrink-0 mt-0.5" />
              <p className="text-xs text-destructive">{arquivo.ocrMotivo}</p>
            </div>
          )}

          {/* ── Tipo Documental ── */}
          <div className="mt-4">
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
              Tipo Documental
            </label>
            <div className="relative">
              <select
                value={arquivo.tipoDocumental}
                onChange={(e) =>
                  onAtualizarTipo(e.target.value as DocumentType)
                }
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

          {/* ── Formulário Dinâmico ── */}
          {temTipo && (
            <div className="mt-4 pt-4 border-t border-border/60">
              <FormularioDinamico
                tipo={arquivo.tipoDocumental as DocumentType}
                formulario={arquivo.formulario}
                onChange={onAtualizarFormulario}
              />
            </div>
          )}

          {/* ── Preview do nome + Botão download ── */}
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
                    // Salvar exemplo aprovado — fire-and-forget, sem bloquear o download
                    if (arquivo.tipoDocumental) {
                      fetch("/api/examples/save", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          docType: arquivo.tipoDocumental,
                          ocrSnippet: arquivo.textoExtraido?.slice(0, 600) ?? "",
                          fields: arquivo.formulario,
                          nomeFinal: resultado.nome,
                        }),
                      }).catch(() => { /* ignora falha silenciosamente */ });
                    }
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
                title={
                  resultado.valido
                    ? "Baixar arquivo renomeado"
                    : "Preencha todos os campos obrigatórios"
                }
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
