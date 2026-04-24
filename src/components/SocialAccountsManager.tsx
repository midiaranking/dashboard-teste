import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useSocialAccounts, useSocialAccountsCrud } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, RefreshCw, CheckCircle2, AlertCircle, Facebook, Instagram, Linkedin, Twitter, Music2 } from "lucide-react";

const NETWORKS = [
  { id: "facebook", label: "Facebook (Páginas)", icon: Facebook, color: "text-blue-600" },
  { id: "instagram", label: "Instagram (Business)", icon: Instagram, color: "text-pink-500" },
  { id: "linkedin", label: "LinkedIn (em breve)", icon: Linkedin, color: "text-blue-700", disabled: true },
  { id: "x", label: "X / Twitter (em breve)", icon: Twitter, color: "text-foreground", disabled: true },
  { id: "tiktok", label: "TikTok (em breve)", icon: Music2, color: "text-foreground", disabled: true },
];

const NETWORK_META: Record<string, { icon: any; color: string; label: string }> = {
  facebook: { icon: Facebook, color: "text-blue-600", label: "Facebook" },
  instagram: { icon: Instagram, color: "text-pink-500", label: "Instagram" },
  linkedin: { icon: Linkedin, color: "text-blue-700", label: "LinkedIn" },
  x: { icon: Twitter, color: "text-foreground", label: "X" },
  tiktok: { icon: Music2, color: "text-foreground", label: "TikTok" },
};

export default function SocialAccountsManager({ portalId }: { portalId: string }) {
  const { data: accounts, isLoading, refetch } = useSocialAccounts(portalId);
  const { remove } = useSocialAccountsCrud();
  const [searchParams, setSearchParams] = useSearchParams();

  // Detect OAuth result from URL params (after redirect back from FB/IG)
  useEffect(() => {
    const oauth = searchParams.get("oauth");
    const message = searchParams.get("oauth_message");
    if (oauth === "ok") {
      toast.success(message || "Conta conectada");
      refetch();
      searchParams.delete("oauth");
      searchParams.delete("oauth_message");
      setSearchParams(searchParams, { replace: true });
    } else if (oauth === "error") {
      toast.error("Falha ao conectar", { description: message || "" });
      searchParams.delete("oauth");
      searchParams.delete("oauth_message");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, refetch]);

  const startOAuth = async (network: string) => {
    try {
      const { data, error } = await supabase.functions.invoke("social-oauth-init", {
        body: {
          portal_id: portalId,
          network,
          redirect_to: window.location.href.split("?")[0],
        },
      });
      if (error) throw error;
      if (!data?.auth_url) throw new Error("URL de autorização não retornada");
      window.location.href = data.auth_url;
    } catch (e: any) {
      toast.error("Erro ao iniciar OAuth", { description: e.message });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-bold">Contas conectadas</h4>
          <p className="text-xs text-muted-foreground">Gerencie as redes sociais deste portal</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="rounded-xl gap-2 bg-primary text-primary-foreground">
              <Plus size={14} /> Conectar conta
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="rounded-xl">
            {NETWORKS.map((n) => (
              <DropdownMenuItem
                key={n.id}
                disabled={n.disabled}
                onClick={() => !n.disabled && startOAuth(n.id)}
                className="gap-2"
              >
                <n.icon size={16} className={n.color} />
                {n.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isLoading ? (
        <div className="space-y-2">{[1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : !accounts?.length ? (
        <div className="bg-muted/30 rounded-xl p-6 text-center text-sm text-muted-foreground">
          Nenhuma conta conectada. Use "Conectar conta" acima.
        </div>
      ) : (
        <div className="space-y-2">
          {accounts.map((acc: any) => {
            const meta = NETWORK_META[acc.social_network] || NETWORK_META.facebook;
            const Icon = meta.icon;
            const expired = acc.status === 2 || acc.status === 0;
            return (
              <div key={acc.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/30">
                <div className="relative shrink-0">
                  {acc.avatar ? (
                    <img src={acc.avatar} alt="" className="w-10 h-10 rounded-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center"><Icon size={18} /></div>
                  )}
                  <Icon size={14} className={`absolute -bottom-1 -right-1 ${meta.color} bg-card rounded-full p-0.5`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{acc.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {meta.label} {acc.username ? `· @${acc.username}` : ""} · {acc.description || acc.category}
                  </p>
                </div>
                {expired ? (
                  <span className="text-xs flex items-center gap-1 text-orange-500"><AlertCircle size={12} /> Expirado</span>
                ) : (
                  <span className="text-xs flex items-center gap-1 text-green-600"><CheckCircle2 size={12} /> Ativo</span>
                )}
                {expired && (
                  <Button size="sm" variant="ghost" onClick={() => startOAuth(acc.social_network)} className="rounded-xl">
                    <RefreshCw size={14} />
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (confirm(`Remover ${acc.name}?`)) remove.mutate(acc.id);
                  }}
                  className="rounded-xl text-destructive"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-accent/30 rounded-xl p-3 text-xs text-muted-foreground">
        <strong>Dica:</strong> Conectar Facebook traz automaticamente todas as Páginas do usuário.
        Conectar Instagram requer Páginas com conta Business vinculada.
      </div>
    </div>
  );
}
