// Collector engine V2 — pipeline RSS/Scrape → Article → IA → Publication por portal
import { supabase } from "@/integrations/supabase/client";

interface FeedRow {
  id: string;
  name: string;
  url: string;
  source_type: string;
  category_filter?: string | null;
  topic?: string | null;
  max_age_hours?: number | null;
  pub_mode: string;
  img_mode: string;
  ai_provider: string;
  ai_model: string;
  style?: string | null;
  lang?: string | null;
  country?: string | null;
  portal_ids?: string[] | null;
  post_status?: string | null;
  interval_minutes?: number | null;
  items_per_run?: number | null;
}

interface FetchedItem {
  title: string;
  link: string;
  pubDate: string;
  description: string;
  imageUrl: string;
  category: string;
}

interface AppSettings {
  gemini_api_key?: string;
  openai_api_key?: string;
  default_ai_provider?: string;
  prompt_template?: string;
  default_lang?: string;
  default_country?: string;
}

const DEFAULT_PROMPT = `(Pauta={{pauta}})
(fonte_conteudo1={{fonte_conteudo1}})
(estilo={{estilo}})
(portal_destino={{portal_name}})

Você é um jornalista expert em SEO, AIO e Google Discover, escrevendo para "{{portal_name}}" no idioma {{idioma}} ({{pais}}).

REGRAS:
- Título 60-80 caracteres, palavra-chave no início
- Subtítulo H2 120-150 caracteres
- Estrutura: H2 introdutório, lead 3 parágrafos curtos, até 4 H3
- Parágrafos 150-250 caracteres
- Use <b> para negritos
- Cite a fonte no primeiro parágrafo
- NÃO use H1 no content_html
- Conteúdo 100% único para este portal

Retorne EXCLUSIVAMENTE JSON:
{
  "title": "...",
  "subtitle": "...",
  "content_html": "<h2>...</h2><p>...</p><h3>...</h3><p>...</p>"
}`;

function fillPrompt(
  tpl: string,
  vars: Record<string, string>,
): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] || "");
}

async function rewriteWithAI(
  source: { title: string; text: string; category: string },
  feed: FeedRow,
  portalName: string,
  settings: AppSettings,
): Promise<{ title: string; subtitle: string; content_html: string }> {
  const tpl = settings.prompt_template || DEFAULT_PROMPT;
  const prompt = fillPrompt(tpl, {
    pauta: source.title,
    fonte_conteudo1: source.text.slice(0, 6000),
    estilo: feed.style || "viral",
    idioma: feed.lang || settings.default_lang || "pt-BR",
    pais: feed.country || settings.default_country || "Brasil",
    portal_name: portalName,
  });

  const provider = feed.ai_provider || settings.default_ai_provider || "gemini";

  if (provider === "gemini") {
    const key = settings.gemini_api_key;
    if (!key) throw new Error("Gemini API key não configurada");
    const model = feed.ai_model || "gemini-2.5-flash-lite";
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
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
    const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return JSON.parse(txt);
  }

  // OpenAI
  const key = settings.openai_api_key;
  if (!key) throw new Error("OpenAI API key não configurada");
  const model = feed.ai_model || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `OpenAI HTTP ${res.status}`);
  return JSON.parse(data?.choices?.[0]?.message?.content || "{}");
}

async function generateImageWithAI(
  title: string,
  settings: AppSettings,
): Promise<string> {
  const key = settings.gemini_api_key;
  if (!key) throw new Error("Gemini API key não configurada");
  const prompt = `Imagem jornalística 16:9, sem texto, representando: ${title}. Estilo fotográfico profissional, alta qualidade.`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"] },
      }),
    },
  );
  const data = await res.json();
  const b64 = data?.candidates?.[0]?.content?.parts?.find(
    (p: any) => p.inlineData,
  )?.inlineData?.data;
  if (!b64) throw new Error("IA não retornou imagem");
  return `data:image/png;base64,${b64}`;
}

type LogRow = {
  feed_id: string;
  feed_name: string;
  event: string;
  message: string;
  metadata?: any;
  article_id?: string | null;
};

