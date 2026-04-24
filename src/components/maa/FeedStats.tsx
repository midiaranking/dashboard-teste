import { Button } from "@/components/ui/button";
import { Play, Loader2 } from "lucide-react";
import { useFeeds } from "@/hooks/useFeeds";
import { useArticles } from "@/hooks/useArticles";
import { useLogs } from "@/hooks/useLogs";
import { useSettings } from "@/hooks/useSettings";
import { useCollector } from "@/hooks/useCollector";
import { useState } from "react";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import type { Feed } from "@/types/maa";

const COLORS = ["hsl(var(--primary))", "#8b5cf6", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#84cc16"];

export default function FeedStats({ feed }: { feed?: Feed | null }) {
  const { data: feeds } = useFeeds();
  const { data: settings } = useSettings();
  const { collectFeed } = useCollector();
  const [running, setRunning] = useState(false);

  const { data: articlesAll } = useArticles({ days: 7, limit: 500 });
  const { data: feedArticles } = useArticles(feed ? { feedId: feed.id, limit: 5 } : undefined);
  const { data: logs } = useLogs(feed?.id, 10);

  const runNow = async () => {
    if (!feed || !settings) return;
    setRunning(true);
    try {
      const r = await collectFeed(feed, settings, { ignoreWindow: true });
      toast.success(`Coleta finalizada: ${r.collected} novas, ${r.skipped} duplicadas`);
    } finally {
      setRunning(false);
    }
  };

  // Sem feed selecionado → visão geral
  if (!feed) {
    const totalFeeds = feeds?.length || 0;
    const activeFeeds = feeds?.filter((f) => f.active).length || 0;
    const today = (articlesAll || []).filter(
      (a) => new Date(a.collected_at).toDateString() === new Date().toDateString(),
    ).length;
    const last = (articlesAll || [])[0];

    // Atividade últimos 7 dias
    const map = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      map.set(d.toISOString().slice(0, 10), 0);
    }
    (articlesAll || []).forEach((a) => {
      const k = a.collected_at.slice(0, 10);
      if (map.has(k)) map.set(k, (map.get(k) || 0) + 1);
    });
    const chartData = Array.from(map.entries()).map(([d, c]) => ({ day: `${d.slice(8, 10)}/${d.slice(5, 7)}`, count: c }));

    // Por fonte
    const sourceMap = new Map<string, number>();
    (articlesAll || []).forEach((a) => sourceMap.set(a.feed_name || "—", (sourceMap.get(a.feed_name || "—") || 0) + 1));
    const pieData = Array.from(sourceMap.entries()).map(([name, value]) => ({ name, value }));

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Total Feeds" value={totalFeeds} />
          <Stat label="Feeds Ativos" value={activeFeeds} />
          <Stat label="Artigos Hoje" value={today} />
          <Stat label="Última Coleta" value={last ? new Date(last.collected_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—"} />
        </div>

        <div className="bg-card border rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Coletas — últimos 7 dias</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                <Area type="monotone" dataKey="count" stroke="hsl(var(--primary))" fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card border rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Coletas por fonte</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  // Feed selecionado
  return (
    <div className="space-y-4">
      <div className="bg-card border rounded-2xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold truncate">{feed.name}</h2>
            <a href={feed.url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline truncate block">
              {feed.url}
            </a>
            <span className={`text-xs mt-2 inline-block px-2 py-0.5 rounded-full ${feed.active ? "bg-green-500/15 text-green-600" : "bg-muted"}`}>
              {feed.active ? "🟢 Ativo" : "⚫ Pausado"}
            </span>
          </div>
          <Button onClick={runNow} disabled={running}>
            {running ? <Loader2 className="animate-spin mr-2" size={14} /> : <Play size={14} className="mr-2" />}
            Coletar Agora
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4">
          <Stat label="Total" value={(feedArticles?.length ?? 0) > 0 ? "—" : 0} />
          <Stat label="Intervalo" value={`${feed.interval_minutes}min`} />
          <Stat label="Próx. coleta" value={feed.next_run_at ? new Date(feed.next_run_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—"} />
        </div>
      </div>

      <div className="bg-card border rounded-2xl p-5">
        <h3 className="font-semibold mb-3">Últimos artigos</h3>
        <div className="space-y-2">
          {feedArticles?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum artigo ainda.</p>}
          {feedArticles?.map((a) => (
            <div key={a.id} className="text-sm border-b last:border-0 pb-2">
              <p className="font-medium line-clamp-1">{a.title}</p>
              <p className="text-xs text-muted-foreground">{new Date(a.collected_at).toLocaleString("pt-BR")}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-card border rounded-2xl p-5">
        <h3 className="font-semibold mb-3">Logs recentes</h3>
        <div className="space-y-1.5 max-h-64 overflow-y-auto">
          {logs?.length === 0 && <p className="text-sm text-muted-foreground">Sem logs.</p>}
          {logs?.map((l) => (
            <div key={l.id} className="text-xs flex gap-2 items-start">
              <span>{l.event === "success" ? "✅" : l.event === "error" ? "❌" : l.event === "duplicate" ? "♻️" : "ℹ️"}</span>
              <div className="flex-1 min-w-0">
                <p className="truncate">{l.message}</p>
                <p className="text-muted-foreground">{new Date(l.created_at).toLocaleTimeString("pt-BR")}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="bg-card border rounded-xl p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-bold mt-1">{value}</p>
    </div>
  );
}
