import { useState, useEffect, useCallback } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";

// Usa o CDN com a versão exata que react-pdf empacota internamente,
// garantindo que API e worker sejam sempre a mesma versão.
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  arquivo: File;
  nomeOriginal: string;
  onFechar: () => void;
}

export function PdfViewer({ arquivo, nomeOriginal, onFechar }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [zoom, setZoom] = useState(1.0);

  // Cria a object URL uma única vez e revoga ao desmontar para evitar leak
  const [url] = useState<string>(() => {
    const objectUrl = URL.createObjectURL(arquivo);
    return objectUrl;
  });

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [url]);

  const onDocumentLoadError = useCallback((error: Error) => {
    console.error("[PdfViewer] Falha ao carregar PDF:", error.message, "\nArquivo:", arquivo.name, "\nURL:", url);
  }, [arquivo.name, url]);

  const onDocumentLoadSuccess = useCallback(
    ({ numPages }: { numPages: number }) => {
      setNumPages(numPages);
    },
    []
  );

  const paginaAnterior = () => setPaginaAtual((p) => Math.max(1, p - 1));
  const proximaPagina = () => setPaginaAtual((p) => Math.min(numPages, p + 1));
  const zoomIn = () => setZoom((z) => Math.min(2.5, z + 0.2));
  const zoomOut = () => setZoom((z) => Math.max(0.4, z - 0.2));
  const resetarZoom = () => setZoom(1.0);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm overflow-y-auto py-4">
      <div className="relative w-full max-w-4xl mx-4 rounded-2xl border border-border bg-card shadow-2xl flex flex-col max-h-[96vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card rounded-t-2xl shrink-0">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground">Visualizando</p>
            <p className="text-sm font-medium text-foreground truncate">{nomeOriginal}</p>
          </div>

          <div className="flex items-center gap-1 mx-4">
            <button
              onClick={zoomOut}
              aria-label="Diminuir zoom"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={resetarZoom}
              aria-label="Resetar zoom"
              className="px-2 py-1 rounded-lg text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-muted transition-all min-w-[48px] text-center"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              onClick={zoomIn}
              aria-label="Aumentar zoom"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 mr-2">
            <button
              onClick={paginaAnterior}
              disabled={paginaAtual <= 1}
              aria-label="Página anterior"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs text-muted-foreground font-mono px-1">
              {paginaAtual}/{numPages || "—"}
            </span>
            <button
              onClick={proximaPagina}
              disabled={paginaAtual >= numPages}
              aria-label="Próxima página"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={onFechar}
            aria-label="Fechar visualizador"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-muted/30 flex items-start justify-center p-4">
          <Document
            file={url}
            onLoadSuccess={onDocumentLoadSuccess}
            onLoadError={onDocumentLoadError}
            loading={
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <div className="flex flex-col items-center gap-3">
                  <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <span className="text-sm">Carregando PDF...</span>
                </div>
              </div>
            }
            error={
              <div className="flex items-center justify-center py-16 text-destructive">
                <p className="text-sm">Erro ao carregar o PDF.</p>
              </div>
            }
          >
            <Page
              pageNumber={paginaAtual}
              scale={zoom}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              className="shadow-xl rounded-lg overflow-hidden"
            />
          </Document>
        </div>

        <div className="flex items-center justify-center gap-2 px-4 py-2 border-t border-border bg-card rounded-b-2xl shrink-0">
          <button
            onClick={paginaAnterior}
            disabled={paginaAtual <= 1}
            className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="h-3 w-3" />
            Anterior
          </button>
          <span className="text-xs text-muted-foreground">
            Página <strong className="text-foreground">{paginaAtual}</strong> de{" "}
            <strong className="text-foreground">{numPages}</strong>
          </span>
          <button
            onClick={proximaPagina}
            disabled={paginaAtual >= numPages}
            className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            Próxima
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
