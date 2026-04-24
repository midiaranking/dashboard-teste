// Runs every 5 minutes via pg_cron. Picks active feeds whose next_run_at is due
// and processes them: fetches RSS, deduplicates, optionally rewrites with AI,
// inserts into `articles` and (when feed.auto_publish) publishes to WordPress
// portals via the publish-wp function, recording entries in `publications`.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || "";

// ---------- helpers ----------
function stripHtml(s: string) {
  return (s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function extractDomain(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}
function countWords(s: string) {
  return stripHtml(s).split(/\s+/).filter(Boolean).length;
}
function withinActiveWindow(from: string, to: string) {
  const now = new Date();
  const cur = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const f = from.slice(0, 5);
  const t = to.slice(0, 5);
  if (f <= t) return cur >= f && cur <= t;
  return cur >= f || cur <= t;
}

async function fetchRss(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 MAA-Collector" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const items: Array<{ title: string; link: string; description: string; pubDate: string; thumbnail?: string }> = [];
  const itemRegex = /<item[\s>][\s\S]*?<\/item>/gi;
  const matches = xml.match(itemRegex) || [];
  for (const block of matches) {
    const get = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
      if (!m) return "";
      return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
    };
    const link = get("link") || (block.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
    const thumb =
      block.match(/<media:thumbnail[^>]*url="([^"]+)"/i)?.[1] ||
      block.match(/<media:content[^>]*url="([^"]+)"/i)?.[1] ||
      block.match(/<enclosure[^>]*url="([^"]+)"/i)?.[1];
    items.push({
      title: get("title"),
      link,
      description: get("description") || get("content:encoded"),
      pubDate: get("pubDate") || get("dc:date") || new Date().toISOString(),
      thumbnail: thumb,
    });
  }
  return items;
}

// Direct Gemini call (avoids the unreliable AI gateway)
async function callGeminiDirect(model: string, prompt: string) {
  const key = GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY ausente nos secrets");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callOpenAI(key: string, model: string, prompt: string) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "";
}

function buildPrompt(template: string, vars: Record<string, string>) {
  let out = template;
  for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{{${k}}}`, v);
  return out;
}

function parseAiJson(text: string) {
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("JSON não encontrado");
  return JSON.parse(cleaned.slice(start, end + 1));
}

// Auto-publish to WordPress portals via the publish-wp edge function
async function autoPublishArticle(
  supabase: any,
  article: { id: string; title: string; subtitle: string | null; content_html: string; image_url: string | null; category: string },
  feed: any,
) {
  const portalIds: string[] = feed.portal_ids || [];
  if (!portalIds.length) return { published: 0, errors: 0 };

  let published = 0, errors = 0;

  for (const portalId of portalIds) {
    const { data: portal } = await supabase
      .from("portals").select("id, name").eq("id", portalId).maybeSingle();
    if (!portal) { errors++; continue; }

    // Insert publication row (pending)
    const { data: pubRow } = await supabase.from("publications").insert({
      article_id: article.id,
      portal_id: portalId,
      portal_name: portal.name,
      title: article.title,
      subtitle: article.subtitle,
      content_html: article.content_html,
      image_url: article.image_url,
      category: article.category,
      post_status: feed.post_status || "publish",
      status: "pending",
    }).select("id").single();

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/publish-wp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_ROLE}` },
        body: JSON.stringify({
          portal_id: portalId,
          title: article.title,
          subtitle: article.subtitle,
          content_html: article.content_html,
          category: article.category,
          post_status: feed.post_status || "publish",
          image_url: article.image_url,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        published++;
        await supabase.from("publications").update({
          status: "success",
          published_at: new Date().toISOString(),
        }).eq("id", pubRow?.id);
      } else {
        errors++;
        await supabase.from("publications").update({
          status: "error",
          error: (json?.error || "Falha ao publicar").toString().slice(0, 500),
        }).eq("id", pubRow?.id);
      }
    } catch (e) {
      errors++;
      await supabase.from("publications").update({
        status: "error",
        error: (e as Error).message.slice(0, 500),
      }).eq("id", pubRow?.id);
    }
  }
  return { published, errors };
}

