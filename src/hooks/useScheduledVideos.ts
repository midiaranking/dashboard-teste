import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ScheduledVideo {
  id: string;
  portal_id: string | null;
  url: string | null;
  title: string | null;
  caption: string | null;
  creator: string | null;
  targets: string[] | null;
  status: string | null;
  buffer_post_id: string | null;
  scheduled_at: string | null;
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
  queued_at?: string | null;
  download_started_at?: string | null;
  video_feed_id?: string | null;
  metadata?: VideoMetadata | null;
  portals?: { name: string } | null;
}

export interface VideoMetadata {
  platform?: "tiktok" | "instagram" | string;
  videoId?: string | null;
  shortCode?: string | null;
  thumbnail?: string | null;
  duration?: number | null;
  width?: number | null;
  height?: number | null;
  definition?: string | null;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  collects?: number;
  hashtags?: string[];
  music?: { name?: string | null; author?: string | null; original?: boolean | null };
  author?: {
    name?: string;
    nickName?: string | null;
    avatar?: string | null;
    verified?: boolean | null;
    fans?: number | null;
    following?: number | null;
    heart?: number | null;
    videoCount?: number | null;
    profileUrl?: string | null;
    signature?: string | null;
  };
  isAd?: boolean;
  isSponsored?: boolean;
  isPinned?: boolean;
  isSlideshow?: boolean;
  locationCreated?: string | null;
  textLanguage?: string | null;
  createTimeISO?: string | null;
  productType?: string | null;
}

export function useScheduledVideos() {
  return useQuery({
    queryKey: ["scheduled_videos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("scheduled_videos")
        .select("*, portals(name)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data || []) as unknown as ScheduledVideo[];
    },
    refetchInterval: 5000,
  });
}

// Adiciona um vídeo na fila (não baixa imediatamente)
export function useEnqueueVideo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { url: string; portal_id: string | null; caption: string; targets: string[]; scheduled_at?: string | null }) => {
      const { data, error } = await supabase.functions.invoke("video-download", {
        body: { mode: "enqueue", ...input },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      // dispara worker em paralelo (já é disparado pelo enqueue, mas reforça)
      supabase.functions
        .invoke("video-queue-worker", { body: {} })
        .catch(() => {});
      return data;
    },
    onSuccess: () => {
      toast.success("Adicionado à fila");
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}

// Força o download imediato de um vídeo específico (mesmo se há outro baixando)
export function useDownloadNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (video_id: string) => {
      const { data, error } = await supabase.functions.invoke("video-queue-worker", {
        body: { video_id },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: () => {
      toast.success("Download iniciado");
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}

// Compat: mantém o nome antigo para não quebrar imports — agora apenas enfileira
export const useDownloadVideo = useEnqueueVideo;

export function useScheduleVideo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { video_id: string; scheduled_at?: string; auto_post?: boolean }) => {
      // Por padrão auto_post=true: o backend baixa (se preciso) e agenda sem 2ª confirmação.
      const payload = { auto_post: true, ...input };
      const { data, error } = await supabase.functions.invoke("video-schedule", { body: payload });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: (data: any) => {
      if (data?.pending) {
        toast.info(data.message || "Vídeo em processamento");
      } else if (data?.errors?.length) {
        toast.warning(`Agendado parcial. Falhas: ${data.errors.map((e: any) => e.target).join(", ")}`);
      } else {
        toast.success("Agendado no Buffer");
      }
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}

// Posta agora: baixa (se necessário) e envia direto pro Buffer (sem dueAt = shareNow)
export function usePostNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (video_id: string) => {
      const { data, error } = await supabase.functions.invoke("video-schedule", {
        body: { video_id, auto_post: true },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: (data: any) => {
      if (data?.pending) {
        toast.info(data.message || "Vídeo em processamento, tentaremos publicar em breve");
      } else if (data?.errors?.length) {
        toast.warning(`Publicado parcial. Falhas: ${data.errors.map((e: any) => e.target).join(", ")}`);
      } else {
        toast.success("Publicado!");
      }
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useDeleteVideo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("scheduled_videos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Removido");
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useUpdateVideo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      title?: string | null;
      caption?: string | null;
      targets?: string[];
      portal_id?: string | null;
    }) => {
      const { id, ...patch } = input;
      const { error } = await supabase.from("scheduled_videos").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Vídeo atualizado");
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useRegenerateCaption() {
  return useMutation({
    mutationFn: async (video_id: string) => {
      const { data, error } = await supabase.functions.invoke("video-regenerate-caption", {
        body: { video_id },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as { title: string; caption: string };
    },
    onError: (e: any) => toast.error(e.message),
  });
}

// Checa manualmente o status dos vídeos agendados no Buffer.
// A função só verifica vídeos com status="scheduled", então quem já foi marcado
// como "sent"/"error" nunca é checado de novo.
export function useSyncBufferStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("buffer-status-sync", {
        body: {},
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as { ok: boolean; checked: number; results?: any[] };
    },
    onSuccess: (data) => {
      const updated = (data.results || []).filter((r: any) => r.updated).length;
      if (data.checked === 0) toast.info("Nenhum vídeo agendado para checar");
      else toast.success(`Checados: ${data.checked} · Atualizados: ${updated}`);
      qc.invalidateQueries({ queryKey: ["scheduled_videos"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
}
