import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMetrics, useReachData, useNews, useCategories, usePortals } from "@/hooks/useDatabase";
import { BarChart3, Globe, Newspaper, Users, TrendingUp, MessageSquare, Tag, Loader2, ExternalLink } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, BarChart, Bar } from "recharts";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const COLORS = ["hsl(51, 100%, 50%)", "hsl(0, 0%, 0%)", "hsl(54, 100%, 88%)", "hsl(220, 9%, 46%)", "hsl(0, 84%, 60%)", "hsl(160, 60%, 45%)", "hsl(280, 60%, 55%)"];

// Lê snapshot do cache (instantâneo). Cron repopula a cada 15min.
function useWpCache(portalId: string) {
  return useQuery({
    queryKey: ["wp_stats_cache", portalId],
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      let q = supabase
        .from("wp_stats_cache")
        .select("portal_id, payload, estimated_reach, estimated_online, refreshed_at, error, portals(name)");
      if (portalId !== "all") q = q.eq("portal_id", portalId);
      const { data, error } = await q;
      if (error) throw error;

      const rows = (data || []) as any[];
      if (!rows.length) return null;

      // Single portal
      if (portalId !== "all") {
        const r = rows[0];
        return {
          ...r.payload,
          estimated_reach: r.estimated_reach,
          estimated_online: r.estimated_online,
          refreshed_at: r.refreshed_at,
          portals_count: 1,
          portals_failed: r.error ? 1 : 0,
        };
      }

      // Aggregated
      const stats = rows.reduce(
        (acc, r) => {
          const s = r.payload?.stats || {};
          acc.total_posts += s.total_posts || 0;
          acc.posts_in_period += s.posts_in_period || 0;
          acc.total_authors += s.total_authors || 0;
          acc.total_tags += s.total_tags || 0;
          acc.total_comments += s.total_comments || 0;
          return acc;
        },
        { total_posts: 0, posts_in_period: 0, total_authors: 0, total_tags: 0, total_comments: 0 }
      );

      const catMap = new Map<string, number>();
      rows.forEach((r) =>
        (r.payload?.categories || []).forEach((c: any) =>
          catMap.set(c.name, (catMap.get(c.name) || 0) + (c.count || 0))
        )
      );
      const categories = Array.from(catMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

      const serMap = new Map<string, { day_name: string; count: number }>();
      rows.forEach((r) =>
        (r.payload?.series || []).forEach((s: any) => {
          const cur = serMap.get(s.date);
          serMap.set(s.date, {
            day_name: s.day_name,
            count: (cur?.count || 0) + (s.count || 0),
          });
        })
      );
      const series = Array.from(serMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({ date, ...v }));

      const recent_posts = rows
        .flatMap((r) =>
          (r.payload?.recent_posts || []).map((p: any) => ({
            ...p,
            _portal: r.portals?.name,
          }))
        )
        .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 15);

      const estimated_reach = rows.reduce((s, r) => s + (r.estimated_reach || 0), 0);
      const estimated_online = rows.reduce((s, r) => s + (r.estimated_online || 0), 0);
      const portals_failed = rows.filter((r) => r.error).length;

      return {
        stats: { ...stats, categories_count: categories.length },
        categories,
        series,
        recent_posts,
        estimated_reach,
        estimated_online,
        portals_count: rows.length - portals_failed,
        portals_failed,
        refreshed_at: rows
          .map((r) => r.refreshed_at)
          .sort()
          .reverse()[0],
      };
    },
  });
}

// Trigger manual de refresh
async function triggerRefresh(portalId?: string) {
  await supabase.functions.invoke("wp-stats-refresh", {
    body: portalId && portalId !== "all" ? { portal_id: portalId } : {},
  });
}


