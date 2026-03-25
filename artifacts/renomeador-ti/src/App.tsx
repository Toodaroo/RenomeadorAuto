import { useTheme } from "@/hooks/useTheme";
import { Header } from "@/components/Header";
import { Home } from "@/pages/Home";
import { Toaster } from "@/components/ui/toaster";

function App() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <Home />
      <Toaster />
    </div>
  );
}

export default App;
