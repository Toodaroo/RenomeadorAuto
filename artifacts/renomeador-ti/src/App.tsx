import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/Header";
import { Home } from "@/pages/Home";
import { Login } from "@/pages/Login";
import { Toaster } from "@/components/ui/toaster";
import { FileText } from "lucide-react";

function App() {
  const { theme, toggleTheme } = useTheme();
  const { state, login, logout } = useAuth();

  if (state === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-primary/30 blur-xl scale-110" />
            <div className="relative rounded-2xl bg-gradient-primary p-4">
              <FileText className="h-7 w-7 text-white" />
            </div>
          </div>
          <div className="h-5 w-5 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        </div>
      </div>
    );
  }

  if (state === "unauthenticated") {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Login onLogin={login} />
        <Toaster />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header theme={theme} onToggleTheme={toggleTheme} onLogout={logout} />
      <Home />
      <Toaster />
    </div>
  );
}

export default App;
