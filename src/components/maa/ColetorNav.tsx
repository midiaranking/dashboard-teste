import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, Rss, Activity, Send, Settings } from "lucide-react";

const items = [
  { to: "/coletor", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/coletor/feeds", label: "Gerenciar Feeds", icon: Rss },
  { to: "/coletor/noticias", label: "Notícias coletadas", icon: Activity },
  { to: "/coletor/publicadas", label: "Publicadas", icon: Send },
  { to: "/coletor/configuracoes", label: "Configurações", icon: Settings },
];

export default function ColetorNav() {
  const { pathname } = useLocation();
  return (
    <nav className="flex flex-wrap gap-2 mt-6">
      {items.map(({ to, label, icon: Icon, exact }) => {
        const active = exact ? pathname === to : pathname === to || pathname.startsWith(to + "/");
        return (
          <Link key={to} to={to}>
            <Button size="sm" variant={active ? "default" : "outline"}>
              <Icon size={14} className="mr-1" /> {label}
            </Button>
          </Link>
        );
      })}
    </nav>
  );
}
