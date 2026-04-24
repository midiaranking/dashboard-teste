import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AppSettings } from "@/types/maa";
import { toast } from "sonner";

const KEYS: (keyof AppSettings)[] = [
  "gemini_api_key",
  "openai_api_key",
  "diffbot_token",
  "default_ai_provider",
  "default_gemini_model",
  "default_openai_model",
  "default_lang",
  "default_country",
  "default_style",
  "default_img_mode",
  "history_max",
  "prompt_template",
  "buffer_api_key",
  "apify_token",
  "apify_token_backup",
  "apify_tiktok_actor",
  "apify_instagram_actor",
];

export function useSettings() {
  return useQuery({
    queryKey: ["maa-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("*");
      if (error) throw error;
      const map: Partial<AppSettings> = {};
      (data || []).forEach((row: any) => {
        (map as any)[row.key] = row.value;
      });
      KEYS.forEach((k) => {
        if (!(k in map)) (map as any)[k] = "";
      });
      return map as AppSettings;
    },
  });
}

export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<AppSettings>) => {
      const rows = Object.entries(patch).map(([key, value]) => ({ key, value: String(value ?? "") }));
      const { error } = await supabase.from("settings").upsert(rows, { onConflict: "key" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["maa-settings"] });
      toast.success("Configurações salvas");
    },
    onError: (e: any) => toast.error(e.message),
  });
}
