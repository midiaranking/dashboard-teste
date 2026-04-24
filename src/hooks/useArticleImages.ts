import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/** Últimas 4 imagens geradas para uma notícia */
export function useArticleImages(articleId?: string) {
  return useQuery({
    queryKey: ["article-images", articleId],
    enabled: !!articleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("imagens_geradas")
        .select("id, image_url, created_at, prompt")
        .eq("news_id", articleId!)
        .eq("status", "completed")
        .not("image_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(4);
      if (error) throw error;
      return data || [];
    },
  });
}

/** Define qual imagem do histórico vira a final do artigo */
export function useSelectArticleImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ articleId, imageUrl }: { articleId: string; imageUrl: string }) => {
      const { error } = await supabase
        .from("articles")
        .update({
          ai_image_url: imageUrl,
          final_image_url: imageUrl,
          image_source: "ai",
        })
        .eq("id", articleId);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["maa-articles"] });
      qc.invalidateQueries({ queryKey: ["article-images", vars.articleId] });
      toast.success("Imagem selecionada como final");
    },
    onError: (e: any) => toast.error(e.message || "Erro ao selecionar"),
  });
}
