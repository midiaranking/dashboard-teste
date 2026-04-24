import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function parseRssItems(xml: string) {
  const items: Array<{ title: string; link: string; description: string; pubDate: string; imageUrl: string }> = [];
  const itemRegex = /<(?:item|entry)[\s>]([\s\S]*?)<\/(?:item|entry)>/gi;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const getTag = (tag: string): string => {
      const cdataRe = new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, "i");
      const cdataMatch = block.match(cdataRe);
      if (cdataMatch) return cdataMatch[1].trim();
      const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
      const m = block.match(re);
      return m ? m[1].trim() : "";
    };
    let link = getTag("link");
    if (!link) {
      const linkHref = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (linkHref) link = linkHref[1];
    }
    let imageUrl = "";
    const enc = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
    if (enc) imageUrl = enc[1];
    if (!imageUrl) { const mt = block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i); if (mt) imageUrl = mt[1]; }
    if (!imageUrl) { const mc = block.match(/<media:content[^>]+url=["']([^"']+)["']/i); if (mc) imageUrl = mc[1]; }
    const title = getTag("title");
    const description = getTag("description") || getTag("summary") || getTag("content:encoded") || "";
    const pubDate = getTag("pubDate") || getTag("published") || getTag("updated") || "";
    if (title && link) items.push({ title, link, description, pubDate, imageUrl });
  }
  return items;
}

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "mc_cid", "mc_eid"].forEach(p => u.searchParams.delete(p));
    return `${u.origin}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch { return url.replace(/\/+$/, ""); }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

async function rewriteWithAI(item: { title: string; description: string; fullText: string }, feed: any) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not set");

  const idioma = feed.idioma || "pt-BR";
  const pais = feed.pais || "Brasil";
  const keyword = feed.keyword || "";
  const estilo = "conteudo_viral_padrao";
  const sourceContent = item.fullText || item.description || item.title;

  const prompt = `(Pauta=${item.title})
(fonte_conteudo1=${sourceContent.slice(0, 6000)})
(tipo=${estilo})
(estilo=${estilo})
(palavra-chave-alvo:${keyword})

## IMPORTANTE — NÃO ESCREVA CÓDIGOS DE IDIOMA
- Não escreva "pt-BR", "en-US" ou similares em NENHUMA parte da resposta.
- Comece SEMPRE o título diretamente com o conteúdo.

## Você é um jornalista que escreve notícias no idioma ${idioma} do país ${pais} com base em fontes recebidas. Produza uma matéria original e fácil de entender, especialista em rankear no Google Discover.

## Para a pauta acima, elabore um título de cauda longa altamente chamativo e otimizado para SEO.

## Com base nas fontes, escreva uma notícia original com cerca da mesma quantidade de palavras do fonte_conteudo1, estruturada em título h1, subtítulo h2 e até 4 subtítulos h3.

## Comece o conteúdo com um h2 (~150 caracteres), depois uma lead de 3 parágrafos curtos introduzindo o conteúdo.

## Cite as fontes atribuindo corretamente a origem. Exemplo: "conforme informação divulgada pelo ${feed.source_brand || 'fonte'}".

## Utilize a palavra-chave-alvo no título, no subtítulo e distribuída ao longo do texto. Use negritos com <b> em palavras importantes.

## Parágrafos curtos, ~150 a 250 caracteres cada. Use vírgulas em vez de travessões.

## Nunca coloque <h1> dentro do content_html.

