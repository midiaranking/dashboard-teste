import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ColetorNav from "@/components/maa/ColetorNav";
import { Link } from "react-router-dom";
import {
  useDashboardStats,
  useArticlesByDay,
  useTopSources,
  useTopicsDistribution,
  usePipelineStatus,
  useRecentArticles,
  useTrendsBR,
} from "@/hooks/useDashboardStats";
import { useLogs } from "@/hooks/useLogs";
import {
  Newspaper,
  Rss,
  Building2,
  Sparkles,
  Send,
  TrendingUp,
} from "lucide-react";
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

const PIPELINE_COLORS: Record<string, string> = {
  Coletadas: "#64748b",
  Reescrevendo: "#3b82f6",
  Reescritas: "#8b5cf6",
  Publicadas: "#22c55e",
  Erro: "#ef4444",
};

const CATEGORY_GRADIENTS: Record<string, string> = {
  Tecnologia: "linear-gradient(135deg,#6366f1,#8b5cf6)",
  Esportes: "linear-gradient(135deg,#22c55e,#16a34a)",
  Política: "linear-gradient(135deg,#ef4444,#dc2626)",
  Economia: "linear-gradient(135deg,#f59e0b,#d97706)",
  Entretenimento: "linear-gradient(135deg,#ec4899,#db2777)",
};

function gradientFor(cat: string): string {
  return CATEGORY_GRADIENTS[cat] || "linear-gradient(135deg,#475569,#334155)";
}

function timeAgo(d: string | null | undefined): string {
  if (!d) return "—";
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h}h`;
  const dd = Math.floor(h / 24);
  return `há ${dd}d`;
}

const EVENT_META: Record<string, { icon: string; color: string }> = {
  rss_collected: { icon: "📡", color: "text-emerald-500" },
  scrape_collected: { icon: "🕷️", color: "text-emerald-500" },
  ai_rewrite: { icon: "🤖", color: "text-blue-500" },
  ai_image: { icon: "🖼️", color: "text-purple-500" },
  published: { icon: "📢", color: "text-emerald-600" },
  duplicate: { icon: "♻️", color: "text-muted-foreground" },
  error: { icon: "❌", color: "text-red-500" },
  no_image_fallback: { icon: "⚠️", color: "text-amber-500" },
  no_news: { icon: "💤", color: "text-muted-foreground" },
};

export default function MaaDashboard() {
  const { data: stats } = useDashboardStats();
  const { data: byDay } = useArticlesByDay(30);
  const { data: top } = useTopSources(8);
  const { data: topics } = useTopicsDistribution();
  const { data: pipeline } = usePipelineStatus();
  const { data: recents } = useRecentArticles(6);
  const { data: trends } = useTrendsBR();
  const { data: logs } = useLogs(undefined, 20);

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-6">
          <h1 className="text-3xl font-black">Coletor RSS</h1>
          <p className="text-muted-foreground">Visão geral da coleta, reescrita e publicação de notícias</p>
        </div>

        <ColetorNav />

        {/* KPI cards — 5 colunas */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <Kpi label="Total Coletadas" value={stats?.total ?? 0} icon={Newspaper} color="text-primary" bg="bg-primary/10" />
          <Kpi label="Reescritas por IA" value={stats?.rewritten ?? 0} icon={Sparkles} color="text-purple-500" bg="bg-purple-500/10" />
          <Kpi label="Publicadas" value={stats?.published ?? 0} icon={Send} color="text-emerald-500" bg="bg-emerald-500/10" />
          <Kpi label="Fontes Ativas" value={stats?.activeFeeds ?? 0} icon={Rss} color="text-sky-500" bg="bg-sky-500/10" />
          <Kpi label="Portais" value={stats?.activePortals ?? 0} icon={Building2} color="text-amber-500" bg="bg-amber-500/10" />
        </div>

        {/* Linha 2: AreaChart + Top Fontes */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="bg-card border rounded-2xl p-5 lg:col-span-3">
            <h3 className="font-semibold mb-3">Coletas por Dia (30d)</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={byDay || []}>
                  <defs>
                    <linearGradient id="gColetadas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gReescritas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="coletadas" name="Coletadas" stroke="hsl(var(--primary))" fill="url(#gColetadas)" strokeWidth={2} />
                  <Area type="monotone" dataKey="reescritas" name="Reescritas" stroke="#8b5cf6" fill="url(#gReescritas)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card border rounded-2xl p-5 lg:col-span-2">
            <h3 className="font-semibold mb-3">Top Fontes</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top || []} layout="vertical" margin={{ left: 10 }}>
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={11} width={110} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Linha 3: PieChart Categoria + BarChart Pipeline */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card border rounded-2xl p-5">
            <h3 className="font-semibold mb-3">Por Categoria</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={topics || []} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                    {(topics || []).map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card border rounded-2xl p-5">
            <h3 className="font-semibold mb-3">Pipeline de Status</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipeline || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {(pipeline || []).map((d, i) => (
                      <Cell key={i} fill={PIPELINE_COLORS[d.name] || "#64748b"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Linha 4: Trending Topics + Últimas Notícias */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-card border rounded-2xl p-5 lg:col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={16} className="text-primary" />
              <h3 className="font-semibold">Trending Brasil</h3>
            </div>
            {trends && trends.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {trends.slice(0, 18).map((t, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full text-xs bg-muted hover:bg-primary/10 hover:text-primary transition cursor-pointer truncate max-w-[160px]"
                    title={t}
                  >
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Não foi possível carregar trends no momento.
              </p>
            )}
          </div>

          <div className="bg-card border rounded-2xl p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Últimas Coletadas</h3>
              <Link to="/coletor/noticias" className="text-xs text-primary hover:underline">
                Ver todas →
              </Link>
            </div>
            {!recents || recents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma notícia coletada ainda.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {recents.map((a: any) => {
                  const img = a.final_image_url || a.original_image_url;
                  const cat = a.original_category || "Geral";
                  return (
                    <Link
                      key={a.id}
                      to="/coletor/noticias"
                      className="group rounded-xl overflow-hidden border bg-background hover:border-primary transition"
                    >
                      <div className="aspect-video relative overflow-hidden">
                        {img ? (
                          <img
                            src={img}
                            alt={a.original_title || a.ai_title}
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                            loading="lazy"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-white font-bold text-2xl"
                            style={{ background: gradientFor(cat) }}
                          >
                            {(a.feed_name || cat).slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] bg-black/60 text-white">
                          {cat}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-medium line-clamp-2 leading-snug">
                          {a.ai_title || a.original_title || "Sem título"}
                        </p>
                        <div className="flex items-center justify-between mt-1.5 text-[10px] text-muted-foreground">
                          <span className="truncate max-w-[60%]">{a.feed_name || a.source_domain}</span>
                          <span>{timeAgo(a.collected_at)}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Linha 5: Atividade ao vivo */}
        <div className="mt-5 bg-card border rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Atividade em Tempo Real</h3>
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {(!logs || logs.length === 0) && (
              <p className="text-sm text-muted-foreground">Sem atividade ainda.</p>
            )}
            {logs?.map((l: any) => {
              const meta = EVENT_META[l.event] || { icon: "ℹ️", color: "" };
              return (
                <div
                  key={l.id}
                  className="flex items-center gap-3 text-sm border-b last:border-0 pb-1.5"
                >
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

        <Footer />
      </main>
    </div>
  );
}

function Kpi({
  label,
  value,
  icon: Icon,
  color,
  bg,
}: {
  label: string;
  value: any;
  icon: any;
  color: string;
  bg: string;
}) {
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
