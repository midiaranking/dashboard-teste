import { Search, Bell, MessageSquare, LogOut, Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function Header() {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.success("Logout realizado");
    navigate("/login");
  };
  return (
    <header
      className={cn(
        "flex items-center justify-between px-4 py-4 bg-transparent mb-6 sticky top-0 z-40 transition-all duration-300 rounded-2xl",
        scrolled && "header-scrolled"
      )}
    >
      <div className="flex items-center gap-6">
        {isHome && (
          <>
            <div className="w-16 h-16 bg-card rounded-full flex items-center justify-center shadow-sm transition-transform duration-300 hover:scale-105">
              <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                <div className="grid grid-cols-3 gap-0.5 rotate-45">
                  {[...Array(9)].map((_, i) => (
                    <div key={i} className="w-1.5 h-1.5 bg-primary-foreground rounded-full" />
                  ))}
                </div>
              </div>
            </div>
            <div className="animate-fade-up">
              <h1 className="text-3xl font-bold text-foreground">Olá, Equipe Bee!</h1>
              <p className="text-muted-foreground text-sm">Acompanhe o desempenho e métricas da sua plataforma.</p>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-3 md:gap-6 min-w-0">
        <div className="relative w-40 sm:w-56 lg:w-80 min-w-0 group">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary"
            size={18}
          />
          <Input
            placeholder="Pesquisar..."
            className="pl-10 bg-card border-none shadow-sm rounded-2xl h-12 focus-visible:ring-primary transition-shadow focus-visible:shadow-md"
          />
        </div>

        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            title={theme === "dark" ? "Modo claro" : "Modo escuro"}
            className="bg-card rounded-2xl w-12 h-12 shadow-sm hover:bg-muted"
          >
            <span className="relative inline-flex w-5 h-5 items-center justify-center">
              <Sun
                size={20}
                className={cn(
                  "absolute transition-all duration-300",
                  theme === "dark" ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-50"
                )}
              />
              <Moon
                size={20}
                className={cn(
                  "absolute transition-all duration-300",
                  theme === "dark" ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"
                )}
              />
            </span>
          </Button>
          <Button variant="ghost" size="icon" className="bg-card rounded-2xl w-12 h-12 shadow-sm hover:bg-muted relative">
            <MessageSquare size={20} />
            <span className="absolute top-3 right-3 w-2 h-2 bg-destructive rounded-full border-2 border-card animate-pulse-soft" />
          </Button>
          <Button variant="ghost" size="icon" className="bg-card rounded-2xl w-12 h-12 shadow-sm hover:bg-muted">
            <Bell size={20} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            title="Sair"
            className="bg-card rounded-2xl w-12 h-12 shadow-sm hover:bg-muted hover:text-destructive"
          >
            <LogOut size={20} />
          </Button>
        </div>
      </div>
    </header>
  );
}
