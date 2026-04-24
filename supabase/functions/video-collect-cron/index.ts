// Roda a cada 5 minutos via pg_cron.
// Pega fontes de vídeo ativas (`video_feeds`) cujo next_run_at venceu e estão
// na janela horária. Para cada fonte chama o actor Apify apropriado
// (perfil/hashtag/trending), aplica filtros (idade, dedupe, virais) e insere
// linhas em scheduled_videos × portais. Reaproveita o pipeline atual de
// download/legenda/agendamento.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// ---------- helpers ----------
function withinActiveWindow(from: string, to: string) {
  const now = new Date();
  const cur = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const f = (from || "00:00").slice(0, 5);
  const t = (to || "23:59").slice(0, 5);
  if (f <= t) return cur >= f && cur <= t;
  return cur >= f || cur <= t;
}

async function getSetting(supa: any, key: string): Promise<string> {
  const { data } = await supa.from("settings").select("value").eq("key", key).maybeSingle();
  return data?.value || "";
}

function getDefaultActor(platform: "tiktok" | "instagram", sourceType: string) {
  if (platform === "tiktok") return "clockworks/tiktok-scraper";
  if (sourceType === "hashtag") return "apify/instagram-hashtag-scraper";
  return "apify/instagram-scraper";
}

function sanitizeTiktokHandle(raw: string): string {
  let v = (raw || "").trim();
  // Remove protocolo + domínio
  v = v.replace(/^https?:\/\/[^/]+\//i, "");
  // Pega só o primeiro segmento (antes de /, ?, #)
  v = v.split(/[/?#]/)[0];
  // Remove @ inicial
  v = v.replace(/^@/, "");
  return v;
}

function buildApifyInput(
  platform: "tiktok" | "instagram",
  sourceType: "profile" | "hashtag" | "trending" | "category",
  rawValue: string,
  itemsPerRun: number,
) {
  const value = (rawValue || "").trim();
  if (platform === "tiktok") {
    const baseTiktok = {
      excludePinnedPosts: false,
      proxyCountryCode: "None",
      resultsPerPage: itemsPerRun,
      scrapeRelatedVideos: false,
      shouldDownloadAvatars: false,
      shouldDownloadCovers: false,
      shouldDownloadMusicCovers: false,
      shouldDownloadSlideshowImages: false,
      shouldDownloadSubtitles: false,
      shouldDownloadVideos: false,
      profileScrapeSections: ["videos"],
      profileSorting: "latest",
      maxProfilesPerQuery: 10,
    } as Record<string, unknown>;

    if (sourceType === "profile") {
      const handle = sanitizeTiktokHandle(value);
      if (!handle) throw new Error(`Perfil TikTok inválido: "${value}"`);
      return { ...baseTiktok, profiles: [handle] };
    }
    if (sourceType === "hashtag") {
      const tag = value.replace(/^#/, "").split(/[/?#\s]/)[0];
      if (!tag) throw new Error(`Hashtag TikTok inválida: "${value}"`);
      return { ...baseTiktok, hashtags: [tag] };
    }
    if (sourceType === "category") {
      const term = value.replace(/^#/, "").trim();
      if (!term) throw new Error(`Categoria TikTok inválida (informe um termo de busca)`);
      return {
        ...baseTiktok,
        searchQueries: [term],
        searchSection: "/video",
      };
    }
    // trending: o scraper não expõe seção "trending"; usamos searchQueries
    return {
      ...baseTiktok,
      searchQueries: [value || "trending"],
      searchSection: "/video",
    };
  }

  // Instagram
  if (sourceType === "hashtag") {
    return {
      hashtags: [value.replace(/^#/, "")],
      resultsLimit: itemsPerRun,
    };
  }
  // profile (trending não suportado oficialmente)
  let directUrl = value;
  if (!/^https?:\/\//i.test(directUrl)) {
    const handle = directUrl.replace(/^@/, "");
    directUrl = `https://www.instagram.com/${handle}/`;
  }
  return {
    directUrls: [directUrl],
    resultsType: "posts",
    resultsLimit: itemsPerRun,
    addParentData: false,
  };
}

async function runApifyActor(actorId: string, token: string, input: unknown) {
  const id = encodeURIComponent(actorId.replace("/", "~"));
  const res = await fetch(
    `https://api.apify.com/v2/acts/${id}/run-sync-get-dataset-items?token=${token}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) },
  );
  if (!res.ok) throw new Error(`Apify ${actorId} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

const isTokenLimitError = (msg: string) =>
  /402|429|monthly-usage-hard-limit-exceeded|usage-hard-limit|quota|insufficient|payment|user-or-token-not-found|token-not-found|invalid-token|unauthorized|forbidden/i.test(
    msg,
  );

async function runWithTokens(actorId: string, tokens: string[], input: unknown) {
  let lastErr: any;
  for (let i = 0; i < tokens.length; i++) {
    try {
      const r = await runApifyActor(actorId, tokens[i], input);
      if (i > 0) console.log(`[apify] usando token reserva (#${i + 1})`);
      return r;
    } catch (err: any) {
      lastErr = err;
      const msg = err?.message || "";
      if (i < tokens.length - 1 && isTokenLimitError(msg)) {
        console.warn(`[apify] token #${i + 1} falhou: ${msg.slice(0, 120)}`);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

// Normaliza retorno do Apify para um shape comum + metadata rica
type NormalizedItem = {
  url: string;
  caption: string;
  creator: string;
  views: number;
  likes: number;
  publishedAt: number;
  metadata: Record<string, any>;
};

function extractHashtagsFromText(text: string): string[] {
  if (!text) return [];
  const tags = (text.match(/#[\p{L}0-9_]+/gu) || []).map((t) => t.replace(/^#/, ""));
  return Array.from(new Set(tags)).slice(0, 30);
}

function normalizeItems(items: any[], platform: "tiktok" | "instagram"): NormalizedItem[] {
  const out: NormalizedItem[] = [];
  for (const it of items || []) {
    if (platform === "tiktok") {
      const creator = it.authorMeta?.name || it.author?.uniqueId || "";
      const id = it.id || it.itemId || "";
      const url =
        it.webVideoUrl ||
        it.shareUrl ||
        (creator && id ? `https://www.tiktok.com/@${creator}/video/${id}` : "");
      if (!url) continue;
      const caption = it.text || it.desc || "";
      const hashtags = (it.hashtags || [])
        .map((h: any) => (typeof h === "string" ? h : h?.name))
        .filter(Boolean);
      const metadata: Record<string, any> = {
        platform: "tiktok",
        videoId: id || null,
        thumbnail:
          it.videoMeta?.coverUrl ||
          it.videoMeta?.originalCoverUrl ||
          it.covers?.default ||
          it.covers?.origin ||
          null,
        duration: it.videoMeta?.duration ?? it.video?.duration ?? null,
        width: it.videoMeta?.width ?? null,
        height: it.videoMeta?.height ?? null,
        definition: it.videoMeta?.definition ?? null,
        views: Number(it.playCount || it.stats?.playCount || 0),
        likes: Number(it.diggCount || it.stats?.diggCount || 0),
        comments: Number(it.commentCount || it.stats?.commentCount || 0),
        shares: Number(it.shareCount || it.stats?.shareCount || 0),
        collects: Number(it.collectCount || 0),
        hashtags: hashtags.length ? hashtags : extractHashtagsFromText(caption),
        music: {
          name: it.musicMeta?.musicName || null,
          author: it.musicMeta?.musicAuthor || null,
          original: it.musicMeta?.musicOriginal ?? null,
        },
        author: {
          name: creator,
          nickName: it.authorMeta?.nickName || null,
          avatar: it.authorMeta?.avatar || it.authorMeta?.originalAvatarUrl || null,
          verified: it.authorMeta?.verified ?? null,
          fans: it.authorMeta?.fans ?? null,
          following: it.authorMeta?.following ?? null,
          heart: it.authorMeta?.heart ?? null,
          videoCount: it.authorMeta?.video ?? null,
          profileUrl: it.authorMeta?.profileUrl || (creator ? `https://www.tiktok.com/@${creator}` : null),
          signature: it.authorMeta?.signature || null,
        },
        isAd: !!it.isAd,
        isSponsored: !!it.isSponsored,
        isPinned: !!it.isPinned,
        isSlideshow: !!it.isSlideshow,
        locationCreated: it.locationCreated || null,
        textLanguage: it.textLanguage || null,
        createTimeISO: it.createTimeISO || null,
      };
      out.push({
        url,
        caption,
        creator,
        views: metadata.views,
        likes: metadata.likes,
        publishedAt: it.createTimeISO
          ? new Date(it.createTimeISO).getTime()
          : it.createTime
            ? Number(it.createTime) * 1000
            : Date.now(),
        metadata,
      });
    } else {
      const url = it.url || it.postUrl || (it.shortCode ? `https://www.instagram.com/p/${it.shortCode}/` : "");
      if (!url) continue;
      const isVideo = !!(it.videoUrl || it.videoViewCount || it.type === "Video" || it.productType === "clips");
      if (!isVideo) continue;
      const caption = it.caption || it.text || "";
      const creator = it.ownerUsername || it.owner?.username || "";
      const hashtags = (it.hashtags || []).filter(Boolean);
      const metadata: Record<string, any> = {
        platform: "instagram",
        videoId: it.id || it.shortCode || null,
        shortCode: it.shortCode || null,
        thumbnail: it.displayUrl || it.thumbnailUrl || it.thumbnailSrc || null,
        duration: it.videoDuration ?? null,
        width: it.dimensionsWidth ?? null,
        height: it.dimensionsHeight ?? null,
        views: Number(it.videoViewCount || it.videoPlayCount || 0),
        likes: Number(it.likesCount || 0),
        comments: Number(it.commentsCount || 0),
        shares: 0,
        productType: it.productType || it.type || null,
        hashtags: hashtags.length ? hashtags : extractHashtagsFromText(caption),
        music: {
          name: it.musicInfo?.song_name || null,
          author: it.musicInfo?.artist_name || null,
          original: null,
        },
        author: {
          name: creator,
          nickName: it.ownerFullName || it.owner?.full_name || null,
          avatar: it.owner?.profile_pic_url || null,
          verified: it.owner?.is_verified ?? null,
          fans: it.owner?.followers_count ?? null,
          profileUrl: creator ? `https://www.instagram.com/${creator}/` : null,
        },
        isAd: !!it.isSponsored,
      };
      out.push({
        url,
        caption,
        creator,
        views: metadata.views,
        likes: metadata.likes,
        publishedAt: it.timestamp ? new Date(it.timestamp).getTime() : Date.now(),
        metadata,
      });
    }
  }
  return out;
}

// ---------- main ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
  const t0 = Date.now();
  const startedAt = new Date().toISOString();

  // Flag global de habilitação do cron
  const cronEnabled = (await getSetting(supabase, "video_cron_enabled")) !== "false";
  let manual = false;
  try {
    const body = await req.clone().json().catch(() => ({}));
    manual = !!body?.manual;
  } catch (_) { /* ignore */ }
  if (!cronEnabled && !manual) {
    return new Response(JSON.stringify({ skipped: "cron_disabled" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Limite de feeds por execução
  const batchSizeRaw = await getSetting(supabase, "video_cron_batch_size");
  const batchSize = Math.max(1, Math.min(50, Number(batchSizeRaw) || 10));

  // Poda de histórico (logs antigos)
  const historyMaxRaw = await getSetting(supabase, "video_cron_history_max");
  const historyMax = Math.max(50, Number(historyMaxRaw) || 500);
  try {
    const { data: cutoffRow } = await supabase
      .from("video_collection_logs")
      .select("created_at")
      .order("created_at", { ascending: false })
      .range(historyMax, historyMax);
    const cutoff = cutoffRow?.[0]?.created_at;
    if (cutoff) {
      await supabase.from("video_collection_logs").delete().lt("created_at", cutoff);
    }
  } catch (_) { /* não bloqueia o cron */ }

  const tokenPrimary = await getSetting(supabase, "apify_token");
  const tokenBackup = await getSetting(supabase, "apify_token_backup");
  const tokens = [tokenPrimary, tokenBackup].filter(Boolean) as string[];

  const nowIso = new Date().toISOString();
  const { data: feeds, error: feedsErr } = await supabase
    .from("video_feeds")
    .select("*")
    .eq("active", true)
    .or(`next_run_at.is.null,next_run_at.lte.${nowIso}`)
    .limit(batchSize);

  if (feedsErr) {
    return new Response(JSON.stringify({ error: feedsErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const details: any[] = [];
  let processed = 0, queued = 0, errors = 0;

  for (const feed of feeds || []) {
    if (!withinActiveWindow(feed.active_from, feed.active_to)) {
      details.push({ feed: feed.name, skipped: "fora_janela" });
      continue;
    }
    if (!tokens.length) {
      await supabase.from("video_collection_logs").insert({
        video_feed_id: feed.id, feed_name: feed.name, event: "error",
        message: "Configure APIFY_TOKEN em Configurações → Vídeos",
      });
      errors++;
      continue;
    }
    processed++;

    try {
      await supabase.from("video_collection_logs").insert({
        video_feed_id: feed.id, feed_name: feed.name, event: "started",
        message: `[cron] ${feed.platform}/${feed.source_type}: ${feed.source_value}`,
      });

      const platform = (feed.platform || "tiktok") as "tiktok" | "instagram";
      const sourceType = (feed.source_type || "profile") as "profile" | "hashtag" | "trending" | "category";
      // Tipos não suportados no Instagram
      if (platform === "instagram" && (sourceType === "trending" || sourceType === "category")) {
        await supabase.from("video_collection_logs").insert({
          video_feed_id: feed.id, feed_name: feed.name, event: "error",
          message: `${sourceType === "trending" ? "Trending" : "Categoria"} não suportado para Instagram`,
        });
        errors++;
        continue;
      }

      const actorSetting = await getSetting(
        supabase,
        platform === "tiktok" ? "apify_tiktok_actor" : "apify_instagram_actor",
      );
      const actorId = (actorSetting?.trim() || getDefaultActor(platform, sourceType));
      const itemsPerRun = Math.max(1, Math.min(50, feed.items_per_run || 3));
      const apifyInput = buildApifyInput(platform, sourceType, feed.source_value, itemsPerRun);

      const raw = await runWithTokens(actorId, tokens, apifyInput);
      const items = normalizeItems(raw, platform);

      // Idade máxima
      const maxAgeMs = (feed.max_age_hours || 24) * 3600 * 1000;
      const now = Date.now();
      let candidates = items.filter((x) => now - x.publishedAt <= maxAgeMs);

      // Dedupe contra scheduled_videos (URL original)
      const urls = candidates.map((c) => c.url);
      let existingUrls = new Set<string>();
      if (urls.length) {
        const { data: existing } = await supabase
          .from("scheduled_videos").select("url").in("url", urls);
        existingUrls = new Set((existing || []).map((r: any) => r.url));
      }
      const beforeDedupe = candidates.length;
      candidates = candidates.filter((c) => !existingUrls.has(c.url));
      const dedupedOut = beforeDedupe - candidates.length;

      // Filtros virais (apenas quando auto_publish)
      let filteredOut = 0;
      let toQueue = candidates;
      let toPending: typeof candidates = [];
      if (feed.auto_publish) {
        const passes = (c: typeof candidates[0]) => {
          if (feed.filter_min_views != null && c.views < feed.filter_min_views) return false;
          if (feed.filter_min_likes != null && c.likes < feed.filter_min_likes) return false;
          return true;
        };
        toQueue = candidates.filter(passes);
        toPending = candidates.filter((c) => !passes(c));
        filteredOut = toPending.length;

        if (feed.filter_top_n && feed.filter_top_n > 0 && toQueue.length > feed.filter_top_n) {
          toQueue = toQueue
            .slice()
            .sort((a, b) => (b.views + b.likes * 10) - (a.views + a.likes * 10))
            .slice(0, feed.filter_top_n);
          // Os que não passaram no Top N voltam como pending
          const kept = new Set(toQueue.map((x) => x.url));
          toPending = [...toPending, ...candidates.filter((c) => passes(c) && !kept.has(c.url))];
          filteredOut = toPending.length;
        }
      } else {
        toQueue = []; // sem auto: tudo fica pending para aprovação
        toPending = candidates;
      }

      // Limita pelo items_per_run final
      toQueue = toQueue.slice(0, itemsPerRun);

      const portalIds: string[] = (feed.portal_ids || []).length ? feed.portal_ids : [null as any];
      const targets = feed.targets || ["Instagram", "TikTok"];
      const captionBase = [
        (feed.caption_prompt || "").trim(),
        (feed.caption_cta || "").trim(),
        (feed.caption_credits || "").trim() ? `🎥 Créditos: ${feed.caption_credits.trim()}` : "",
        (feed.caption_hashtags || "").trim(),
      ].filter(Boolean).join("\n\n");

      let inserted = 0;
      const insertRows = (rows: any[]) =>
        rows.length ? supabase.from("scheduled_videos").insert(rows) : Promise.resolve({ error: null });

      const queueRows: any[] = [];
      const pendingRows: any[] = [];
      const buildTitle = (c: NormalizedItem) => {
        const raw = (c.caption || "").replace(/\s+/g, " ").trim();
        if (!raw) return c.creator ? `Vídeo de @${c.creator}` : "Vídeo";
        return raw.length > 90 ? raw.slice(0, 87) + "…" : raw;
      };
      for (const c of toQueue) {
        for (const pid of portalIds) {
          queueRows.push({
            portal_id: pid, url: c.url, title: buildTitle(c),
            caption: captionBase || c.caption || null,
            creator: c.creator || null, targets, status: "queued",
            queued_at: new Date().toISOString(), video_feed_id: feed.id,
            metadata: c.metadata || null,
          });
        }
      }
      for (const c of toPending) {
        for (const pid of portalIds) {
          pendingRows.push({
            portal_id: pid, url: c.url, title: buildTitle(c),
            caption: captionBase || c.caption || null,
            creator: c.creator || null, targets, status: "pending",
            video_feed_id: feed.id,
            metadata: c.metadata || null,
          });
        }
      }

      const { error: e1 } = await insertRows(queueRows);
      const { error: e2 } = await insertRows(pendingRows);
      if (e1) console.error("queue insert", e1);
      if (e2) console.error("pending insert", e2);
      inserted = queueRows.length + pendingRows.length;
      queued += queueRows.length;

      // Dispara worker se houver algo na fila
      if (queueRows.length > 0) {
        fetch(`${SUPABASE_URL}/functions/v1/video-queue-worker`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_ROLE}` },
          body: JSON.stringify({}),
        }).catch(() => {});
      }

      const next = new Date(Date.now() + (feed.interval_minutes || 60) * 60000).toISOString();
      await supabase.from("video_feeds").update({ last_run_at: nowIso, next_run_at: next }).eq("id", feed.id);

      let event = "success";
      let message = `[cron] ${queueRows.length} na fila, ${pendingRows.length} pendentes (dedupe ${dedupedOut}, filtrados ${filteredOut})`;
      if (inserted === 0) {
        event = "no_news";
        message = `Nada novo (dedupe ${dedupedOut}, filtrados ${filteredOut})`;
      }
      await supabase.from("video_collection_logs").insert({
        video_feed_id: feed.id, feed_name: feed.name, event, message,
        metadata: { dedupe: dedupedOut, filtered: filteredOut, queue: queueRows.length, pending: pendingRows.length },
      });
      details.push({ feed: feed.name, queue: queueRows.length, pending: pendingRows.length });
    } catch (e) {
      errors++;
      const msg = (e as Error).message;
      details.push({ feed: feed.name, error: msg });
      await supabase.from("video_collection_logs").insert({
        video_feed_id: feed.id, feed_name: feed.name, event: "error",
        message: `[cron] ${msg.slice(0, 400)}`,
      });
      // Avança next_run_at mesmo em erro para não ficar preso
      const next = new Date(Date.now() + (feed.interval_minutes || 60) * 60000).toISOString();
      await supabase.from("video_feeds").update({ last_run_at: nowIso, next_run_at: next }).eq("id", feed.id);
    }
  }

  return new Response(
    JSON.stringify({ processed, queued, errors, durationMs: Date.now() - t0, startedAt, details }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
