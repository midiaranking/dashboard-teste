import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useDashboardStats() {
  return useQuery({
    queryKey: ["maa-dashboard-stats-v2"],
    queryFn: async () => {
      const [
        { count: total },
        { count: rewritten },
        { count: published },
        { data: feeds },
        { data: portals },
        { count: today },
        { data: logs },
      ] = await Promise.all([
        supabase.from("articles").select("*", { count: "exact", head: true }),
        supabase
          .from("articles")
          .select("*", { count: "exact", head: true })
          .not("ai_rewritten_at", "is", null),
        supabase
          .from("publications")
          .select("*", { count: "exact", head: true })
          .eq("status", "published"),
        supabase.from("feeds").select("id, active"),
        supabase.from("portals").select("id, active"),
        supabase
          .from("articles")
          .select("*", { count: "exact", head: true })
          .gte(
            "collected_at",
            new Date(new Date().setHours(0, 0, 0, 0)).toISOString(),
          ),
        supabase
          .from("collection_logs")
          .select("event")
          .order("created_at", { ascending: false })
          .limit(500),
      ]);

      const activeFeeds = (feeds || []).filter((f: any) => f.active).length;
      const activePortals = (portals || []).filter((p: any) => p.active !== false).length;
      const totalLogs = (logs || []).length;
      const okLogs = (logs || []).filter(
        (l: any) =>
          l.event === "rss_collected" ||
          l.event === "scrape_collected" ||
          l.event === "ai_rewrite" ||
          l.event === "published" ||
          l.event === "duplicate",
      ).length;
      const successRate = totalLogs ? Math.round((okLogs / totalLogs) * 100) : 0;

      return {
        total: total || 0,
        rewritten: rewritten || 0,
        published: published || 0,
        activeFeeds,
        activePortals,
        today: today || 0,
        successRate,
      };
    },
    refetchInterval: 30000,
  });
}

export function useArticlesByDay(days = 30) {
  return useQuery({
    queryKey: ["maa-articles-by-day-v2", days],
    queryFn: async () => {
      const since = new Date(
        Date.now() - days * 24 * 60 * 60 * 1000,
      ).toISOString();
      const { data, error } = await supabase
        .from("articles")
        .select("collected_at, ai_rewritten_at")
        .gte("collected_at", since);
      if (error) throw error;
      const collected = new Map<string, number>();
      const rewritten = new Map<string, number>();
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const key = d.toISOString().slice(0, 10);
        collected.set(key, 0);
        rewritten.set(key, 0);
      }
      (data || []).forEach((row: any) => {
        const k1 = String(row.collected_at).slice(0, 10);
        collected.set(k1, (collected.get(k1) || 0) + 1);
        if (row.ai_rewritten_at) {
          const k2 = String(row.ai_rewritten_at).slice(0, 10);
          if (rewritten.has(k2))
            rewritten.set(k2, (rewritten.get(k2) || 0) + 1);
        }
      });
      return Array.from(collected.entries()).map(([date, count]) => ({
        date,
        label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
        coletadas: count,
        reescritas: rewritten.get(date) || 0,
      }));
    },
  });
}

export function useTopSources(limit = 8) {
  return useQuery({
    queryKey: ["maa-top-sources-v2", limit],
    queryFn: async () => {
      const { data, error } = await supabase.from("articles").select("feed_name");
      if (error) throw error;
      const map = new Map<string, number>();
      (data || []).forEach((row: any) => {
        const k = row.feed_name || "—";
        map.set(k, (map.get(k) || 0) + 1);
      });
      return Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);
    },
  });
}

export function useTopicsDistribution() {
  return useQuery({
    queryKey: ["maa-topics-dist-v2"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("original_category, topic");
      if (error) throw error;
      const map = new Map<string, number>();
      (data || []).forEach((row: any) => {
        const k = row.original_category || row.topic || "Geral";
        map.set(k, (map.get(k) || 0) + 1);
      });
      return Array.from(map.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8);
    },
  });
}

export function usePipelineStatus() {
  return useQuery({
    queryKey: ["maa-pipeline-status"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("collection_status, publish_status");
      if (error) throw error;
      const buckets = {
        Coletadas: 0,
        Reescrevendo: 0,
        Reescritas: 0,
        Publicadas: 0,
        Erro: 0,
      };
      (data || []).forEach((r: any) => {
        if (r.collection_status === "error") buckets.Erro++;
        else if (r.publish_status === "published") buckets.Publicadas++;
        else if (r.collection_status === "rewritten") buckets.Reescritas++;
        else if (r.collection_status === "rewriting") buckets.Reescrevendo++;
        else buckets.Coletadas++;
      });
      return Object.entries(buckets).map(([name, value]) => ({ name, value }));
    },
  });
}

export function useRecentArticles(limit = 6) {
  return useQuery({
    queryKey: ["maa-recent-articles", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select(
          "id, original_title, ai_title, final_image_url, original_image_url, original_category, feed_name, collected_at, source_domain",
        )
        .order("collected_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 30000,
  });
}

export function useTrendsBR() {
  return useQuery({
    queryKey: ["maa-trends-br"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("fetch-rss", {
        body: { mode: "trends" },
      });
      if (error) return [];
      return (data?.trends || []) as string[];
    },
    refetchInterval: 30 * 60 * 1000,
    retry: false,
  });
}

// Mantido para compat
export function useActivityByHour() {
  return useQuery({
    queryKey: ["maa-activity-hour"],
    queryFn: async () => {
      const { data, error } = await supabase.from("articles").select("collected_at");
      if (error) throw error;
      const buckets = Array.from({ length: 24 }, (_, h) => ({
        hour: `${String(h).padStart(2, "0")}h`,
        count: 0,
      }));
      (data || []).forEach((row: any) => {
        const h = new Date(row.collected_at).getHours();
        buckets[h].count++;
      });
      return buckets;
    },
  });
}