## RESPOSTA (JSON):
{"title": "...", "subtitle": "...", "content_html": "<p>...</p>"}`;

  const provider = feed.ai_provider || "gemini";
  const model = provider === "openai"
    ? (feed.ai_model || "gpt-5-mini")
    : (feed.ai_model || "gemini-2.5-flash-lite");

  const modelMap: Record<string, string> = {
    "gemini-2.5-flash-lite": "google/gemini-2.5-flash-lite",
    "gemini-2.5-flash": "google/gemini-2.5-flash",
    "gemini-2.5-pro": "google/gemini-2.5-pro",
    "gpt-5-mini": "openai/gpt-5-mini",
    "gpt-5": "openai/gpt-5",
    "gpt-5-nano": "openai/gpt-5-nano",
  };

  const fullModel = modelMap[model] || `google/${model}`;

  const aiRes = await fetch("https://ai-gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": Deno.env.get("SUPABASE_URL") || "",
      "X-Title": "MAA Cron Collector",
    },
    body: JSON.stringify({
      model: fullModel,
      messages: [
        { role: "system", content: "Você é um redator jornalístico e sempre responde em JSON válido. Retorne apenas {\"title\",\"subtitle\",\"content_html\"}. Escreva com clareza, factualidade e boa legibilidade." },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 4000,
    }),
  });

  if (!aiRes.ok) throw new Error(`AI error: ${aiRes.status}`);
  const aiData = await aiRes.json();
  let raw = aiData.choices?.[0]?.message?.content || "";
  raw = raw.replace(/```json\s*/g, "").replace(/```/g, "").trim();
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("No JSON in AI response");
  return JSON.parse(jsonMatch[0]);
}

async function publishToWP(portal: any, article: any, category: string, imageUrl: string) {
  let baseUrl = portal.wp_url.replace(/\/+$/, "").replace(/\/wp-admin\/?$/, "");
  const credentials = btoa(`${portal.wp_user}:${portal.wp_app_password}`);
  const headers = { "Authorization": `Basic ${credentials}`, "Content-Type": "application/json" };

  let wpCatIds: number[] = [];
  if (category) {
    try {
      const catRes = await fetch(`${baseUrl}/wp-json/wp/v2/categories?search=${encodeURIComponent(category)}&per_page=1`, { headers });
      if (catRes.ok) {
        const cats = await catRes.json();
        if (cats.length > 0) wpCatIds = [cats[0].id];
        else {
          const cr = await fetch(`${baseUrl}/wp-json/wp/v2/categories`, { method: "POST", headers, body: JSON.stringify({ name: category }) });
          if (cr.ok) wpCatIds = [(await cr.json()).id];
        }
      }
    } catch (_) {}
  }

  let featuredMedia: number | undefined;
  if (imageUrl) {
    try {
      const imgRes = await fetch(imageUrl);
      if (imgRes.ok) {
        const blob = await imgRes.blob();
        const upRes = await fetch(`${baseUrl}/wp-json/wp/v2/media`, {
          method: "POST",
          headers: {
            "Authorization": `Basic ${credentials}`,
            "Content-Disposition": `attachment; filename="maa-${Date.now()}.jpg"`,
            "Content-Type": blob.type || "image/jpeg",
          },
          body: blob,
        });
        if (upRes.ok) featuredMedia = (await upRes.json()).id;
      }
    } catch (_) {}
  }

  let fullContent = article.content_html;
  if (article.subtitle) fullContent = `<h2>${article.subtitle}</h2>\n${fullContent}`;

  const postBody: Record<string, unknown> = {
    title: article.title,
    content: fullContent,
    status: portal._post_status || "draft",
  };
  if (wpCatIds.length > 0) postBody.categories = wpCatIds;
  if (featuredMedia) postBody.featured_media = featuredMedia;

  const postRes = await fetch(`${baseUrl}/wp-json/wp/v2/posts`, { method: "POST", headers, body: JSON.stringify(postBody) });
  if (!postRes.ok) throw new Error(`WP publish error: ${postRes.status}`);
  return await postRes.json();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: feeds, error: feedsErr } = await sb
      .from("feeds_rss")
      .select("*")
      .eq("is_active", true)
      .order("last_fetched_at", { ascending: true, nullsFirst: true });

    if (feedsErr) throw feedsErr;
    if (!feeds || feeds.length === 0) {
      await sb.from("cron_logs").insert({
        feeds_processed: 0, articles_generated: 0, articles_published: 0,
        errors: 0, duration_ms: Date.now() - startTime,
        status: "success", details: [{ message: "Nenhum feed ativo" }],
      });
      return new Response(
        JSON.stringify({ success: true, message: "Nenhum feed ativo.", processed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: existingNews } = await sb.from("news").select("source_url").not("source_url", "is", null);
    const existingUrls = new Set((existingNews || []).map((n: any) => normalizeUrl(n.source_url)));

    const { data: portals } = await sb.from("portals").select("*").not("wp_url", "is", null);
    const portalMap = new Map((portals || []).map((p: any) => [p.id, p]));

    const results: any[] = [];
    let totalGenerated = 0;
    let totalPublished = 0;
    let totalErrors = 0;

    for (const feed of feeds) {
      try {
        const feedRes = await fetch(feed.url, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; MAABot/1.0)" },
          signal: AbortSignal.timeout(15000),
        });
        if (!feedRes.ok) {
          results.push({ feed: feed.name, error: `HTTP ${feedRes.status}` });
          totalErrors++;
          continue;
        }

        const xml = await feedRes.text();
        const allItems = parseRssItems(xml);
        const itemsPerRun = feed.items_per_run || 3;

        const newItems = allItems
          .filter(item => !existingUrls.has(normalizeUrl(item.link)))
          .slice(0, itemsPerRun);

        if (newItems.length === 0) {
          results.push({ feed: feed.name, new_items: 0, message: "Sem itens novos" });
          await sb.from("feeds_rss").update({ last_fetched_at: new Date().toISOString() }).eq("id", feed.id);
          continue;
        }

        let articlesGenerated = 0;

        for (const item of newItems) {
          try {
            const fullText = stripHtml(item.description).slice(0, 8000);

            const article = await rewriteWithAI(
              { title: item.title, description: stripHtml(item.description), fullText },
              feed
            );

            await sb.from("news").insert({
              title: article.title,
              subtitle: article.subtitle,
              content: article.content_html,
              original_content: item.description,
              source_url: item.link,
              category: feed.category || "geral",
              image_url: item.imageUrl || null,
              feed_id: feed.id,
              portal_id: feed.portal_id,
              rewrite_status: "done",
            });

            existingUrls.add(normalizeUrl(item.link));
            articlesGenerated++;
            totalGenerated++;

            const portal = feed.portal_id ? portalMap.get(feed.portal_id) : null;
            if (portal && portal.wp_url && portal.wp_user && portal.wp_app_password) {
              try {
                portal._post_status = feed.post_status || "draft";
                const wpPost = await publishToWP(portal, article, feed.category, item.imageUrl || "");
                results.push({ feed: feed.name, item: item.title, wp_post_id: wpPost.id, wp_url: wpPost.link });
                totalPublished++;
              } catch (wpErr) {
                results.push({ feed: feed.name, item: item.title, wp_error: wpErr.message });
                totalErrors++;
              }
            } else {
              results.push({ feed: feed.name, item: item.title, saved: true, no_wp: true });
            }
          } catch (itemErr) {
            results.push({ feed: feed.name, item: item.title, error: itemErr.message });
            totalErrors++;
          }
        }

        await sb.from("feeds_rss").update({
          last_fetched_at: new Date().toISOString(),
          articles_generated: (feed.articles_generated || 0) + articlesGenerated,
        }).eq("id", feed.id);

        await new Promise(r => setTimeout(r, 2000));
      } catch (feedErr) {
        results.push({ feed: feed.name, error: feedErr.message });
        totalErrors++;
      }
    }

    const duration = Date.now() - startTime;

    // Save cron log
    await sb.from("cron_logs").insert({
      feeds_processed: feeds.length,
      articles_generated: totalGenerated,
      articles_published: totalPublished,
      errors: totalErrors,
      duration_ms: duration,
      status: totalErrors > 0 && totalGenerated === 0 ? "error" : "success",
      details: results,
    });

    return new Response(
      JSON.stringify({ success: true, feeds_processed: feeds.length, articles_generated: totalGenerated, articles_published: totalPublished, errors: totalErrors, duration_ms: duration, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error("cron-collector error:", error);

    try {
      const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      await sb.from("cron_logs").insert({
        feeds_processed: 0, articles_generated: 0, articles_published: 0,
        errors: 1, duration_ms: duration, status: "error",
        details: [{ error: error.message }],
      });
    } catch (_) {}

    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
