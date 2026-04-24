import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface PortalV2 {
  id: string;
  name: string;
  url: string;
  description?: string | null;
  logo_url?: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
  status?: string | null;
  active?: boolean | null;
  type?: string | null;
  category?: string | null;
  wp_url?: string | null;
  wp_user?: string | null;
  wp_app_password?: string | null;
  reach?: number | null;
  integration_status?: any;
  buffer_api_key?: string | null;
  buffer_channel_instagram?: string | null;
  buffer_channel_tiktok?: string | null;
  apify_tiktok_url?: string | null;
  apify_instagram_url?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export function usePortalsV2() {
  return useQuery({
    queryKey: ["portals_v2"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("portals")
        .select("*")
        .order("name", { ascending: true });
      if (error) throw error;
      return (data || []) as PortalV2[];
    },
  });
}

export function usePublicationCounts() {
  return useQuery({
    queryKey: ["portal_publication_counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publications")
        .select("portal_id");
      if (error) throw error;
      const counts: Record<string, number> = {};
      (data || []).forEach((row: any) => {
        if (!row.portal_id) return;
        counts[row.portal_id] = (counts[row.portal_id] || 0) + 1;
      });
      return counts;
    },
  });
}

export function useSavePortal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (portal: Partial<PortalV2> & { id?: string }) => {
      const payload: any = {
        name: portal.name,
        url: portal.url,
        description: portal.description ?? "",
        logo_url: portal.logo_url ?? null,
        primary_color: portal.primary_color ?? "#FFD700",
        secondary_color: portal.secondary_color ?? "#1a1a1a",
        type: portal.type ?? "wordpress",
        category: portal.category ?? null,
        active: portal.active ?? true,
        status: portal.active === false ? "inactive" : "active",
        wp_url: portal.wp_url ?? null,
        wp_user: portal.wp_user ?? null,
        wp_app_password: portal.wp_app_password ?? null,
        buffer_api_key: portal.buffer_api_key ?? null,
        buffer_channel_instagram: portal.buffer_channel_instagram ?? null,
        buffer_channel_tiktok: portal.buffer_channel_tiktok ?? null,
        apify_tiktok_url: portal.apify_tiktok_url ?? null,
        apify_instagram_url: portal.apify_instagram_url ?? null,
        integration_status: portal.integration_status ?? {},
      };
      if (portal.id) {
        const { error } = await supabase.from("portals").update(payload).eq("id", portal.id);
        if (error) throw error;
        return portal.id;
      } else {
        const { data, error } = await supabase.from("portals").insert(payload).select("id").single();
        if (error) throw error;
        return data.id as string;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portals_v2"] });
      qc.invalidateQueries({ queryKey: ["portals"] });
      toast.success("Portal salvo");
    },
    onError: (e: any) => toast.error(e.message || "Erro ao salvar"),
  });
}

export function useDeletePortal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("portals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portals_v2"] });
      qc.invalidateQueries({ queryKey: ["portals"] });
      toast.success("Portal removido");
    },
    onError: (e: any) => toast.error(e.message || "Erro ao remover"),
  });
}

export async function testWpConnection(wp_url: string, wp_user: string, wp_app_password: string) {
  const { data, error } = await supabase.functions.invoke("test-wp-connection", {
    body: { wp_url, wp_user, wp_app_password },
  });
  if (error) throw error;
  return data as {
    success: boolean;
    site_name?: string;
    site_description?: string;
    total_posts?: number;
    message?: string;
    error?: string;
  };
}
