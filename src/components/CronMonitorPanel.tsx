import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Activity, Clock, FileText, AlertTriangle, CheckCircle, XCircle, Play, RefreshCw, Loader2 } from "lucide-react";

export default function CronMonitorPanel() {
  const [running, setRunning] = useState(false);

  const { data: logs, isLoading: logsLoading, refetch: refetchLogs } = useQuery({
    queryKey: ["cron_logs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cron_logs").select("*").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  const { data: feeds, isLoading: feedsLoading, refetch: refetchFeeds } = useQuery({
    queryKey: ["feeds_rss_status"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feeds_rss")
        .select("id, name, is_active, last_fetched_at, articles_generated, category, source_brand, url, mode, interval, portal_id, portals(name)")
        .order("last_fetched_at", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  const activeFeeds = feeds?.filter((f) => f.is_active) || [];
  const totalArticles = logs?.reduce((s, l) => s + (l.articles_generated || 0), 0) || 0;
  const totalErrors = logs?.reduce((s, l) => s + (l.errors || 0), 0) || 0;
  const lastRun = logs?.[0];

  const hourlyData = (() => {
    if (!logs) return [];
    const now = Date.now();
    const hours: Record<string, number> = {};
    for (let i = 23; i >= 0; i--) {
      const h = new Date(now - i * 3600000);
      const key = `${h.getHours().toString().padStart(2, "0")}:00`;
      hours[key] = 0;
    }
    logs.forEach((l) => {
      const d = new Date(l.created_at);
      if (now - d.getTime() < 86400000) {
        const key = `${d.getHours().toString().padStart(2, "0")}:00`;
        if (key in hours) hours[key] += l.articles_generated || 0;
      }
    });
    return Object.entries(hours).map(([hour, count]) => ({ hour, count }));
  })();

  const maxCount = Math.max(...hourlyData.map((h) => h.count), 1);

  const runCronNow = async () => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("cron-collector");
      if (error) throw error;
      toast.success(`Cron executado! ${data?.feeds_processed || 0} feeds processados`);
      refetchLogs();
    } catch (e: any) {
      toast.error("Erro ao executar cron", { description: e.message });
    } finally {
      setRunning(false);
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return "Nunca";
    return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  };

  const formatDuration = (ms: number | null) => {
    if (!ms) return "-";
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">Monitor do Cron</h3>
          <p className="text-muted-foreground text-xs">Coleta, reescrita e publicação automática</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="rounded-xl" onClick={() => { refetchLogs(); refetchFeeds(); }}>
            <RefreshCw size={14} className="mr-2" /> Atualizar
          </Button>
          <Button size="sm" className="rounded-xl bg-secondary text-secondary-foreground" onClick={runCronNow} disabled={running}>
            {running ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Play size={14} className="mr-2" />}
            Executar agora
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center"><Activity size={18} className="text-primary" /></div>
            <div><p className="text-xl font-bold">{activeFeeds.length}</p><p className="text-xs text-muted-foreground">Feeds ativos</p></div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center"><FileText size={18} className="text-primary" /></div>
            <div><p className="text-xl font-bold">{totalArticles}</p><p className="text-xs text-muted-foreground">Artigos gerados</p></div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center"><AlertTriangle size={18} className="text-destructive" /></div>
            <div><p className="text-xl font-bold">{totalErrors}</p><p className="text-xs text-muted-foreground">Erros</p></div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center"><Clock size={18} className="text-primary" /></div>
            <div><p className="text-xs font-bold">{lastRun ? formatDate(lastRun.created_at) : "Nunca"}</p><p className="text-xs text-muted-foreground">Última execução</p></div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardHeader><CardTitle className="text-base">Artigos por hora (últimas 24h)</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-end gap-1 h-40">
            {hourlyData.map((h) => (
              <div key={h.hour} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] text-muted-foreground">{h.count > 0 ? h.count : ""}</span>
                <div className="w-full bg-secondary rounded-t-md transition-all" style={{ height: `${Math.max((h.count / maxCount) * 120, h.count > 0 ? 8 : 2)}px` }} />
                <span className="text-[9px] text-muted-foreground rotate-[-45deg] origin-top-left mt-1 whitespace-nowrap">{h.hour}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardHeader><CardTitle className="text-base">Status dos Feeds</CardTitle></CardHeader>
        <CardContent>
          {feedsLoading ? (
            <div className="flex justify-center p-8"><Loader2 className="animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 text-left text-muted-foreground">
                    <th className="pb-3 font-medium">Feed</th>
                    <th className="pb-3 font-medium">Portal</th>
                    <th className="pb-3 font-medium">Modo</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Última coleta</th>
                    <th className="pb-3 font-medium text-right">Artigos</th>
                  </tr>
                </thead>
                <tbody>
                  {(feeds || []).slice(0, 30).map((f: any) => (
                    <tr key={f.id} className="border-b border-border/20">
                      <td className="py-3"><div><p className="font-medium text-sm">{f.name}</p><p className="text-xs text-muted-foreground">{f.source_brand || f.category}</p></div></td>
                      <td className="py-3 text-xs text-muted-foreground">{f.portals?.name || "—"}</td>
                      <td className="py-3"><Badge variant={f.mode === "auto" ? "default" : "outline"} className="rounded-lg text-[10px]">{f.mode === "auto" ? `Auto · ${f.interval}` : "Manual"}</Badge></td>
                      <td className="py-3">{f.is_active ? <Badge className="bg-emerald-500/20 text-emerald-600 border-none rounded-lg text-xs">Ativo</Badge> : <Badge variant="outline" className="rounded-lg text-xs text-muted-foreground">Inativo</Badge>}</td>
                      <td className="py-3 text-muted-foreground text-xs">{formatDate(f.last_fetched_at)}</td>
                      <td className="py-3 text-right font-mono">{f.articles_generated || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardHeader><CardTitle className="text-base">Logs de Execução</CardTitle></CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex justify-center p-8"><Loader2 className="animate-spin text-muted-foreground" /></div>
          ) : !logs?.length ? (
            <p className="text-center text-muted-foreground py-8">Nenhuma execução registrada ainda</p>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="flex items-center gap-4 p-4 bg-muted/30 rounded-xl">
                  {log.status === "success" ? <CheckCircle size={20} className="text-emerald-400 shrink-0" /> : <XCircle size={20} className="text-destructive shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{formatDate(log.created_at)}</span>
                      <Badge variant="outline" className="rounded-lg text-xs">{log.feeds_processed} feeds</Badge>
                      <Badge className="bg-secondary/50 text-secondary-foreground border-none rounded-lg text-xs">{log.articles_generated} artigos</Badge>
                      {log.articles_published > 0 && <Badge className="bg-emerald-500/20 text-emerald-400 border-none rounded-lg text-xs">{log.articles_published} publicados</Badge>}
                      {log.errors > 0 && <Badge className="bg-destructive/20 text-destructive border-none rounded-lg text-xs">{log.errors} erros</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Duração: {formatDuration(log.duration_ms)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
