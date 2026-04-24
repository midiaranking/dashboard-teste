import { Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { menuItems } from "./sidebar/menuItems";
import { isGroup } from "./sidebar/types";
import { SidebarItem } from "./sidebar/SidebarItem";
import { SidebarGroup } from "./sidebar/SidebarGroup";

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useAuth();

  return (
    <aside
      className="w-20 h-[calc(100vh-80px)] bg-card rounded-[3rem] flex flex-col items-center py-8 gap-6 fixed left-10 top-10 z-50 shadow-sm overflow-y-auto sidebar-scroll"
    >
      <div className="w-12 h-12 bg-secondary rounded-2xl flex items-center justify-center shadow-lg shrink-0">
        <div className="grid grid-cols-2 gap-1">
          <div className="w-2 h-2 bg-secondary-foreground rounded-full" />
          <div className="w-2 h-2 bg-secondary-foreground rounded-full" />
          <div className="w-2 h-2 bg-secondary-foreground rounded-full" />
          <div className="w-2 h-2 bg-secondary-foreground rounded-full" />
        </div>
      </div>

      <nav className="flex flex-col gap-3 flex-1">
        {menuItems.map((entry) =>
          isGroup(entry) ? (
            <SidebarGroup key={entry.id} group={entry} />
          ) : (
            <SidebarItem key={entry.id} item={entry} />
          )
        )}
      </nav>

      <div className="flex flex-col gap-4 mt-auto shrink-0">
        <button
          type="button"
          onClick={() => navigate("/configuracoes")}
          className={cn(
            "p-3 rounded-2xl transition-all",
            location.pathname === "/configuracoes"
              ? "bg-secondary text-secondary-foreground shadow-xl"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Settings size={22} />
        </button>
        <button
          type="button"
          onClick={() => navigate("/perfil")}
          title="Perfil"
          className={cn(
            "w-11 h-11 rounded-full overflow-hidden border-2 transition-all",
            location.pathname === "/perfil"
              ? "border-secondary shadow-lg"
              : "border-transparent hover:border-muted-foreground/30"
          )}
        >
          <img
            src={profile?.avatar_url || "https://picsum.photos/seed/bee-user/100/100"}
            alt="Perfil"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </button>
      </div>
    </aside>
  );
}
