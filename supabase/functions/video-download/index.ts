// Fila de downloads de vídeo: enqueue rápido + processamento em background.
// Modo "enqueue": só insere a linha como queued e retorna na hora.
// Modo "process": pega 1 vídeo da fila (ou um id específico) e baixa via Apify+Gemini.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") || "";

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"];
const geminiUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

async function getSetting(supa: any, key: string): Promise<string> {
  const { data } = await supa.from("settings").select("value").eq("key", key).maybeSingle();
  return data?.value || "";
}

function getDefaultActor(platform: "tiktok" | "instagram") {
  return platform === "tiktok" ? "clockworks/tiktok-scraper" : "apify/instagram-scraper";
}

function normalizeActorId(rawValue: string | null | undefined, platform: "tiktok" | "instagram") {
  const fallback = getDefaultActor(platform);
  const value = rawValue?.trim();
  if (!value) return fallback;

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      const actsMatch = url.pathname.match(/\/acts\/([^/]+)/i);
      if (actsMatch?.[1]) {
        return decodeURIComponent(actsMatch[1]).replace(/~/g, "/");
      }
      const path = url.pathname.replace(/^\/+|\/+$/g, "");
      const segments = path.split("/");
      if (url.hostname.includes("apify.com") && segments.length >= 2) {
        return `${segments[0]}/${segments[1]}`;
      }
    } catch {
      return fallback;
    }
  }

  return value
    .replace(/^acts\//i, "")
    .replace(/\/run-sync-get-dataset-items.*$/i, "")
    .replace(/~/g, "/");
}

function detectPlatform(url: string): "tiktok" | "instagram" | null {
  if (/tiktok\.com/i.test(url)) return "tiktok";
  if (/instagram\.com/i.test(url)) return "instagram";
  return null;
}

async function runApifyActor(actorId: string, token: string, input: unknown) {
  const id = encodeURIComponent(actorId.replace("/", "~"));
  const res = await fetch(
    `https://api.apify.com/v2/acts/${id}/run-sync-get-dataset-items?token=${token}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }
  );
  if (!res.ok) throw new Error(`Apify ${actorId} ${res.status}: ${await res.text()}`);
  return res.json();
}

function pickVideoUrl(items: any[], platform: string): { videoUrl?: string; caption?: string; creator?: string; thumb?: string } {
  if (!items?.length) return {};
  const it = items[0];
  if (platform === "tiktok") {
    const videoUrl =
      it.videoUrl ||
      it.mediaUrls?.[0] ||
      it.video?.downloadAddr ||
      it.video?.playAddr ||
      it.downloadAddr ||
      it.playAddr ||
      it.videoMeta?.downloadAddr ||
      it.videoMeta?.playAddr ||
      it.videoMeta?.originalDownloadAddr ||
      it.videoApiUrlNoWaterMark ||
      it.videoApiUrl;
    return {
      videoUrl,
      caption: it.text || it.desc,
      creator: it.authorMeta?.name || it.author?.uniqueId,
      thumb: it.videoMeta?.coverUrl || it.video?.cover,
    };
  }
  const videoUrl =
    it.videoUrl ||
    it.video_url ||
    it.videoUrlBackup ||
    it.video?.url ||
    it.videoVariants?.[0]?.url ||
    it.media?.[0]?.videoUrl ||
    it.childPosts?.[0]?.videoUrl;
  return {
    videoUrl,
    caption: it.caption || it.text,
    creator: it.ownerUsername || it.owner?.username,
    thumb: it.displayUrl || it.thumbnailUrl,
  };
}

async function generateCaption(
  originalCaption: string,
  creator: string,
): Promise<{ title: string; caption: string }> {
  if (!GEMINI_KEY) {
    return { title: (originalCaption || "").slice(0, 80), caption: originalCaption || "" };
  }

  const prompt = `Você é um estrategista de conteúdo especializado em crescimento viral para TikTok e Instagram, com foco em maximizar retenção e comentários.

Sua tarefa é analisar o vídeo e criar uma legenda altamente otimizada.

Legenda original:
${(originalCaption || "").slice(0, 500)}

Perfil de origem do vídeo (para créditos obrigatórios):
@${creator || "desconhecido"}

📏 ESTRUTURA OBRIGATÓRIA

TÍTULO (máx. 4 palavras)

(linha em branco)

HOOK (1 linha, máx. 12 palavras)

PERGUNTA (1 linha, máx. 12 palavras)

(linha em branco)

🎥 Créditos: @${creator || "desconhecido"}

(linha em branco)

HASHTAGS (3 a 6 no máximo)

⚠️ SAÍDA FINAL
- Retorne APENAS o texto final
- NÃO explique nada
- NÃO use aspas
- NÃO quebre o formato`;

  const parts: any[] = [{ text: prompt }];
  const maxTries = (model: string) => (model === GEMINI_MODELS[0] ? 6 : 3);
  const WAIT_MS = 8_000;

  for (const model of GEMINI_MODELS) {
    let overloaded = false;
    for (let i = 1; i <= maxTries(model); i++) {
      try {
        const geminiRes = await fetch(`${geminiUrl(model)}?key=${GEMINI_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.8, maxOutputTokens: 2048 },
          }),
          signal: AbortSignal.timeout(60_000),
        });

        if (geminiRes.status === 503 || geminiRes.status === 429) {
          overloaded = true;
          if (i < maxTries(model)) {
            await new Promise((r) => setTimeout(r, WAIT_MS));
            continue;
          }
          break;
        }

        if (!geminiRes.ok) {
          const txt = await geminiRes.text();
          throw new Error(`Gemini erro ${geminiRes.status}: ${txt.slice(0, 200)}`);
        }

        const data = await geminiRes.json();
        const raw: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const clean = raw
          .replace(/^```[a-z]*\n?/gm, "")
          .replace(/^```$/gm, "")
          .replace(/^\s*\(linha em branco\)\s*$/gim, "")
          .replace(/^\s*(?:TÍTULO|TITULO|LEGENDA|HOOK|PERGUNTA|HASHTAGS)\s*(?:\([^)]*\))?\s*[:\-–]?\s*$/gim, "")
          .replace(/^(\s*)(?:HOOK|PERGUNTA|HASHTAGS)\s*(?:\([^)]*\))?\s*[:\-–]\s+/gim, "$1")
          .replace(/\n{3,}/g, "\n\n")
          .trim();

        const allLines = clean.split("\n");
        const firstNonEmpty = allLines.findIndex((l) => l.trim().length > 0);
        const title = (allLines[firstNonEmpty] || "").trim().slice(0, 80);
        const caption = allLines.slice(firstNonEmpty + 1).join("\n").replace(/^\n+/, "").slice(0, 2000);
        return { title, caption };
      } catch (err: any) {
        if (i === maxTries(model)) {
          if (overloaded) break;
          throw err;
        }
        await new Promise((r) => setTimeout(r, WAIT_MS));
      }
    }
  }

  return { title: (originalCaption || "").slice(0, 80), caption: originalCaption || "" };
}

