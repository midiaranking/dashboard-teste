import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface WpAggregated {
  totalPosts: number;
  postsInPeriod: number;
  series: { date: string; day_name: string; count: number }[];
  categories: { name: string; count: number }[];
  recentPosts: {
    id: number;
    title: string;
    link: string;
    date: string;
    portal: string;
    views: number;
  }[];
  perPortal: { portal_id: string; name: string; total: number; series: any[]; categories: any[] }[];
}

/**
 * Agrega dados reais de WordPress chamando wp-stats em paralelo
 * para todos os portais com credenciais WP configuradas (ou para 1 portal).
 */
export function useWpAggregated(portalId?: string, periodDays = 7) {
  return useQuery({
    queryKey: ["wp_aggregated", portalId || "all", periodDays],
    staleTime: 60_000,
    refetchInterval: 120_000,
    queryFn: async (): Promise<WpAggregated> => {
      let q = supabase
        .from("portals")
        .select("id, name, wp_url, wp_user, wp_app_password")
        .not("wp_url", "is", null)
        .not("wp_user", "is", null)
        .not("wp_app_password", "is", null);
      if (portalId && portalId !== "all") q = q.eq("id", portalId);
      const { data: portals, error } = await q;
      if (error) throw error;

      const valid = (portals || []).filter(
        (p) => p.wp_url && p.wp_user && p.wp_app_password
      );

      const results = await Promise.all(
        valid.map(async (p) => {
          try {
            const { data, error: fnErr } = await supabase.functions.invoke(
              "wp-stats",
              { body: { portal_id: p.id, period_days: periodDays } }
            );
            if (fnErr || !data?.success) return null;
            return { portal: p, data };
          } catch {
            return null;
          }
        })
      );

      const ok = results.filter(Boolean) as { portal: any; data: any }[];

      // Totais
      const totalPosts = ok.reduce(
        (s, r) => s + (r.data.stats?.total_posts || 0),
        0
      );
      const postsInPeriod = ok.reduce(
        (s, r) => s + (r.data.stats?.posts_in_period || 0),
        0
      );

      // Série diária somada (alinha por date)
      const seriesMap = new Map<string, { day_name: string; count: number }>();
      ok.forEach((r) => {
        (r.data.series || []).forEach((s: any) => {
          const cur = seriesMap.get(s.date);
          seriesMap.set(s.date, {
            day_name: s.day_name,
            count: (cur?.count || 0) + (s.count || 0),
          });
        });
      });
      const series = Array.from(seriesMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({ date, day_name: v.day_name, count: v.count }));

      // Categorias agregadas
      const catMap = new Map<string, number>();
      ok.forEach((r) => {
        (r.data.categories || []).forEach((c: any) => {
          catMap.set(c.name, (catMap.get(c.name) || 0) + (c.count || 0));
        });
      });
      const categories = Array.from(catMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

      // Notícias recentes (com nome do portal)
      const recentPosts = ok
        .flatMap((r) =>
          (r.data.recent_posts || []).map((p: any) => ({
            id: p.id,
            title: p.title,
            link: p.link,
            date: p.date,
            portal: r.portal.name,
            views: p.count || 0,
          }))
        )
        .sort((a, b) => +new Date(b.date) - +new Date(a.date))
        .slice(0, 10);

      const perPortal = ok.map((r) => ({
        portal_id: r.portal.id,
        name: r.portal.name,
        total: r.data.stats?.total_posts || 0,
        series: r.data.series || [],
        categories: r.data.categories || [],
      }));

      return {
        totalPosts,
        postsInPeriod,
        series,
        categories,
        recentPosts,
        perPortal,
      };
    },
  });
}
