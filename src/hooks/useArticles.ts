import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Article } from "@/types/maa";
import { toast } from "sonner";

export function useArticles(filters?: {
  search?: string;
  feedId?: string;
  topic?: string;
  status?: string;
  days?: number;
  sort?: "recent" | "old" | "source";
  limit?: number;
}) {
  return useQuery({
    queryKey: ["maa-articles", filters],
    queryFn: async () => {
      let q = supabase.from("articles").select("*");
      if (filters?.search) q = q.ilike("title", `%${filters.search}%`);
      if (filters?.feedId && filters.feedId !== "all") q = q.eq("feed_id", filters.feedId);
      if (filters?.topic && filters.topic !== "all") q = q.eq("topic", filters.topic);
      if (filters?.status && filters.status !== "all") q = q.eq("status", filters.status);
      if (filters?.days) {
        const since = new Date(Date.now() - filters.days * 24 * 60 * 60 * 1000).toISOString();
        q = q.gte("collected_at", since);
      }
      if (filters?.sort === "old") q = q.order("collected_at", { ascending: true });
      else if (filters?.sort === "source") q = q.order("source_domain", { ascending: true });
      else q = q.order("collected_at", { ascending: false });
      if (filters?.limit) q = q.limit(filters.limit);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Article[];
    },
  });
}

export function useDeleteArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("articles").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["maa-articles"] });
      toast.success("Artigo removido");
    },
  });
}
