import { Sun, Moon, FileText, LogOut } from "lucide-react";
import type { Theme } from "@/hooks/useTheme";

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function Header({ theme, onToggleTheme, onLogout }: HeaderProps) {
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 rounded-xl bg-primary/30 blur-md" />
            <div className="relative rounded-xl bg-gradient-primary p-2.5">
              <FileText className="h-5 w-5 text-white" />
            </div>
          </div>
          <div>
            <h1 className="text-gradient font-bold text-lg leading-tight tracking-tight select-none">
              Renomeador TI
            </h1>
            <p className="text-xs text-muted-foreground leading-none">
              Sistema de Nomenclatura de Documentos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleTheme}
            aria-label={`Alternar para tema ${theme === "dark" ? "claro" : "escuro"}`}
            className="p-2 rounded-xl border border-border bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-all"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            onClick={onLogout}
            aria-label="Sair da sessão"
            title="Sair"
            className="p-2 rounded-xl border border-border bg-muted hover:bg-destructive/10 hover:border-destructive/30 text-muted-foreground hover:text-destructive transition-all"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
