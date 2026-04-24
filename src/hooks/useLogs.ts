import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CollectionLog } from "@/types/maa";

export function useLogs(feedId?: string, limit = 15) {
  return useQuery({
    queryKey: ["maa-logs", feedId, limit],
    queryFn: async () => {
      let q = supabase.from("collection_logs").select("*").order("created_at", { ascending: false }).limit(limit);
      if (feedId) q = q.eq("feed_id", feedId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as CollectionLog[];
    },
    refetchInterval: 10000,
  });
}
