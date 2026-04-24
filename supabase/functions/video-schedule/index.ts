// Agenda postagem de vídeo no Buffer via GraphQL v2 (única API que aceita vídeo).
// Entrada: { video_id, scheduled_at? }
// O vídeo já deve estar com status "ready" e url pública no Storage.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const BUFFER_GQL_URL = "https://api.buffer.com/graphql";

async function getSetting(supa: any, key: string) {
  const { data } = await supa.from("settings").select("value").eq("key", key).maybeSingle();
  return data?.value || "";
}

async function resolvePortalForVideo(supa: any, portalId: string | null) {
  if (portalId) {
    const { data, error } = await supa
      .from("portals")
      .select("id, name, buffer_api_key, buffer_channel_instagram, buffer_channel_tiktok")
      .eq("id", portalId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supa
    .from("portals")
    .select("id, name, buffer_api_key, buffer_channel_instagram, buffer_channel_tiktok")
    .or("buffer_channel_instagram.not.is.null,buffer_channel_tiktok.not.is.null");
  if (error) throw error;

  const candidates = (data || []).filter(
    (item: any) => item.buffer_channel_instagram || item.buffer_channel_tiktok,
  );

  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    throw new Error("Selecione um portal no vídeo para definir quais canais do Buffer usar");
  }

  return null;
}

async function postToBuffer(
  apiKey: string,
  channelId: string,
  caption: string,
  videoUrl: string,
  scheduledAt: string | null,
  target: "instagram" | "tiktok",
) {
  // Normaliza scheduledAt para ISO UTC válido (Buffer exige timestamp ISO 8601 com Z)
  let dueAt: string | null = null;
  if (scheduledAt) {
    const d = new Date(scheduledAt);
    if (isNaN(d.getTime())) throw new Error(`scheduled_at inválido: ${scheduledAt}`);
    dueAt = d.toISOString();
  }

  const input: any = {
    channelId,
    text: caption,
    schedulingType: "automatic",
    mode: dueAt ? "customScheduled" : "shareNow",
    assets: { videos: [{ url: videoUrl }] },
    metadata:
      target === "tiktok"
        ? { tiktok: { title: caption.split("\n")[0].slice(0, 100) } }
        : { instagram: { type: "reel", shouldShareToFeed: true } },
    ...(dueAt ? { dueAt } : {}),
  };

  console.log(`[buffer] target=${target} mode=${input.mode} dueAt=${dueAt || "—"}`);

  const mutation = `
    mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id dueAt status } }
        ... on MutationError { message }
      }
    }
  `;

  const r = await fetch(BUFFER_GQL_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: mutation, variables: { input } }),
    signal: AbortSignal.timeout(60_000),
  });

  const data = await r.json();
  if (data.errors) throw new Error(`Buffer erro: ${data.errors[0].message}`);
  const result = data?.data?.createPost;
  if (result?.message) throw new Error(`Buffer recusou: ${result.message}`);
  return result?.post || result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supa = createClient(SUPABASE_URL, SERVICE_KEY);

  try {
    const { video_id, scheduled_at, auto_post } = await req.json();
    if (!video_id) throw new Error("video_id obrigatório");

    let { data: video, error } = await supa
      .from("scheduled_videos")
      .select("*")
      .eq("id", video_id)
      .single();
    if (error) throw error;

    // Quando há scheduled_at OU auto_post, sempre tentamos completar o fluxo
    // (baixa se necessário e posta/agenda) sem exigir 2ª confirmação do usuário.
    const shouldAutoComplete = !!auto_post || !!scheduled_at;

    // Se ainda está pending/queued/downloading
    if (["pending", "queued", "downloading"].includes(video.status)) {
      if (video.status === "pending") {
        await supa
          .from("scheduled_videos")
          .update({ status: "queued", queued_at: new Date().toISOString(), error_message: null })
          .eq("id", video_id);
      }
      // Dispara o worker em background
      supa.functions.invoke("video-queue-worker", { body: { video_id } }).catch(() => {});

      // Aguarda download (até ~110s) quando devemos completar o fluxo automaticamente
      if (shouldAutoComplete) {
        const deadline = Date.now() + 110_000;
        while (Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 2500));
          const { data: refreshed } = await supa
            .from("scheduled_videos")
            .select("*")
            .eq("id", video_id)
            .single();
          if (!refreshed) continue;
          video = refreshed;
          if (refreshed.status === "ready") break;
          if (refreshed.status === "error") {
            throw new Error(`Falha ao baixar vídeo: ${refreshed.error_message || "erro desconhecido"}`);
          }
        }
        if (video.status !== "ready") {
          // Ainda não pronto: devolve 202 para o cliente reabrir
          return new Response(
            JSON.stringify({
              ok: false,
              pending: true,
              status: video.status,
              message: "Vídeo ainda em processamento, tente novamente em instantes",
            }),
            { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      } else {
        // Modo padrão (apenas enfileira)
        return new Response(
          JSON.stringify({
            ok: false,
            pending: true,
            status: video.status === "pending" ? "queued" : video.status,
            message: "Vídeo em processamento, aguarde ficar pronto",
          }),
          { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    if (!["ready", "scheduled", "sent", "error"].includes(video.status)) {
      throw new Error(`Vídeo não está pronto (status=${video.status})`);
    }

    const portal = (await resolvePortalForVideo(supa, (video as any).portal_id)) || {};
    const apiKey = portal.buffer_api_key || (await getSetting(supa, "buffer_api_key"));
    if (!apiKey) throw new Error("Buffer API Key não configurada (portal ou Configurações)");
    const fallbackInstagramChannel = await getSetting(supa, "buffer_channel_instagram");
    const fallbackTiktokChannel = await getSetting(supa, "buffer_channel_tiktok");

    // Mapeia targets → channel ids
    const rawTargets: string[] = video.targets || [];
    const targetMap: { target: "instagram" | "tiktok"; channelId: string }[] = [];
    for (const t of rawTargets) {
      const norm = t.toLowerCase();
      if (norm.includes("instagram") && (portal.buffer_channel_instagram || fallbackInstagramChannel)) {
        targetMap.push({ target: "instagram", channelId: portal.buffer_channel_instagram || fallbackInstagramChannel });
      }
      if (norm.includes("tiktok") && (portal.buffer_channel_tiktok || fallbackTiktokChannel)) {
        targetMap.push({ target: "tiktok", channelId: portal.buffer_channel_tiktok || fallbackTiktokChannel });
      }
    }
    if (!targetMap.length) {
      throw new Error(
        `Nenhum canal Buffer configurado para os targets: ${(rawTargets || []).join(", ") || "nenhum"}`,
      );
    }

    const caption = video.caption || "";
    const videoUrl = video.url;
    if (!videoUrl) throw new Error("Vídeo sem URL pública (storage)");

    const results: any[] = [];
    const errors: { target: string; message: string }[] = [];
    for (const { target, channelId } of targetMap) {
      try {
        const post = await postToBuffer(
          apiKey,
          channelId,
          caption,
          videoUrl,
          scheduled_at || null,
          target,
        );
        results.push({ target, post_id: post?.id || null, status: post?.status || null });
      } catch (err: any) {
        console.error(`[buffer] falha ao postar em ${target}:`, err?.message || err);
        errors.push({ target, message: err?.message || String(err) });
      }
    }

    if (results.length === 0) {
      // Nenhum target conseguiu postar -> erro total
      throw new Error(
        `Falha ao postar em todos os canais: ${errors.map((e) => `${e.target}: ${e.message}`).join("; ")}`,
      );
    }

    // Se há scheduled_at no futuro -> "scheduled"; senão (post imediato) -> "sent"
    const isFutureSchedule =
      !!scheduled_at && new Date(scheduled_at).getTime() > Date.now() + 60_000;

    // Concatena todos os buffer_post_ids (separados por vírgula) para histórico
    const bufferIds = results
      .map((r) => r.post_id)
      .filter(Boolean)
      .join(",");

    await supa
      .from("scheduled_videos")
      .update({
        status: isFutureSchedule ? "scheduled" : "sent",
        buffer_post_id: bufferIds || null,
        // Mantém o scheduled_at fornecido ou marca como agora
        scheduled_at: scheduled_at || new Date().toISOString(),
        sent_at: isFutureSchedule ? null : new Date().toISOString(),
        error_message: errors.length
          ? `Falha parcial: ${errors.map((e) => `${e.target}: ${e.message}`).join("; ")}`
          : null,
      })
      .eq("id", video_id);

    return new Response(
      JSON.stringify({ ok: true, targets: results, errors: errors.length ? errors : undefined }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e: any) {
    const supa2 = createClient(SUPABASE_URL, SERVICE_KEY);
    try {
      const body = await req.clone().json();
      if (body.video_id) {
        await supa2
          .from("scheduled_videos")
          .update({ status: "error", error_message: e.message })
          .eq("id", body.video_id);
      }
    } catch {}
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
