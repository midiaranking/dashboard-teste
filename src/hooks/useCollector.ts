import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Feed, AppSettings, Article } from "@/types/maa";
import { fetchRss, extractDomain, countWords, stripHtml } from "@/lib/rss";
import { buildPrompt, parseAiJson } from "@/lib/aiPrompt";
import { callGemini, callOpenAI } from "@/lib/aiProviders";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

async function log(
  feed: Feed | null,
  event: "started" | "success" | "error" | "duplicate" | "no_news",
  message: string,
  articleId?: string,
) {
  await supabase.from("collection_logs").insert({
    feed_id: feed?.id ?? null,
    feed_name: feed?.name ?? null,
    event,
    message,
    article_id: articleId ?? null,
  });
}

function withinActiveWindow(feed: Feed): boolean {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const cur = `${hh}:${mm}`;
  const from = feed.active_from.slice(0, 5);
  const to = feed.active_to.slice(0, 5);
  if (from <= to) return cur >= from && cur <= to;
  return cur >= from || cur <= to;
}

export function useCollector() {
  const qc = useQueryClient();

  const collectFeed = useCallback(
    async (feed: Feed, settings: AppSettings, opts?: { ignoreWindow?: boolean }) => {
      if (!opts?.ignoreWindow && !withinActiveWindow(feed)) {
        await log(feed, "no_news", "Fora da janela ativa");
        return { collected: 0, skipped: 0 };
      }

      // Pré-checagem: chave IA configurada?
      if (feed.pub_mode === "ai") {
        const key = feed.ai_provider === "gemini" ? settings.gemini_api_key : settings.openai_api_key;
        if (!key) {
          const msg = `Chave de API ${feed.ai_provider} não configurada. Vá em Configurações.`;
          await log(feed, "error", msg);
          toast.error(msg);
          return { collected: 0, skipped: 0 };
        }
      }

      await log(feed, "started", `Iniciando coleta de ${feed.url}`);

      let items;
      try {
        items = await fetchRss(feed.url);
      } catch (e: any) {
        await log(feed, "error", `RSS falhou: ${e.message}`);
        toast.error(`${feed.name}: ${e.message}`);
        return { collected: 0, skipped: 0 };
      }

      const maxAge = feed.max_age_hours * 60 * 60 * 1000;
      const now = Date.now();
      const fresh = items.filter((it) => {
        const t = new Date(it.pubDate).getTime();
        if (isNaN(t)) return true;
        return now - t <= maxAge;
      }).slice(0, Math.max(1, feed.items_per_run || 3));

      if (fresh.length === 0) {
        await log(feed, "no_news", `Nenhum item dentro da janela de ${feed.max_age_hours}h`);
        return { collected: 0, skipped: 0 };
      }

      let collected = 0;
      let skipped = 0;

      for (const item of fresh) {
        const { data: existing } = await supabase
          .from("articles")
          .select("id")
          .eq("source_url", item.link)
          .maybeSingle();
        if (existing) {
          skipped++;
          await log(feed, "duplicate", `Já existe: ${item.title.slice(0, 80)}`);
          continue;
        }

        let title = item.title;
        let subtitle: string | null = null;
        let contentHtml = item.description || item.title;
        let aiProvider: string | null = null;
        let aiModel: string | null = null;

        if (feed.pub_mode === "ai") {
          const provider = feed.ai_provider;
          const model = feed.ai_model;
          const key = provider === "gemini" ? settings.gemini_api_key : settings.openai_api_key;
          if (!key) {
            await log(feed, "error", `Chave de API ${provider} não configurada`);
            toast.error(`Configure a chave ${provider} em Configurações`);
            continue;
          }
          try {
            const prompt = buildPrompt(settings.prompt_template, {
              pauta: item.title,
              fonte_conteudo1: `${item.title}\n\n${stripHtml(item.description || "")}\n\nFonte: ${extractDomain(item.link)}`,
              idioma: feed.lang,
              pais: feed.country,
              estilo: feed.style,
            });
            const text =
              provider === "gemini" ? await callGemini(key, model, prompt) : await callOpenAI(key, model, prompt);
            const parsed = parseAiJson(text);
            title = parsed.title || title;
            subtitle = parsed.subtitle || null;
            contentHtml = parsed.content_html || contentHtml;
            aiProvider = provider;
            aiModel = model;
          } catch (e: any) {
            await log(feed, "error", `IA falhou: ${e.message}`);
            continue;
          }
        }

        const imageUrl =
          feed.img_mode === "none" ? null : item.thumbnail || item.enclosure?.link || null;

        const article: Partial<Article> = {
          feed_id: feed.id,
          feed_name: feed.name,
          source_url: item.link,
          source_domain: extractDomain(item.link),
          title,
          subtitle,
          content_html: contentHtml,
          image_url: imageUrl,
          category: feed.topic || "Geral",
          topic: feed.topic || null,
          lang: feed.lang,
          country: feed.country,
          ai_provider: aiProvider,
          ai_model: aiModel,
          pub_mode: feed.pub_mode,
          status: feed.post_status,
          word_count: countWords(contentHtml),
          published_at: new Date(item.pubDate || Date.now()).toISOString(),
        };

        const { data: inserted, error } = await supabase.from("articles").insert(article as any).select("id").single();
        if (error) {
          await log(feed, "error", `Insert falhou: ${error.message}`);
          continue;
        }
        collected++;
        await log(feed, "success", `Salvo: ${title.slice(0, 80)}`, inserted?.id);
      }

      const next = new Date(Date.now() + feed.interval_minutes * 60 * 1000).toISOString();
      await supabase.from("feeds").update({ last_run_at: new Date().toISOString(), next_run_at: next }).eq("id", feed.id);

      qc.invalidateQueries({ queryKey: ["maa-articles"] });
      qc.invalidateQueries({ queryKey: ["maa-logs"] });
      qc.invalidateQueries({ queryKey: ["maa-feeds"] });

      return { collected, skipped };
    },
    [qc],
  );

  return { collectFeed };
}

export function useCollectorScheduler(feeds: Feed[] | undefined, settings: AppSettings | undefined) {
  const { collectFeed } = useCollector();
  const running = useRef(false);

  useEffect(() => {
    if (!feeds || !settings) return;
    const tick = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const now = Date.now();
        const due = feeds.filter(
          (f) => f.active && (!f.next_run_at || new Date(f.next_run_at).getTime() <= now),
        );
        for (const f of due) {
          await collectFeed(f, settings);
        }
      } finally {
        running.current = false;
      }
    };
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [feeds, settings, collectFeed]);
}
