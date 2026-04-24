import { useNavigate } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import { menuItems } from "@/components/sidebar/menuItems";
import { isGroup } from "@/components/sidebar/types";
import { ArrowRight } from "lucide-react";

interface GroupHubPageProps {
  groupId: string;
}

export default function GroupHubPage({ groupId }: GroupHubPageProps) {
  const navigate = useNavigate();
  const group = menuItems.find((m) => isGroup(m) && m.id === groupId);

  if (!group || !isGroup(group)) {
    return (
      <div className="min-h-screen bg-background flex p-10">
        <Sidebar />
        <main className="flex-1 ml-32">
          <Header />
          <p className="mt-8 text-muted-foreground">Grupo não encontrado.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-secondary text-secondary-foreground flex items-center justify-center shadow-lg">
              <group.icon size={26} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">{group.label}</h1>
              <p className="text-muted-foreground text-sm">Selecione uma opção abaixo para começar.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {group.children.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => navigate(child.id)}
                className="group text-left bg-card hover:bg-muted/50 border border-border/50 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary-foreground flex items-center justify-center group-hover:bg-secondary group-hover:text-secondary-foreground transition-colors">
                    <child.icon size={22} />
                  </div>
                  <ArrowRight className="text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{child.label}</h3>
                  {child.description && (
                    <p className="text-sm text-muted-foreground mt-1">{child.description}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