export async function runFeedCollection(
  feed: FeedRow,
  settings: AppSettings,
): Promise<{ collected: number; errors: number }> {
  const logs: LogRow[] = [];
  let collected = 0;
  let errors = 0;
  const log = (
    event: string,
    message: string,
    metadata?: any,
    articleId?: string | null,
  ) => {
    logs.push({
      feed_id: feed.id,
      feed_name: feed.name,
      event,
      message,
      metadata: metadata || {},
      article_id: articleId || null,
    });
  };

  try {
    // 1. BUSCAR ITENS via edge function
    const mode = feed.source_type === "scrape" ? "scrape" : "rss";
    const { data: fetchResult, error: fetchError } = await supabase.functions.invoke(
      "fetch-rss",
      { body: { url: feed.url, mode } },
    );
    if (fetchError) throw new Error(fetchError.message);
    if (fetchResult?.error) throw new Error(fetchResult.error);

    const items: FetchedItem[] = fetchResult?.items || [];
    if (items.length === 0) {
      log("no_news", "Nenhum item encontrado");
      await flush(logs);
      return { collected, errors };
    }

    // 2. FILTRAR: idade + categoria + dedup
    const maxAgeMs = (feed.max_age_hours || 24) * 3600 * 1000;
    const now = Date.now();
    const newItems: FetchedItem[] = [];

    for (const item of items) {
      if (item.pubDate) {
        const age = now - new Date(item.pubDate).getTime();
        if (!Number.isNaN(age) && age > maxAgeMs) continue;
      }
      if (feed.category_filter && item.category) {
        if (
          !item.category
            .toLowerCase()
            .includes(feed.category_filter.toLowerCase())
        )
          continue;
      }
      const { data: existing } = await supabase
        .from("articles")
        .select("id")
        .eq("source_url", item.link)
        .maybeSingle();
      if (existing) {
        log("duplicate", `Duplicado: ${item.title}`, { url: item.link });
        continue;
      }
      newItems.push(item);
    }

    if (newItems.length === 0) {
      log("no_news", "Sem novidades");
      await flush(logs);
      return { collected, errors };
    }

    const limit = feed.items_per_run || 5;
    const portalIds = feed.portal_ids || [];

    // Carrega portais uma vez
    const { data: portals } = portalIds.length
      ? await supabase.from("portals").select("id, name").in("id", portalIds)
      : { data: [] as any[] };

    for (const item of newItems.slice(0, limit)) {
      let imageUrl = item.imageUrl;
      let fullText = item.description;

      // 3a. Buscar conteúdo completo
      try {
        const { data: art } = await supabase.functions.invoke("fetch-rss", {
          body: { url: item.link, mode: "article" },
        });
        if (art && !art.error) {
          if (art.text && art.text.length > fullText.length) fullText = art.text;
          if (!imageUrl && art.image) imageUrl = art.image;
        }
      } catch {
        /* ignora */
      }

      // 3b. Imagem
      let finalImage = imageUrl;
      let imageSource: "original" | "ai" | "none" = imageUrl ? "original" : "none";
      if (!finalImage && feed.img_mode === "ai") {
        try {
          finalImage = await generateImageWithAI(item.title, settings);
          imageSource = "ai";
          log("ai_image", `Imagem IA gerada: ${item.title}`);
        } catch (e: any) {
          log("no_image_fallback", `Sem imagem: ${e.message}`);
        }
      } else if (!finalImage) {
        log("no_image_fallback", `Sem imagem disponível: ${item.title}`);
      }

      // 3c. Inserir article
      const sourceDomain = (() => {
        try {
          return new URL(item.link).hostname;
        } catch {
          return "";
        }
      })();

      const { data: article, error: insErr } = await supabase
        .from("articles")
        .insert({
          feed_id: feed.id,
          feed_name: feed.name,
          source_url: item.link,
          source_domain: sourceDomain,
          original_title: item.title,
          original_text: fullText,
          original_image_url: imageUrl || "",
          original_category: item.category || feed.topic || "Geral",
          original_description: item.description || "",
          pub_date: item.pubDate
            ? new Date(item.pubDate).toISOString()
            : new Date().toISOString(),
          final_image_url: finalImage || "",
          image_source: imageSource,
          topic: feed.topic || "",
          collection_status: "collected",
          publish_status: "pending",
          word_count: fullText.split(/\s+/).filter(Boolean).length,
        } as any)
        .select()
        .single();

      if (insErr || !article) {
        errors++;
        log("error", `Erro inserir: ${insErr?.message}`);
        continue;
      }

      collected++;
      log(
        feed.source_type === "scrape" ? "scrape_collected" : "rss_collected",
        `Coletado: ${item.title}`,
        { url: item.link },
        article.id,
      );

      // 3d. Para cada portal, gerar publicação
      let rewriteSuccess = 0;
      for (const portal of portals || []) {
        if (feed.pub_mode === "ai") {
          try {
            const rew = await rewriteWithAI(
              {
                title: item.title,
                text: fullText,
                category: item.category || feed.topic || "Geral",
              },
              feed,
              portal.name,
              settings,
            );

            let pubImage = finalImage;
            if (feed.img_mode === "ai") {
              try {
                pubImage = await generateImageWithAI(rew.title, settings);
              } catch {
                /* mantém */
              }
            }

            await supabase.from("publications").upsert(
              {
                article_id: article.id,
                portal_id: portal.id,
                portal_name: portal.name,
                title: rew.title,
                subtitle: rew.subtitle,
                content_html: rew.content_html,
                image_url: pubImage || "",
                ai_provider: feed.ai_provider,
                ai_model: feed.ai_model,
                status: feed.post_status || "published",
                published_at: new Date().toISOString(),
              } as any,
              { onConflict: "article_id,portal_id" },
            );
            rewriteSuccess++;
            log(
              "ai_rewrite",
              `IA reescreveu para ${portal.name}`,
              {},
              article.id,
            );
            log("published", `Publicado em ${portal.name}`, {}, article.id);
          } catch (e: any) {
            errors++;
            log("error", `IA ${portal.name}: ${e.message}`, {}, article.id);
          }
        } else {
          await supabase.from("publications").upsert(
            {
              article_id: article.id,
              portal_id: portal.id,
              portal_name: portal.name,
              title: item.title,
              content_html: `<p>${fullText.replace(/\n/g, "</p><p>")}</p>`,
              image_url: finalImage || "",
              status: feed.post_status || "published",
              published_at: new Date().toISOString(),
            } as any,
            { onConflict: "article_id,portal_id" },
          );
          log("published", `Publicado original em ${portal.name}`, {}, article.id);
        }
      }

      // Atualiza article
      await supabase
        .from("articles")
        .update({
          collection_status: rewriteSuccess > 0 ? "rewritten" : "collected",
          publish_status: rewriteSuccess > 0 ? "published" : "pending",
          ai_rewritten_at:
            rewriteSuccess > 0 ? new Date().toISOString() : null,
          ai_provider: rewriteSuccess > 0 ? feed.ai_provider : null,
          ai_model: rewriteSuccess > 0 ? feed.ai_model : null,
        } as any)
        .eq("id", article.id);
    }

    // 4. Atualiza next_run
    await supabase
      .from("feeds")
      .update({
        last_run_at: new Date().toISOString(),
        next_run_at: new Date(
          Date.now() + (feed.interval_minutes || 60) * 60 * 1000,
        ).toISOString(),
      } as any)
      .eq("id", feed.id);
  } catch (err: any) {
    errors++;
    log("error", err?.message || String(err));
  }

  await flush(logs);
  return { collected, errors };
}

async function flush(logs: LogRow[]) {
  if (logs.length === 0) return;
  await supabase.from("collection_logs").insert(logs as any);
}

export async function loadSettings(): Promise<AppSettings> {
  const { data } = await supabase.from("settings").select("key, value");
  const obj: AppSettings = {};
  for (const row of data || []) {
    (obj as any)[(row as any).key] = (row as any).value;
  }
  return obj;
}
