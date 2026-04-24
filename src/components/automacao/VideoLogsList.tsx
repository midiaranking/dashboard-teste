import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useVideoCollectionLogs } from "@/hooks/useVideoFeeds";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

const EVENT_KEYS = ["all", "success", "error", "duplicate", "no_news"] as const;
type EventKey = typeof EVENT_KEYS[number];

const eventBadgeColor = (e: string) => {
  if (e === "success") return "text-green-600 border-green-500/30";
  if (e === "error") return "text-destructive border-destructive/30";
  if (e === "duplicate") return "text-amber-600 border-amber-500/30";
  if (e === "no_news") return "text-blue-600 border-blue-500/30";
  if (e === "started") return "text-muted-foreground";
  return "text-muted-foreground";
};

export default function VideoLogsList() {
  const qc = useQueryClient();
  const { data: logs, isLoading } = useVideoCollectionLogs(500);
  const [eventFilter, setEventFilter] = useState<EventKey>("all");

  const filtered = useMemo(
    () => (logs || []).filter((l: any) => (eventFilter === "all" ? true : l.event === eventFilter)),
    [logs, eventFilter]
  );

  const counts = useMemo(() => {
    const c: Record<EventKey, number> = { all: 0, success: 0, error: 0, duplicate: 0, no_news: 0 };
    c.all = logs?.length || 0;
    (logs || []).forEach((l: any) => {
      if ((EVENT_KEYS as readonly string[]).includes(l.event)) c[l.event as EventKey]++;
    });
    return c;
  }, [logs]);

  const exportCsv = () => {
    if (!filtered.length) {
      toast.error("Nada para exportar");
      return;
    }
    const escape = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["created_at", "event", "feed_name", "video_feed_id", "scheduled_video_id", "message"].join(","),
      ...filtered.map((l: any) =>
        [l.created_at, l.event, l.feed_name || "", l.video_feed_id || "", l.scheduled_video_id || "", l.message || ""]
          .map(escape).join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `video-coleta-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filtered.length} logs exportados`);
  };

  return (
    <Card className="border-none shadow-sm bg-card rounded-2xl">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-lg">Logs de coleta</CardTitle>
          <CardDescription>Últimas 500 entradas — filtre por tipo</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv} className="rounded-xl">
            <Download className="w-4 h-4 mr-2" /> CSV
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => qc.invalidateQueries({ queryKey: ["video_collection_logs"] })}
            className="rounded-xl"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2 mb-4">
          {EVENT_KEYS.map((k) => (
            <Button
              key={k}
              size="sm"
              variant={eventFilter === k ? "default" : "outline"}
              onClick={() => setEventFilter(k)}
              className="h-8 rounded-xl"
            >
              {k === "all" ? "Todos" : k}
              <Badge variant="secondary" className="ml-2">{counts[k]}</Badge>
            </Button>
          ))}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground py-10 text-center">Carregando...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground py-10 text-center">Nenhum log com este filtro</p>
        ) : (
          <ScrollArea className="h-[500px] pr-3">
            <div className="space-y-1.5">
              {filtered.map((l: any) => (
                <div key={l.id} className="flex items-start gap-3 rounded-lg border p-2.5 text-sm">
                  <Badge variant="outline" className={`${eventBadgeColor(l.event)} shrink-0 text-xs uppercase`}>
                    {l.event}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-xs truncate">{l.feed_name || "—"}</div>
                    <div className="text-xs text-muted-foreground truncate">{l.message || "(sem mensagem)"}</div>
                  </div>
                  <div className="text-[10px] text-muted-foreground shrink-0 whitespace-nowrap">
                    {formatDistanceToNow(new Date(l.created_at), { addSuffix: true, locale: ptBR })}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
