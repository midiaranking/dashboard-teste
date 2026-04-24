import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, Pencil, Trash2, Play, Loader2, Video } from "lucide-react";
import { useVideoFeeds, useDeleteVideoFeed, useToggleVideoFeed, useRunVideoFeedNow, VideoFeed } from "@/hooks/useVideoFeeds";
import { usePortalsV2 as usePortals } from "@/hooks/usePortals";
import VideoFeedFormModal from "./VideoFeedFormModal";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const PLATFORM_LABEL: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram" };
const TYPE_LABEL: Record<string, string> = { profile: "Perfil", hashtag: "Hashtag", trending: "Trending" };

export default function VideoFeedsList() {
  const { data: feeds, isLoading } = useVideoFeeds();
  const { data: portals } = usePortals();
  const remove = useDeleteVideoFeed();
  const toggle = useToggleVideoFeed();
  const runNow = useRunVideoFeedNow();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VideoFeed | null>(null);

  const portalNames = (ids: string[]) => {
    if (!ids?.length) return "—";
    const names = ids.map((id) => portals?.find((p) => p.id === id)?.name).filter(Boolean);
    if (!names.length) return `${ids.length} portais`;
    if (names.length <= 2) return names.join(", ");
    return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setEditing(null); setOpen(true); }} className="rounded-xl gap-2">
          <Plus size={16} /> Nova fonte
        </Button>
      </div>

      {isLoading ? (
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="py-10 text-center text-muted-foreground">Carregando…</CardContent>
        </Card>
      ) : !feeds?.length ? (
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="flex flex-col items-center py-16">
            <Video size={48} className="text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhuma fonte cadastrada</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {feeds.map((f) => (
            <Card key={f.id} className="border-none shadow-sm bg-card rounded-2xl">
              <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold truncate">{f.name}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-accent uppercase">{PLATFORM_LABEL[f.platform]}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-muted">{TYPE_LABEL[f.source_type]}</span>
                    {f.auto_publish && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">AUTO</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {f.source_value || "—"} · {portalNames(f.portal_ids)} · {(f.targets || []).join(", ") || "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {f.last_run_at
                      ? `Última: ${formatDistanceToNow(new Date(f.last_run_at), { addSuffix: true, locale: ptBR })}`
                      : "Nunca executado"}
                    {f.next_run_at && ` · Próxima: ${new Date(f.next_run_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Switch checked={f.active} onCheckedChange={(v) => toggle.mutate({ id: f.id, active: v })} />
                  <Button size="icon" variant="ghost" onClick={() => runNow.mutate(f.id)} disabled={runNow.isPending} title="Coletar agora">
                    {runNow.isPending ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => { setEditing(f); setOpen(true); }} title="Editar">
                    <Pencil size={16} />
                  </Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove.mutate(f.id)} title="Excluir">
                    <Trash2 size={16} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <VideoFeedFormModal open={open} onOpenChange={setOpen} feed={editing} />
    </div>
  );
}