async function processVideo(supa: any, video: any) {
  const url: string = video.url;
  const platform = detectPlatform(url);
  if (!platform) throw new Error("URL deve ser TikTok ou Instagram");

  // 🔁 Reaproveita download/legenda de uma linha "irmã" com a mesma URL original
  // já processada — economiza Apify e Gemini quando o usuário escolheu vários portais.
  const { data: sibling } = await supa
    .from("scheduled_videos")
    .select("id, url, title, caption, creator")
    .eq("url", url)
    .neq("id", video.id)
    .in("status", ["ready", "scheduled", "sent"])
    .limit(1)
    .maybeSingle();

  // Heurística: se a linha irmã já tem URL trocada (storage do Supabase),
  // significa que o download e a legenda já foram feitos.
  if (sibling && sibling.url && sibling.url.includes("/storage/v1/object/")) {
    const userCaption: string | null = video.caption;
    await supa
      .from("scheduled_videos")
      .update({
        status: "ready",
        title: sibling.title,
        caption: userCaption || sibling.caption,
        creator: sibling.creator,
        url: sibling.url,
        error_message: null,
      })
      .eq("id", video.id);
    console.log(`[reuse] vídeo ${video.id} reaproveitou download/legenda de ${sibling.id}`);
    return { id: video.id, video_url: sibling.url, caption: sibling.caption, title: sibling.title, reused: true };
  }

  const tokenPrimary = await getSetting(supa, "apify_token");
  const tokenBackup = await getSetting(supa, "apify_token_backup");
  if (!tokenPrimary) throw new Error("Configure APIFY_TOKEN em Configurações → Vídeos");
  const tokens = [tokenPrimary, tokenBackup].filter(Boolean) as string[];
  const actorSetting = await getSetting(
    supa,
    platform === "tiktok" ? "apify_tiktok_actor" : "apify_instagram_actor"
  );
  const actorId = normalizeActorId(actorSetting, platform);
  const fallbackActor = getDefaultActor(platform);

  const input = platform === "tiktok"
    ? { postURLs: [url], resultsPerPage: 1, shouldDownloadVideos: true, shouldDownloadCovers: false, shouldDownloadSubtitles: false }
    : { directUrls: [url], resultsLimit: 1, addParentData: false, resultsType: "details" };

  // Erros que indicam quota/limite/auth → tentar token de reserva
  const isTokenLimitError = (msg: string) =>
    /402|429|monthly-usage-hard-limit-exceeded|usage-hard-limit|quota|insufficient|payment|user-or-token-not-found|token-not-found|invalid-token|unauthorized|forbidden/i.test(msg);

  async function runWithFallback(actor: string): Promise<any> {
    let lastErr: any;
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      try {
        const result = await runApifyActor(actor, t, input);
        if (i > 0) console.log(`[apify] usando token de reserva (#${i + 1})`);
        return result;
      } catch (err: any) {
        lastErr = err;
        const msg = err?.message || "";
        if (i < tokens.length - 1 && isTokenLimitError(msg)) {
          console.warn(`[apify] token #${i + 1} falhou (${msg.slice(0, 120)}). Tentando reserva...`);
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  let items;
  try {
    items = await runWithFallback(actorId);
  } catch (error: any) {
    if (actorId !== fallbackActor && /record-not-found/i.test(error?.message || "")) {
      items = await runWithFallback(fallbackActor);
    } else {
      throw error;
    }
  }

  const meta = pickVideoUrl(items, platform);
  if (!meta.videoUrl) {
    const sample = JSON.stringify(items?.[0] || {}).slice(0, 400);
    throw new Error(`Apify não retornou videoUrl. Resposta: ${sample}`);
  }

  const vidRes = await fetch(meta.videoUrl);
  if (!vidRes.ok) throw new Error(`Download falhou ${vidRes.status}`);
  const arrayBuf = await vidRes.arrayBuffer();
  const buf = new Uint8Array(arrayBuf);
  const mime = (vidRes.headers.get("content-type") || "video/mp4").split(";")[0].trim();
  const path = `${video.id}.mp4`;
  const { error: upErr } = await supa.storage
    .from("video-reposts")
    .upload(path, buf, { contentType: mime, upsert: true });
  if (upErr) throw upErr;
  const { data: pub } = supa.storage.from("video-reposts").getPublicUrl(path);

  const userCaption: string | null = video.caption;
  let finalCaption = userCaption || "";
  let finalTitle = (meta.caption || "").slice(0, 120);
  if (!userCaption) {
    try {
      const gen = await generateCaption(meta.caption || "", meta.creator || "");
      finalCaption = gen.caption;
      finalTitle = gen.title || finalTitle;
    } catch (e: any) {
      console.warn("[gemini] falhou:", e.message);
      finalCaption = meta.caption || "";
    }
  }

  await supa
    .from("scheduled_videos")
    .update({
      status: "ready",
      title: finalTitle,
      caption: finalCaption,
      creator: meta.creator || null,
      url: pub.publicUrl,
      error_message: null,
    })
    .eq("id", video.id);

  // 🔁 Propaga para irmãs ainda em "queued" / "downloading" com a mesma URL original.
  // Importante: usamos a URL ORIGINAL (a coluna `url` da linha irmã ainda contém
  // o link do TikTok/Instagram, porque ainda não foi processada).
  await supa
    .from("scheduled_videos")
    .update({
      status: "ready",
      title: finalTitle,
      caption: finalCaption,
      creator: meta.creator || null,
      url: pub.publicUrl,
      error_message: null,
    })
    .neq("id", video.id)
    .eq("url", url)
    .in("status", ["queued", "downloading"]);

  return { id: video.id, video_url: pub.publicUrl, caption: finalCaption, title: finalTitle };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supa = createClient(SUPABASE_URL, SERVICE_KEY);

  try {
    const body = await req.json().catch(() => ({}));
    const mode: "enqueue" | "process" = body.mode || "enqueue";

    // ---------- ENQUEUE ----------
    if (mode === "enqueue") {
      const { url, portal_id, caption, targets, scheduled_at } = body;
      if (!url) throw new Error("url obrigatório");
      if (!detectPlatform(url)) throw new Error("URL deve ser TikTok ou Instagram");

      const { data: row, error: insErr } = await supa
        .from("scheduled_videos")
        .insert({
          portal_id: portal_id || null,
          url,
          caption: caption || null,
          targets: targets || [],
          status: "queued",
          queued_at: new Date().toISOString(),
          scheduled_at: scheduled_at || null,
        })
        .select()
        .single();
      if (insErr) throw insErr;

      // dispara worker em background (fire-and-forget)
      fetch(`${SUPABASE_URL}/functions/v1/video-queue-worker`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({}),
      }).catch(() => {});

      return new Response(JSON.stringify({ id: row.id, status: "queued" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ---------- PROCESS ----------
    if (mode === "process") {
      const videoId: string | undefined = body.video_id;
      const { data: claimed, error: claimErr } = await supa.rpc("claim_next_video_for_download", {
        p_video_id: videoId || null,
      });
      if (claimErr) throw claimErr;
      if (!claimed) {
        return new Response(JSON.stringify({ skipped: true, reason: "no queued video or busy" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      try {
        const result = await processVideo(supa, claimed);
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (e: any) {
        await supa
          .from("scheduled_videos")
          .update({
            status: "error",
            error_message: (e?.message || String(e)).slice(0, 500),
          })
          .eq("id", claimed.id);
        throw e;
      }
    }

    throw new Error(`mode inválido: ${mode}`);
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
