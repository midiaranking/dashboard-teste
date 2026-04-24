import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Publication {
  id: string;
  article_id: string;
  portal_id: string;
  portal_name: string | null;
  title: string | null;
  subtitle: string | null;
  content_html: string | null;
  image_url: string | null;
  ai_provider: string | null;
  ai_model: string | null;
  status: string;
  published_at: string | null;
  created_at: string;
}

export function usePublicationsByArticle(articleId: string | null | undefined) {
  return useQuery({
    queryKey: ["publications", articleId],
    enabled: !!articleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publications")
        .select("*")
        .eq("article_id", articleId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Publication[];
    },
  });
}
