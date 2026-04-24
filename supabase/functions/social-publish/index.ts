// Publishes a single social_post row to its target network (Facebook page or
// Instagram business). Updates social_posts.status (4 = ok, 5 = failed) and
// inserts a row in social_post_stats.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GRAPH_VERSION = "v22.0";
const IG_VERSION = "v21.0";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { post_id } = await req.json();
    if (!post_id) return json({ error: "post_id required" }, 400);
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: post, error: postErr } = await supabase
      .from("social_posts")
      .select("*, social_accounts(*)")
      .eq("id", post_id)
      .single();
    if (postErr || !post) return json({ error: "post not found" }, 404);

    const account = (post as any).social_accounts;
    if (!account) return json({ error: "account not found" }, 404);

    let result: any;
    try {
      if (account.social_network === "facebook") {
        result = await publishFacebook(account, post);
      } else if (account.social_network === "instagram") {
        result = await publishInstagram(account, post);
      } else {
        throw new Error(`Network not supported yet: ${account.social_network}`);
      }
      await supabase
        .from("social_posts")
        .update({ status: 4, result })
        .eq("id", post_id);
      await supabase.from("social_post_stats").insert({
        post_id,
        portal_id: post.portal_id,
        account_id: account.id,
        social_network: account.social_network,
        module: account.module,
        type: post.type,
        status: 4,
        post_social_id: result?.id || null,
        message: "Published",
      });
      return json({ ok: true, result });
    } catch (e) {
      const msg = (e as Error).message;
      await supabase
        .from("social_posts")
        .update({ status: 5, result: { error: msg } })
        .eq("id", post_id);
      await supabase.from("social_post_stats").insert({
        post_id,
        portal_id: post.portal_id,
        account_id: account.id,
        social_network: account.social_network,
        module: account.module,
        type: post.type,
        status: 5,
        message: msg,
      });
      // Mark token expired for known auth errors
      if (msg.includes("190") || /expired|invalid.*token/i.test(msg)) {
        await supabase.from("social_accounts").update({ status: 2 }).eq("id", account.id);
      }
      return json({ ok: false, error: msg }, 200);
    }
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

function applySpintax(text: string): string {
  return text.replace(/\{([^{}]+)\}/g, (_m, options: string) => {
    const choices = options.split("|");
    return choices[Math.floor(Math.random() * choices.length)];
  });
}

async function publishFacebook(account: any, post: any) {
  const data = post.data || {};
  const caption = applySpintax(String(data.caption || ""));
  const link = data.link;
  const medias: string[] = data.medias || [];
  const token = account.token;
  const pageId = account.pid;
  const base = `https://graph.facebook.com/${GRAPH_VERSION}`;

  // Photo
  if (medias.length === 1 && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(medias[0])) {
    const r = await fetch(`${base}/${pageId}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: medias[0], caption, access_token: token }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`FB photo error: ${JSON.stringify(j)}`);
    return { id: j.post_id || j.id, url: `https://facebook.com/${j.post_id || j.id}` };
  }

  // Video
  if (medias.length === 1 && /\.(mp4|mov)(\?|$)/i.test(medias[0])) {
    const r = await fetch(`${base}/${pageId}/videos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file_url: medias[0], description: caption, access_token: token }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`FB video error: ${JSON.stringify(j)}`);
    return { id: j.id, url: `https://facebook.com/${j.id}` };
  }

  // Text or link
  const body: Record<string, unknown> = { message: caption, access_token: token };
  if (link) body.link = link;
  const r = await fetch(`${base}/${pageId}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`FB feed error: ${JSON.stringify(j)}`);
  return { id: j.id, url: `https://facebook.com/${j.id}` };
}

async function publishInstagram(account: any, post: any) {
  const data = post.data || {};
  const caption = applySpintax(String(data.caption || ""));
  const medias: string[] = data.medias || [];
  if (medias.length === 0) throw new Error("Instagram requires at least 1 media");
  const igId = account.pid;
  const token = account.token;
  const base = `https://graph.facebook.com/${IG_VERSION}`;
  const igType = data.options?.ig_type || "media";

  // Single media
  if (medias.length === 1) {
    const isVideo = /\.(mp4|mov)(\?|$)/i.test(medias[0]);
    const params: Record<string, string> = {
      caption,
      access_token: token,
    };
    if (isVideo || igType === "reels") {
      params.media_type = igType === "stories" ? "STORIES" : "REELS";
      params.video_url = medias[0];
    } else if (igType === "stories") {
      params.media_type = "STORIES";
      params.image_url = medias[0];
    } else {
      params.image_url = medias[0];
    }
    const r = await fetch(`${base}/${igId}/media`, {
      method: "POST",
      body: new URLSearchParams(params),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`IG container error: ${JSON.stringify(j)}`);
    const containerId = j.id;

    // Polling for video
    if (params.video_url) {
      for (let i = 0; i < 30; i++) {
        await new Promise((res) => setTimeout(res, 2000));
        const sr = await fetch(`${base}/${containerId}?fields=status_code&access_token=${token}`);
        const sj = await sr.json();
        if (sj.status_code === "FINISHED") break;
        if (sj.status_code === "ERROR") throw new Error(`IG video processing error`);
      }
    }
    const pubR = await fetch(`${base}/${igId}/media_publish`, {
      method: "POST",
      body: new URLSearchParams({ creation_id: containerId, access_token: token }),
    });
    const pubJ = await pubR.json();
    if (!pubR.ok) throw new Error(`IG publish error: ${JSON.stringify(pubJ)}`);
    return { id: pubJ.id, url: `https://instagram.com/p/${pubJ.id}` };
  }

  // Carousel
  const childIds: string[] = [];
  for (const m of medias.slice(0, 10)) {
    const isVideo = /\.(mp4|mov)(\?|$)/i.test(m);
    const params: Record<string, string> = {
      is_carousel_item: "true",
      access_token: token,
    };
    if (isVideo) {
      params.media_type = "VIDEO";
      params.video_url = m;
    } else {
      params.image_url = m;
    }
    const r = await fetch(`${base}/${igId}/media`, {
      method: "POST",
      body: new URLSearchParams(params),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`IG carousel item error: ${JSON.stringify(j)}`);
    childIds.push(j.id);
  }
  const cr = await fetch(`${base}/${igId}/media`, {
    method: "POST",
    body: new URLSearchParams({
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
      access_token: token,
    }),
  });
  const cj = await cr.json();
  if (!cr.ok) throw new Error(`IG carousel container error: ${JSON.stringify(cj)}`);
  const pubR = await fetch(`${base}/${igId}/media_publish`, {
    method: "POST",
    body: new URLSearchParams({ creation_id: cj.id, access_token: token }),
  });
  const pubJ = await pubR.json();
  if (!pubR.ok) throw new Error(`IG carousel publish error: ${JSON.stringify(pubJ)}`);
  return { id: pubJ.id, url: `https://instagram.com/p/${pubJ.id}` };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
