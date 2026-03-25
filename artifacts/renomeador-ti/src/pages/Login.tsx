import { useState, type FormEvent } from "react";
import { FileText, Lock, Eye, EyeOff, AlertCircle } from "lucide-react";

interface LoginProps {
  onLogin: (password: string) => Promise<{ ok: boolean; message?: string }>;
}

export function Login({ onLogin }: LoginProps) {
  const [password, setPassword] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErro("Digite a senha para continuar.");
      return;
    }
    setErro("");
    setCarregando(true);
    const resultado = await onLogin(password);
    setCarregando(false);
    if (!resultado.ok) {
      setErro(resultado.message ?? "Senha incorreta. Tente novamente.");
      setPassword("");
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 space-y-4">
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-primary/30 blur-xl scale-110" />
              <div className="relative rounded-2xl bg-gradient-primary p-4 shadow-glow">
                <FileText className="h-8 w-8 text-white" />
              </div>
            </div>
          </div>
          <div>
            <h1 className="text-gradient font-bold text-2xl tracking-tight">
              Renomeador TI
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Sistema de Nomenclatura de Documentos
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card shadow-glow-soft p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              Acesso restrito
            </h2>
            <p className="text-sm text-muted-foreground">
              Digite a senha para acessar o sistema.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-xs font-medium text-muted-foreground"
              >
                Senha
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={mostrarSenha ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (erro) setErro("");
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  autoFocus
                  className={`
                    w-full rounded-lg border px-3 py-2.5 pr-10 text-sm
                    bg-background text-foreground placeholder:text-muted-foreground
                    focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent
                    transition-all
                    ${erro ? "border-destructive focus:ring-destructive" : "border-border"}
                  `}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {mostrarSenha ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {erro && (
                <div className="flex items-center gap-1.5 mt-1.5">
                  <AlertCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                  <p className="text-xs text-destructive">{erro}</p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={carregando}
              className={`
                w-full flex items-center justify-center gap-2
                rounded-xl px-4 py-2.5 font-semibold text-sm text-white
                bg-gradient-primary transition-all duration-200
                ${carregando
                  ? "opacity-60 cursor-not-allowed"
                  : "hover:shadow-glow hover:scale-[1.01] active:scale-[0.99]"
                }
              `}
            >
              {carregando ? (
                <>
                  <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Verificando...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Entrar
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          TI — Uso interno restrito
        </p>
      </div>
    </div>
  );
}
