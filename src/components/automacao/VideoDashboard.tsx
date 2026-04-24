import { useMemo } from "react";
import { Video, Send, Rss, AlertCircle, ListVideo, Building2, TrendingUp } from "lucide-react";
import { useScheduledVideos, type ScheduledVideo } from "@/hooks/useScheduledVideos";
import { useVideoFeeds, useVideoCollectionLogs } from "@/hooks/useVideoFeeds";
import { usePortalsV2 as usePortals } from "@/hooks/usePortals";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid,
} from "recharts";

const CHART_COLORS = [
  "hsl(var(--primary))",
  "#8b5cf6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#ec4899",
  "#84cc16",
];

const EVENT_META: Record<string, { icon: string; color: string }> = {
  started: { icon: "▶️", color: "text-muted-foreground" },
  success: { icon: "✅", color: "text-emerald-500" },
  duplicate: { icon: "♻️", color: "text-muted-foreground" },
  no_news: { icon: "💤", color: "text-muted-foreground" },
  filtered_out: { icon: "🚫", color: "text-amber-500" },
  error: { icon: "❌", color: "text-red-500" },
};

function timeAgo(d: string | null | undefined): string {
  if (!d) return "—";
  return formatDistanceToNow(new Date(d), { addSuffix: true, locale: ptBR });
}

function buildByDay(videos: ScheduledVideo[] | undefined, days = 30) {
  const map = new Map<string, { coletadas: number; publicadas: number }>();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { coletadas: 0, publicadas: 0 });
  }
  (videos || []).forEach((v) => {
    const created = (v.created_at || "").slice(0, 10);
    if (map.has(created)) map.get(created)!.coletadas += 1;
    if (v.status === "sent") {
      const sent = (v.sent_at || v.created_at || "").slice(0, 10);
      if (map.has(sent)) map.get(sent)!.publicadas += 1;
    }
  });
  return Array.from(map.entries()).map(([date, v]) => ({
    label: date.slice(8, 10) + "/" + date.slice(5, 7),
    ...v,
  }));
}

