import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Feed } from "@/types/maa";
import { toast } from "sonner";

export function useFeeds() {
  return useQuery({
    queryKey: ["maa-feeds"],
    queryFn: async () => {
      const { data, error } = await supabase.from("feeds").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Feed[];
    },
  });
}

export function useUpsertFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (feed: Partial<Feed> & { url: string; name: string }) => {
      const payload: any = { ...feed };
      if (payload.id) {
        const { error } = await supabase.from("feeds").update(payload).eq("id", payload.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("feeds").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["maa-feeds"] });
      toast.success("Feed salvo");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useDeleteFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("feeds").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["maa-feeds"] });
      toast.success("Feed removido");
    },
  });
}

export function useToggleFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("feeds").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["maa-feeds"] }),
  });
}

export function useToggleGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ field, value, active }: { field: "source_brand" | "category"; value: string; active: boolean }) => {
      const { error } = await supabase.from("feeds").update({ active }).eq(field, value);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["maa-feeds"] });
      toast.success(`${vars.value}: ${vars.active ? "ativados" : "desativados"}`);
    },
    onError: (e: any) => toast.error(e.message),
  });
}
