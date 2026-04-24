import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// ============= READ HOOKS =============

export function useMetrics() {
  return useQuery({
    queryKey: ["metrics"],
    queryFn: async () => {
      const { data, error } = await supabase.from("metrics").select("*").order("date", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

// Real-time aggregated metrics — Alcance e Notícias vêm do WordPress (wp_stats_cache)
export function useMetricsReal() {
  return useQuery({
    queryKey: ["metrics_real_wp"],
    queryFn: async () => {
      const [portalsRes, usersRes, wpRes] = await Promise.all([
        supabase.from("portals").select("id, reach"),
        supabase.from("platform_users").select("id, is_active"),
        supabase.from("wp_stats_cache").select("portal_id, estimated_reach, payload"),
      ]);
      if (portalsRes.error) throw portalsRes.error;
      if (usersRes.error) throw usersRes.error;
      if (wpRes.error) throw wpRes.error;

      const wpRows = wpRes.data || [];
      // Alcance Total = soma do estimated_reach do WP; fallback portals.reach
      const wpReach = wpRows.reduce((s: number, r: any) => s + (r.estimated_reach || 0), 0);
      const fallbackReach = (portalsRes.data || []).reduce((s, p) => s + (p.reach || 0), 0);
      const totalReach = wpReach > 0 ? wpReach : fallbackReach;

      // Notícias Publicadas = soma de totals.posts (ou total_posts) do payload do WP
      const newsPublished = wpRows.reduce((s: number, r: any) => {
        const p = r.payload || {};
        const n =
          p?.totals?.posts ??
          p?.total_posts ??
          p?.posts_count ??
          (Array.isArray(p?.recent_posts) ? p.recent_posts.length : 0) ??
          0;
        return s + (Number(n) || 0);
      }, 0);

      const totalPortals = portalsRes.data?.length || 0;
      const activeUsers = (usersRes.data || []).filter((u) => u.is_active).length;

      return { totalReach, totalPortals, activeUsers, newsPublished };
    },
    refetchInterval: 60000,
  });
}

// Alcance por portal a partir do cache do WordPress
export function useWpReachByPortal() {
  return useQuery({
    queryKey: ["wp_reach_by_portal"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wp_stats_cache")
        .select("portal_id, estimated_reach, portals(name)");
      if (error) throw error;
      return (data || [])
        .map((r: any) => ({
          id: r.portal_id,
          name: r.portals?.name || "—",
          reach: r.estimated_reach || 0,
        }))
        .filter((r) => r.reach > 0)
        .sort((a, b) => b.reach - a.reach);
    },
    refetchInterval: 60000,
  });
}

export function useActivePlatformUsers() {
  return useQuery({
    queryKey: ["platform_users_active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_users")
        .select("*, portals(name)")
        .eq("is_active", true)
        .order("last_active_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useTopCategories(portalId?: string) {
  return useQuery({
    queryKey: ["top_categories", portalId || "all"],
    queryFn: async () => {
      let q = supabase.from("news").select("category, views");
      if (portalId && portalId !== "all") q = q.eq("portal_id", portalId);
      const { data, error } = await q;
      if (error) throw error;
      const map = new Map<string, number>();
      (data || []).forEach((n) => {
        if (!n.category) return;
        map.set(n.category, (map.get(n.category) || 0) + (n.views || 0));
      });
      const arr = Array.from(map.entries())
        .map(([name, views]) => ({ name, views }))
        .sort((a, b) => b.views - a.views);
      const total = arr.reduce((s, c) => s + c.views, 0) || 1;
      return arr.map((c) => ({ ...c, percent: Math.round((c.views / total) * 100) }));
    },
  });
}

export function usePortals() {
  return useQuery({
    queryKey: ["portals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("portals").select("*").order("reach", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useNews(portalId?: string) {
  return useQuery({
    queryKey: ["news", portalId || "all"],
    queryFn: async () => {
      let q = supabase.from("news").select("*, portals(name)").order("views", { ascending: false });
      if (portalId && portalId !== "all") q = q.eq("portal_id", portalId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("read_percent", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useReachData(portalId?: string) {
  return useQuery({
    queryKey: ["reach_data", portalId || "all"],
    queryFn: async () => {
      let q = supabase.from("reach_data").select("*").order("date", { ascending: true });
      if (portalId && portalId !== "all") q = q.eq("portal_id", portalId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

export function useEvents() {
  return useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*").order("event_date", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
}

export function usePlatformUsers() {
  return useQuery({
    queryKey: ["platform_users"],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_users").select("*, portals(name)").order("last_active_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useFeedsRss() {
  return useQuery({
    queryKey: ["feeds_rss"],
    queryFn: async () => {
      const { data, error } = await supabase.from("feeds_rss").select("*, portals(name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useAutomacoes() {
  return useQuery({
    queryKey: ["automacoes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("automacoes").select("*, portals(name), news(title)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useBlogs() {
  return useQuery({
    queryKey: ["blogs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("blogs").select("*, portals(name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useImagensGeradas() {
  return useQuery({
    queryKey: ["imagens_geradas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("imagens_geradas").select("*, news(title)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useVideosSocial() {
  return useQuery({
    queryKey: ["videos_social"],
    queryFn: async () => {
      const { data, error } = await supabase.from("videos_social").select("*, portals(name)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

// ============= MUTATION HOOKS =============

function useCrudMutation(table: string, queryKey: string) {
  const queryClient = useQueryClient();
  const db = () => supabase.from(table as any);

  const create = useMutation({
    mutationFn: async (data: any) => {
      const { data: result, error } = await db().insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [queryKey] }); toast.success("Criado com sucesso!"); },
    onError: (e: any) => toast.error("Erro ao criar", { description: e.message }),
  });

  const update = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const { data: result, error } = await db().update(data).eq("id", id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [queryKey] }); toast.success("Atualizado com sucesso!"); },
    onError: (e: any) => toast.error("Erro ao atualizar", { description: e.message }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [queryKey] }); toast.success("Excluído com sucesso!"); },
    onError: (e: any) => toast.error("Erro ao excluir", { description: e.message }),
  });

  return { create, update, remove };
}

export function usePortalsCrud() { return useCrudMutation("portals", "portals"); }
export function useNewsCrud() { return useCrudMutation("news", "news"); }
export function useEventsCrud() { return useCrudMutation("events", "events"); }
export function usePlatformUsersCrud() { return useCrudMutation("platform_users", "platform_users"); }
export function useFeedsRssCrud() { return useCrudMutation("feeds_rss", "feeds_rss"); }
export function useVideosSocialCrud() { return useCrudMutation("videos_social", "videos_social"); }
export function useBlogsCrud() { return useCrudMutation("blogs", "blogs"); }
export function useImagensGeradasCrud() { return useCrudMutation("imagens_geradas", "imagens_geradas"); }

// ============= SOCIAL ACCOUNTS / POSTS =============

export function useSocialAccounts(portalId?: string) {
  return useQuery({
    queryKey: ["social_accounts", portalId],
    enabled: !!portalId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("social_accounts")
        .select("*")
        .eq("portal_id", portalId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useAllSocialAccounts() {
  return useQuery({
    queryKey: ["social_accounts_all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("social_accounts")
        .select("*, portals(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useSocialPosts(portalId?: string) {
  return useQuery({
    queryKey: ["social_posts", portalId],
    queryFn: async () => {
      let q = supabase
        .from("social_posts")
        .select("*, social_accounts(name, social_network, avatar), portals(name)")
        .order("scheduled_at", { ascending: false })
        .limit(200);
      if (portalId) q = q.eq("portal_id", portalId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

export function useSocialAccountsCrud() { return useCrudMutation("social_accounts", "social_accounts_all"); }
export function useSocialPostsCrud() { return useCrudMutation("social_posts", "social_posts"); }

