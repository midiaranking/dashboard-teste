import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/** Reescreve a notícia com IA e salva nos campos ai_* da tabela articles */
export function useRewriteArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (article: any) => {
      const sourceText =
        article.original_text ||
        article.original_description ||
        article.content_html ||
        article.title ||
        "";
      const { data, error } = await supabase.functions.invoke("rewrite-news", {
        body: {
          title: article.original_title || article.title,
          content: sourceText,
          style: "conteudo_viral_padrao",
          keyword: article.category || "",
          idioma: article.lang || "pt-BR",
          pais: article.country || "Brasil",
        },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      const { error: upErr } = await supabase
        .from("articles")
        .update({
          ai_title: data.title,
          ai_subtitle: data.subtitle,
          ai_content_html: data.content_html || data.content,
          ai_provider: "lovable",
          ai_model: "google/gemini-3-flash-preview",
          ai_rewritten_at: new Date().toISOString(),
          pub_mode: "ai",
          status: "rewritten",
        })
        .eq("id", article.id);
      if (upErr) throw upErr;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["maa-articles"] });
      toast.success("Notícia reescrita com IA");
    },
    onError: (e: any) => toast.error(e.message || "Erro ao reescrever"),
  });
}

const ANGLE_HINTS = [
  "wide establishing shot from far behind, showing the whole field/scene",
  "low ground-level angle, dramatic close to the subject's feet",
  "high overhead angle, slightly tilted, journalistic feel",
  "side profile shot at eye level, telephoto compression",
  "over-the-shoulder view from behind a secondary subject",
  "tight medium shot from a 45-degree front angle",
  "behind-the-scenes candid angle from the sideline",
  "dynamic Dutch tilt action angle",
];

/** Gera imagem com IA a partir do título (preferindo o título reescrito) */
export function useGenerateArticleImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ article, retry }: { article: any; retry?: boolean }) => {
      const prompt =
        article.ai_title || article.title || article.original_title || "notícia";
      const reference_image_url =
        article.original_image_url || article.image_url || null;
      const angle_hint = retry || reference_image_url
        ? ANGLE_HINTS[Math.floor(Math.random() * ANGLE_HINTS.length)]
        : undefined;
      const { data, error } = await supabase.functions.invoke("generate-image", {
        body: { prompt, style: "realistic", format: "1200x675", reference_image_url, angle_hint, article_id: article.id },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      const url = data.image_url;
      const { error: upErr } = await supabase
        .from("articles")
        .update({
          ai_image_url: url,
          final_image_url: url,
          image_source: "ai",
        })
        .eq("id", article.id);
      if (upErr) throw upErr;
      return url;
    },
    onSuccess: (_url, vars) => {
      qc.invalidateQueries({ queryKey: ["maa-articles"] });
      qc.invalidateQueries({ queryKey: ["article-images", vars.article.id] });
      toast.success("Imagem gerada");
    },
    onError: (e: any) => toast.error(e.message || "Erro ao gerar imagem"),
  });
}

/** Publica (ou agenda) a notícia em um portal WordPress e registra em publications */
export function usePublishArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      article,
      portal_id,
      category,
      post_status = "publish",
      schedule = "now",
      scheduled_at,
    }: {
      article: any;
      portal_id: string;
      category?: string;
      post_status?: "publish" | "draft";
      schedule?: "now" | "later";
      scheduled_at?: string;
    }) => {
      const title = article.ai_title || article.title || article.original_title;
      const subtitle = article.ai_subtitle || article.subtitle;
      const content_html =
        article.ai_content_html ||
        article.content_html ||
        `<p>${article.original_text || article.original_description || ""}</p>`;
      const image_url =
        article.final_image_url ||
        article.ai_image_url ||
        article.image_url ||
        article.original_image_url;
      const cat = category || article.category;

      const { data: portal } = await supabase
        .from("portals")
        .select("name")
        .eq("id", portal_id)
        .maybeSingle();

      const initialStatus = schedule === "later" ? "scheduled" : "pending";
      const { data: pubRow, error: pubErr } = await supabase
        .from("publications")
        .upsert(
          {
            article_id: article.id,
            portal_id,
            portal_name: portal?.name || null,
            title,
            subtitle,
            content_html,
            image_url,
            category: cat,
            post_status,
            ai_provider: article.ai_provider,
            ai_model: article.ai_model,
            status: initialStatus,
            scheduled_at: schedule === "later" ? scheduled_at : null,
            error: null,
            published_at: null,
          } as any,
          { onConflict: "article_id,portal_id" }
        )
        .select("id")
        .single();
      if (pubErr) throw pubErr;

      if (schedule === "later") {
        return { scheduled: true, id: pubRow.id };
      }

      const { data, error } = await supabase.functions.invoke("publish-wp", {
        body: {
          portal_id,
          title,
          subtitle,
          content_html,
          category: cat,
          post_status,
          image_url,
        },
      });
      if (error) {
        await supabase.from("publications").update({ status: "error", error: error.message } as any).eq("id", pubRow.id);
        throw new Error(error.message);
      }
      if (data && data.success === false) {
        await supabase.from("publications").update({ status: "error", error: data.error || "Falha" } as any).eq("id", pubRow.id);
        throw new Error(data.error || "Falha ao publicar");
      }

      await supabase
        .from("publications")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
          portal_name: data?.portal_name || portal?.name || null,
        })
        .eq("id", pubRow.id);

      await supabase
        .from("articles")
        .update({
          status: "published",
          publish_status: "published",
          published_at: new Date().toISOString(),
        })
        .eq("id", article.id);

      return data;
    },
    onSuccess: (res: any, vars) => {
      qc.invalidateQueries({ queryKey: ["maa-articles"] });
      qc.invalidateQueries({ queryKey: ["publications", vars.article.id] });
      toast.success(res?.scheduled ? "Publicação agendada" : "Publicado no portal");
    },
    onError: (e: any) => toast.error(e.message || "Erro ao publicar"),
  });
}