export default function MetricasPage() {
  const { data: portals } = usePortals();
  const [portalId, setPortalId] = useState("all");
  const [period, setPeriod] = useState("30");
  const [refreshing, setRefreshing] = useState(false);
  const { data: reachData } = useReachData(portalId);
  const { data: news } = useNews(portalId);
  const { data: categories } = useCategories();
  const wpQuery = useWpCache(portalId);
  const wp = wpQuery.data;

  const selectedPortal = portals?.find((p) => p.id === portalId);
  const isPortalSelected = portalId !== "all";
  const isLoadingWp = wpQuery.isLoading;
  const totalReachAll = (portals || []).reduce((s, p) => s + (p.reach || 0), 0);
  const refreshedAt = wp?.refreshed_at ? new Date(wp.refreshed_at) : null;

  const handleRefresh = async () => {
    setRefreshing(true);
    await triggerRefresh(portalId);
    await wpQuery.refetch();
    setRefreshing(false);
  };

  // Charts
  const chartData = wp?.series
    ? wp.series.map((s: any) => ({ name: s.day_name, value: s.count }))
    : reachData?.map((r) => ({ name: r.day_name, value: r.reach_value })) || [];

  const catData = wp?.categories
    ? wp.categories.slice(0, 7).map((c: any) => ({ name: c.name, value: c.count }))
    : categories?.map((c) => ({ name: c.name, value: c.read_percent })) || [];

  // Cards
  const fmt = (n?: number) => (n ? n.toLocaleString("pt-BR") : "—");
  const cards = isPortalSelected
    ? [
        { title: "Alcance estimado (7d)", value: fmt(wp?.estimated_reach), icon: Globe },
        { title: "Usuários online (estim.)", value: fmt(wp?.estimated_online), icon: Users },
        { title: "Notícias publicadas", value: fmt(wp?.stats?.total_posts), icon: Newspaper },
        { title: `Posts (7d)`, value: fmt(wp?.stats?.posts_in_period), icon: TrendingUp },
        { title: "Categorias ativas", value: fmt(wp?.stats?.categories_count), icon: BarChart3 },
        { title: "Autores", value: fmt(wp?.stats?.total_authors), icon: Users },
        { title: "Tags", value: fmt(wp?.stats?.total_tags), icon: Tag },
        { title: "Comentários", value: fmt(wp?.stats?.total_comments), icon: MessageSquare },
      ]
    : [
        { title: "Alcance estimado (7d)", value: fmt(wp?.estimated_reach || totalReachAll), icon: Globe },
        { title: "Usuários online (estim.)", value: fmt(wp?.estimated_online), icon: Users },
        { title: "Notícias publicadas (WP)", value: fmt(wp?.stats?.total_posts), icon: Newspaper },
        { title: `Posts (7d)`, value: fmt(wp?.stats?.posts_in_period), icon: TrendingUp },
      ];

  const wpCategoryMap = new Map<number, string>(
    (wp?.categories || []).map((c: any) => [c.id, c.name])
  );

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-black">Métricas</h1>
              <p className="text-muted-foreground">
                {wp
                  ? `Snapshot de ${wp.portals_count || 0} portais WP${wp.portals_failed ? ` · ${wp.portals_failed} com falha` : ""}${refreshedAt ? ` · atualizado ${refreshedAt.toLocaleTimeString("pt-BR")}` : ""}`
                  : "Cache de estatísticas em background (atualiza a cada 15min)"}
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
                className="rounded-xl bg-card shadow-sm"
              >
                {refreshing ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
                Atualizar
              </Button>
              <Select value={portalId} onValueChange={setPortalId}>
                <SelectTrigger className="w-[240px] rounded-xl border-none bg-card shadow-sm"><SelectValue placeholder="Todos os portais" /></SelectTrigger>
                <SelectContent className="rounded-xl"><SelectItem value="all">Todos os portais</SelectItem>{portals?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex bg-card rounded-xl shadow-sm overflow-hidden">
                {[{l:"7d",v:"7"},{l:"30d",v:"30"},{l:"90d",v:"90"}].map(p => (
                  <Button key={p.v} variant="ghost" size="sm" onClick={() => setPeriod(p.v)} className={`rounded-none ${period === p.v ? "bg-secondary text-secondary-foreground" : ""}`}>{p.l}</Button>
                ))}
              </div>
            </div>
          </div>

          {isLoadingWp && !wp && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" /> Carregando snapshot...
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map(m => (
              <Card key={m.title} className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-6 flex items-center gap-4">
                  <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center"><m.icon size={22} /></div>
                  <div className="min-w-0"><p className="text-sm text-muted-foreground truncate">{m.title}</p><p className="text-2xl font-bold">{m.value}</p></div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardHeader>
                <CardTitle className="text-lg">
                  {wp?.series ? "Posts publicados por dia (WordPress)" : "Alcance ao longo do tempo"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    {wp?.series ? (
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220, 13%, 91%)" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                        <YAxis hide />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                        <Bar dataKey="value" fill="hsl(51, 100%, 50%)" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    ) : (
                      <AreaChart data={chartData}>
                        <defs><linearGradient id="colorM" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(51, 100%, 50%)" stopOpacity={0.3}/><stop offset="95%" stopColor="hsl(51, 100%, 50%)" stopOpacity={0}/></linearGradient></defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220, 13%, 91%)" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                        <YAxis hide />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                        <Area type="monotone" dataKey="value" stroke="hsl(51, 100%, 50%)" strokeWidth={3} fill="url(#colorM)" />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardHeader>
                <CardTitle className="text-lg">
                  {wp?.categories ? "Top categorias (por nº de posts)" : "Distribuição por categoria"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex">
                  <ResponsiveContainer width="60%" height="100%">
                    <PieChart>
                      <Pie data={catData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" nameKey="name" paddingAngle={4}>
                        {catData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 overflow-y-auto pl-2 space-y-1.5">
                    {catData.map((c: any, i: number) => (
                      <div key={c.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{background: COLORS[i % COLORS.length]}} />
                          <span className="truncate">{c.name}</span>
                        </div>
                        <span className="font-semibold tabular-nums">{c.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-none shadow-sm bg-card rounded-[2rem]">
            <CardHeader>
              <CardTitle className="text-lg">
                {isPortalSelected
                  ? `Últimas notícias publicadas em ${selectedPortal?.name}`
                  : wp?.recent_posts
                    ? "Últimas notícias publicadas (todos os portais WP)"
                    : "Notícias mais lidas"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {wp?.recent_posts?.length ? (
                  wp.recent_posts.map((p: any, i: number) => (
                    <a key={`${p.id}-${i}`} href={p.link} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-accent/50 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0">{i + 1}</span>
                        {p.featured_image && <img src={p.featured_image} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />}
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate" dangerouslySetInnerHTML={{__html: p.title}} />
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{new Date(p.date).toLocaleDateString("pt-BR")}</span>
                            {p._portal && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{p._portal}</Badge>}
                            {isPortalSelected && p.category_ids?.slice(0, 2).map((cid: number) => wpCategoryMap.get(cid) && (
                              <Badge key={cid} variant="secondary" className="text-[10px] px-1.5 py-0">{wpCategoryMap.get(cid)}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                      <ExternalLink size={14} className="text-muted-foreground flex-shrink-0" />
                    </a>
                  ))
                ) : isLoadingWp ? null : isPortalSelected ? (
                  <p className="text-sm text-muted-foreground">Nenhum post encontrado.</p>
                ) : (
                  news?.slice(0, 5).map((n, i) => (
                    <div key={n.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center text-xs font-bold">{i + 1}</span>
                        <div><p className="font-medium text-sm">{n.title}</p><p className="text-xs text-muted-foreground">{n.category}</p></div>
                      </div>
                      <div className="flex items-center gap-2"><TrendingUp size={14} className="text-green-500" /><span className="text-sm font-medium">{((n.views || 0)/1000).toFixed(1)}k</span></div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </main>
    </div>
  );
}
