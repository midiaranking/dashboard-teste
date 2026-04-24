import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Avança uma notícia uma etapa no pipeline:
 *   collected -> rewritten -> imaged -> published
 *
 * Body: { news_id: string, action?: "rewrite" | "image" | "publish" | "auto" }
 *  - "auto" (default): respeita config do feed (rewrite_mode, auto_generate_image, auto_publish)
 */
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { news_id, action = "auto" } = await req.json();
    if (!news_id) {
      return new Response(JSON.stringify({ error: "news_id é obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(SUPABASE_URL, SERVICE_KEY);

    // Buscar notícia + feed
    const { data: news, error: nErr } = await sb
      .from("news")
      .select("*, feeds_rss(rewrite_mode, auto_generate_image, auto_publish, ai_provider, ai_model, idioma, pais, keyword)")
      .eq("id", news_id)
      .maybeSingle();

    if (nErr || !news) throw new Error(nErr?.message || "Notícia não encontrada");

    const feed: any = (news as any).feeds_rss || {};
    const stage = (news as any).pipeline_stage || "collected";

    const callInternal = async (fn: string, body: any) => {
      const { data, error } = await sb.functions.invoke(fn, { body });
      if (error) throw new Error(`${fn}: ${error.message}`);
      return data;
    };

    const log = (msg: string) => console.log(`[pipeline] ${news_id} :: ${msg}`);

    // 1) REWRITE
    const wantsRewrite =
      action === "rewrite" ||
      (action === "auto" && stage === "collected" && feed.rewrite_mode === "auto");

    if (wantsRewrite && stage === "collected") {
      log("rewriting…");
      const r = await callInternal("rewrite-news", {
        title: news.title,
        content: news.original_content || news.content || "",
        tone: "neutral",
        length: "medium",
        style: "jornalistico",
        keyword: feed.keyword || "",
        idioma: feed.idioma || "pt-BR",
        pais: feed.pais || "Brasil",
      });

      await sb.from("news").update({
        title: r?.title || news.title,
        content: r?.content || news.content,
        subtitle: r?.subtitle || news.subtitle,
        rewrite_status: "done",
        rewrite_model: feed.ai_model || null,
        pipeline_stage: "rewritten",
        pipeline_error: null,
      }).eq("id", news_id);
    }

    // 2) IMAGE
    const currentStage1 = wantsRewrite ? "rewritten" : stage;
    const wantsImage =
      action === "image" ||
      (action === "auto" && currentStage1 === "rewritten" && feed.auto_generate_image);

    if (wantsImage && currentStage1 === "rewritten") {
      log("generating image…");
      try {
        const img = await callInternal("generate-image", {
          prompt: news.title,
          news_id,
        });
        await sb.from("news").update({
          image_url: img?.image_url || news.image_url,
          image_status: "done",
          pipeline_stage: "imaged",
        }).eq("id", news_id);
      } catch (e) {
        await sb.from("news").update({
          image_status: "error",
          pipeline_error: String(e),
        }).eq("id", news_id);
        throw e;
      }
    }

    // 3) PUBLISH
    const currentStage2 = wantsImage ? "imaged" : currentStage1;
    const wantsPublish =
      action === "publish" ||
      (action === "auto" &&
        (currentStage2 === "imaged" || currentStage2 === "rewritten") &&
        feed.auto_publish);

    if (wantsPublish && currentStage2 !== "published") {
      log("publishing to wp…");
      try {
        const pub = await callInternal("publish-wp", {
          news_id,
          portal_id: news.portal_id,
        });
        await sb.from("news").update({
          publish_status: "done",
          wp_post_id: pub?.post_id ? String(pub.post_id) : null,
          wp_post_url: pub?.post_url || null,
          pipeline_stage: "published",
        }).eq("id", news_id);
      } catch (e) {
        await sb.from("news").update({
          publish_status: "error",
          pipeline_error: String(e),
        }).eq("id", news_id);
        throw e;
      }
    }

    const { data: fresh } = await sb.from("news").select("id, pipeline_stage, image_status, publish_status, wp_post_url").eq("id", news_id).maybeSingle();
    return new Response(JSON.stringify({ success: true, news: fresh }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("pipeline-process error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
