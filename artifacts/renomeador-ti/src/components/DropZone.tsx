import { useRef, useState, useCallback } from "react";
import { Upload, FileText } from "lucide-react";

interface DropZoneProps {
  onArquivos: (files: File[]) => void;
}

export function DropZone({ onArquivos }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files) return;
      const validos = Array.from(files).filter((f) =>
        f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
      );
      if (validos.length > 0) onArquivos(validos);
    },
    [onArquivos]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const handleClick = () => inputRef.current?.click();

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Área de upload de arquivos PDF. Clique ou arraste arquivos aqui."
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`
        relative cursor-pointer rounded-2xl border-2 border-dashed
        transition-all duration-300 select-none outline-none
        focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
        ${dragOver
          ? "border-primary bg-primary/10 scale-[1.01] shadow-glow"
          : "border-border bg-card hover:border-primary/60 hover:bg-card-hover hover:shadow-glow-soft"
        }
      `}
    >
      <div className="flex flex-col items-center justify-center gap-4 py-14 px-8 text-center">
        <div
          className={`
            rounded-2xl p-5 transition-all duration-300
            ${dragOver ? "bg-primary/20" : "bg-muted"}
          `}
        >
          {dragOver ? (
            <FileText className="h-10 w-10 text-primary animate-bounce" />
          ) : (
            <Upload className="h-10 w-10 text-muted-foreground" />
          )}
        </div>

        <div className="space-y-1">
          <p className="text-base font-semibold text-foreground">
            {dragOver ? "Solte os arquivos aqui" : "Arraste PDFs ou clique para selecionar"}
          </p>
          <p className="text-sm text-muted-foreground">
            Apenas arquivos PDF — múltiplos permitidos
          </p>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
          <span className="text-xs font-medium text-primary">PDF</span>
          <span className="text-xs text-muted-foreground">Renomeação manual</span>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
        aria-hidden="true"
      />
    </div>
  );
}