// ---------- main ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
  const t0 = Date.now();
  const startedAt = new Date().toISOString();

  // Load settings
  const { data: settingsRows } = await supabase.from("settings").select("*");
  const settings: Record<string, string> = {};
  (settingsRows || []).forEach((r: any) => (settings[r.key] = r.value));

  // Load due active feeds
  const nowIso = new Date().toISOString();
  const { data: feeds, error: feedsErr } = await supabase
    .from("feeds")
    .select("*")
    .eq("active", true)
    .or(`next_run_at.is.null,next_run_at.lte.${nowIso}`);

  if (feedsErr) {
    return new Response(JSON.stringify({ error: feedsErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const details: any[] = [];
  let processed = 0;
  let generated = 0;
  let publishedTotal = 0;
  let errors = 0;

  for (const feed of feeds || []) {
    if (!withinActiveWindow(feed.active_from, feed.active_to)) {
      details.push({ feed: feed.name, skipped: "fora_janela" });
      continue;
    }
    processed++;

    try {
      await supabase.from("collection_logs").insert({
        feed_id: feed.id, feed_name: feed.name, event: "started",
        message: `[cron] Iniciando ${feed.url}`,
      });

      const items = await fetchRss(feed.url);
      const maxAge = (feed.max_age_hours || 24) * 3600 * 1000;
      const now = Date.now();
      const fresh = items
        .filter((it) => {
          const t = new Date(it.pubDate).getTime();
          return isNaN(t) ? true : now - t <= maxAge;
        })
        .slice(0, Math.max(1, feed.items_per_run || 3));

      let collectedCount = 0;
      let publishedCount = 0;
      for (const item of fresh) {
        const { data: existing } = await supabase
          .from("articles").select("id").eq("source_url", item.link).maybeSingle();
        if (existing) {
          await supabase.from("collection_logs").insert({
            feed_id: feed.id, feed_name: feed.name, event: "duplicate",
            message: `Já existe: ${(item.title || "").slice(0, 80)}`,
          });
          continue;
        }

        let title = item.title;
        let subtitle: string | null = null;
        let contentHtml = item.description || item.title;
        let aiProvider: string | null = null;
        let aiModel: string | null = null;

        if (feed.pub_mode === "ai") {
          try {
            const promptTemplate = feed.use_custom_prompt && feed.custom_prompt
              ? feed.custom_prompt
              : (settings.prompt_template || "Pauta: {{pauta}}\nFonte: {{fonte_conteudo1}}");
            const prompt = buildPrompt(promptTemplate, {
              pauta: item.title,
              fonte_conteudo1: `${item.title}\n\n${stripHtml(item.description || "")}\n\nFonte: ${extractDomain(item.link)}`,
              idioma: feed.lang, pais: feed.country, estilo: feed.style,
            });
            let text: string;
            if (feed.ai_provider === "openai") {
              const key = settings.openai_api_key;
              if (!key) throw new Error("Sem chave OpenAI nas settings");
              text = await callOpenAI(key, feed.ai_model, prompt);
            } else {
              text = await callGeminiDirect(feed.ai_model, prompt);
            }
            const parsed = parseAiJson(text);
            title = parsed.title || title;
            subtitle = parsed.subtitle || null;
            contentHtml = parsed.content_html || contentHtml;
            aiProvider = feed.ai_provider;
            aiModel = feed.ai_model;
          } catch (e) {
            await supabase.from("collection_logs").insert({
              feed_id: feed.id, feed_name: feed.name, event: "error",
              message: `IA: ${(e as Error).message}`,
            });
            errors++;
            continue;
          }
        }

        const imageUrl = feed.img_mode === "none" ? null : item.thumbnail || null;
        const category = feed.category || feed.topic || "Geral";
        const { data: inserted, error: insErr } = await supabase.from("articles").insert({
          feed_id: feed.id, feed_name: feed.name,
          source_url: item.link, source_domain: extractDomain(item.link),
          title, subtitle, content_html: contentHtml, image_url: imageUrl,
          category, topic: feed.topic || null,
          lang: feed.lang, country: feed.country,
          ai_provider: aiProvider, ai_model: aiModel,
          pub_mode: feed.pub_mode, status: feed.post_status,
          word_count: countWords(contentHtml),
          published_at: new Date(item.pubDate || Date.now()).toISOString(),
        }).select("id").single();

        if (insErr) {
          errors++;
          await supabase.from("collection_logs").insert({
            feed_id: feed.id, feed_name: feed.name, event: "error",
            message: `Insert: ${insErr.message}`,
          });
          continue;
        }
        collectedCount++;
        generated++;
        await supabase.from("collection_logs").insert({
          feed_id: feed.id, feed_name: feed.name, event: "success",
          message: `[cron] ${title.slice(0, 80)}`, article_id: inserted?.id,
        });

        // ---------- AUTO-PUBLISH ----------
        if (feed.auto_publish && (feed.portal_ids || []).length > 0) {
          const result = await autoPublishArticle(
            supabase,
            {
              id: inserted!.id,
              title,
              subtitle,
              content_html: contentHtml,
              image_url: imageUrl,
              category,
            },
            feed,
          );
          publishedCount += result.published;
          publishedTotal += result.published;
          errors += result.errors;
          await supabase.from("collection_logs").insert({
            feed_id: feed.id, feed_name: feed.name,
            event: result.errors > 0 ? "error" : "success",
            message: `[publish] ${result.published} publicado(s), ${result.errors} erro(s)`,
            article_id: inserted?.id,
          });
        }
      }

      const next = new Date(Date.now() + (feed.interval_minutes || 30) * 60000).toISOString();
      await supabase.from("feeds").update({ last_run_at: nowIso, next_run_at: next }).eq("id", feed.id);
      details.push({ feed: feed.name, collected: collectedCount, published: publishedCount });
    } catch (e) {
      errors++;
      details.push({ feed: feed.name, error: (e as Error).message });
      await supabase.from("collection_logs").insert({
        feed_id: feed.id, feed_name: feed.name, event: "error",
        message: `[cron] ${(e as Error).message}`,
      });
    }
  }

  await supabase.from("cron_logs").insert({
    status: errors > 0 ? "partial" : "success",
    feeds_processed: processed,
    articles_generated: generated,
    articles_published: publishedTotal,
    errors,
    duration_ms: Date.now() - t0,
    details: { startedAt, items: details.slice(0, 100) },
  });

  return new Response(JSON.stringify({ processed, generated, published: publishedTotal, errors }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
