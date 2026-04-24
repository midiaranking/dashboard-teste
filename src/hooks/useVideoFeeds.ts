import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface VideoFeed {
  id: string;
  name: string;
  platform: "tiktok" | "instagram";
  source_type: "profile" | "hashtag" | "trending" | "category";
  source_value: string;
  active: boolean;
  active_from: string;
  active_to: string;
  interval_minutes: number;
  max_age_hours: number;
  items_per_run: number;
  portal_ids: string[];
  targets: string[];
  auto_publish: boolean;
  filter_min_views: number | null;
  filter_min_likes: number | null;
  filter_top_n: number | null;
  caption_prompt: string;
  caption_credits: string;
  caption_cta: string;
  caption_hashtags: string;
  last_run_at: string | null;
  next_run_at: string | null;
  created_at: string;
}

export function useVideoFeeds() {
  return useQuery({
    queryKey: ["video_feeds"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("video_feeds")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as VideoFeed[];
    },
  });
}

export function useSaveVideoFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (feed: Partial<VideoFeed> & { id?: string }) => {
      const { id, ...rest } = feed;
      if (id) {
        const { error } = await supabase.from("video_feeds").update(rest).eq("id", id);
        if (error) throw error;
        return id;
      }
      const { data, error } = await supabase.from("video_feeds").insert(rest as any).select("id").single();
      if (error) throw error;
      return data!.id;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["video_feeds"] });
      toast.success("Fonte salva");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useDeleteVideoFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("video_feeds").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["video_feeds"] });
      toast.success("Fonte removida");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useToggleVideoFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("video_feeds").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["video_feeds"] }),
  });
}

export function useRunVideoFeedNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // Forçar próxima execução para o passado e disparar o cron
      const { error } = await supabase
        .from("video_feeds")
        .update({ next_run_at: new Date(0).toISOString() })
        .eq("id", id);
      if (error) throw error;
      const { error: invErr } = await supabase.functions.invoke("video-collect-cron", { body: {} });
      if (invErr) throw invErr;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["video_feeds"] });
      qc.invalidateQueries({ queryKey: ["video_collection_logs"] });
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
      toast.success("Coleta disparada");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export interface VideoCollectionLog {
  id: string;
  video_feed_id: string | null;
  feed_name: string | null;
  event: string;
  message: string | null;
  scheduled_video_id: string | null;
  created_at: string;
}

export function useVideoCollectionLogs(limit = 100) {
  return useQuery({
    queryKey: ["video_collection_logs", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("video_collection_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []) as VideoCollectionLog[];
    },
    refetchInterval: 15000,
  });
}
