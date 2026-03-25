import { FolderOpen } from "lucide-react";

export function EstadoVazio() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-2xl bg-primary/10 blur-xl scale-110" />
        <div className="relative rounded-2xl bg-muted p-6 border border-border">
          <FolderOpen className="h-10 w-10 text-muted-foreground" />
        </div>
      </div>
      <p className="text-base font-medium text-muted-foreground">
        Nenhum arquivo carregado
      </p>
      <p className="text-sm text-muted-foreground/70 mt-1">
        Arraste PDFs na área acima para começar
      </p>
    </div>
  );
}