function buildTopSources(videos: ScheduledVideo[] | undefined, top = 8) {
  const counts = new Map<string, number>();
  (videos || []).forEach((v) => {
    const meta: any = v.metadata || {};
    const name = meta?.author?.nickName || meta?.author?.name || v.creator || "Desconhecido";
    counts.set(name, (counts.get(name) || 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([name, count]) => ({ name, count }));
}

function buildPlatformDistribution(videos: ScheduledVideo[] | undefined) {
  const counts = new Map<string, number>();
  (videos || []).forEach((v) => {
    const meta: any = v.metadata || {};
    const name = (meta?.platform || "outro").toString();
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
}

function buildTrendingHashtags(videos: ScheduledVideo[] | undefined) {
  const counts = new Map<string, number>();
  (videos || []).forEach((v) => {
    const meta: any = v.metadata || {};
    (meta?.hashtags || []).forEach((h: string) => {
      const tag = String(h).replace(/^#/, "").toLowerCase();
      if (tag) counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([name]) => name);
}

export default function VideoDashboard() {
  const { data: videos } = useScheduledVideos();
  const { data: feeds } = useVideoFeeds();
  const { data: portals } = usePortals();
  const { data: logs } = useVideoCollectionLogs(20);

  const total = videos?.length || 0;
  const sent = videos?.filter((v) => v.status === "sent").length || 0;
  const queued = videos?.filter((v) => ["queued", "downloading", "ready", "scheduled"].includes(v.status || "")).length || 0;
  const errors = videos?.filter((v) => v.status === "error").length || 0;
  const activeFeeds = feeds?.filter((f) => f.active).length || 0;
  const totalPortals = portals?.length || 0;

  const byDay = useMemo(() => buildByDay(videos, 30), [videos]);
  const topSources = useMemo(() => buildTopSources(videos), [videos]);
  const platforms = useMemo(() => buildPlatformDistribution(videos), [videos]);
  const trending = useMemo(() => buildTrendingHashtags(videos), [videos]);
  const recents = useMemo(() => (videos || []).slice(0, 6), [videos]);

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Kpi label="Total Vídeos" value={total} icon={Video} color="text-primary" bg="bg-primary/10" />
        <Kpi label="Publicados" value={sent} icon={Send} color="text-emerald-500" bg="bg-emerald-500/10" />
        <Kpi label="Na Fila" value={queued} icon={ListVideo} color="text-sky-500" bg="bg-sky-500/10" />
        <Kpi label="Erros" value={errors} icon={AlertCircle} color="text-red-500" bg="bg-red-500/10" />
        <Kpi label="Fontes Ativas" value={activeFeeds} icon={Rss} color="text-amber-500" bg="bg-amber-500/10" />
        <Kpi label="Portais" value={totalPortals} icon={Building2} color="text-purple-500" bg="bg-purple-500/10" />
      </div>

      {/* AreaChart + Top Fontes */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="bg-card border rounded-2xl p-5 lg:col-span-3">
          <h3 className="font-semibold mb-3">Vídeos por Dia (30d)</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={byDay}>
                <defs>
                  <linearGradient id="vColetadas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="vPublicadas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="coletadas" name="Coletados" stroke="hsl(var(--primary))" fill="url(#vColetadas)" strokeWidth={2} />
                <Area type="monotone" dataKey="publicadas" name="Publicados" stroke="#22c55e" fill="url(#vPublicadas)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card border rounded-2xl p-5 lg:col-span-2">
          <h3 className="font-semibold mb-3">Top Criadores</h3>
          <div className="h-72 w-full">
            {topSources.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem dados.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topSources} layout="vertical" margin={{ left: 10 }}>
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={11} width={110} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Plataformas + Trending Hashtags */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Por Plataforma</h3>
          <div className="h-72 w-full">
            {platforms.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem dados.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={platforms} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                    {platforms.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-card border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={16} className="text-primary" />
            <h3 className="font-semibold">Hashtags em Alta</h3>
          </div>
          {trending.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {trending.map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-1 rounded-full text-xs bg-muted hover:bg-primary/10 hover:text-primary transition cursor-pointer truncate max-w-[160px]"
                  title={`#${t}`}
                >
                  #{t}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma hashtag identificada ainda.</p>
          )}
        </div>
      </div>

      {/* Últimos vídeos */}
      <div className="bg-card border rounded-2xl p-5">
        <h3 className="font-semibold mb-3">Últimos Coletados</h3>
        {!recents.length ? (
          <p className="text-sm text-muted-foreground">Nenhum vídeo coletado ainda.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {recents.map((v) => {
              const meta: any = v.metadata || {};
              const thumb = meta?.thumbnail;
              const title = (v.title || v.caption || "Sem título").trim();
              return (
                <div key={v.id} className="rounded-xl overflow-hidden border bg-background">
                  <div className="aspect-[3/4] relative overflow-hidden bg-muted">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={title.slice(0, 60)}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Video size={24} />
                      </div>
                    )}
                    {meta?.platform && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] bg-black/60 text-white capitalize">
                        {meta.platform}
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium line-clamp-2 leading-snug">{title}</p>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
                      <span className="truncate max-w-[60%]">@{v.creator || "—"}</span>
                      <span>{timeAgo(v.created_at)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Atividade em tempo real */}
      <div className="bg-card border rounded-2xl p-5">
        <h3 className="font-semibold mb-3">Atividade em Tempo Real</h3>
        <div className="space-y-1.5 max-h-96 overflow-y-auto">
          {(!logs || logs.length === 0) && (
            <p className="text-sm text-muted-foreground">Sem atividade ainda.</p>
          )}
          {logs?.map((l) => {
            const meta = EVENT_META[l.event] || { icon: "ℹ️", color: "" };
            return (
              <div key={l.id} className="flex items-center gap-3 text-sm border-b last:border-0 pb-1.5">
                <span className={`text-base ${meta.color}`}>{meta.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="truncate">
                    <b>{l.feed_name || "—"}</b> — {l.message}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {timeAgo(l.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, icon: Icon, color, bg }: any) {
  return (
    <div className="bg-card border rounded-2xl p-5 flex items-center justify-between">
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold mt-1">{value}</p>
      </div>
      <div className={`w-11 h-11 rounded-xl ${bg} flex items-center justify-center ${color}`}>
        <Icon size={20} />
      </div>
    </div>
  );
}
