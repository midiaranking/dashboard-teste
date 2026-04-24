// Handles OAuth callback from Facebook/Instagram. Exchanges code for token,
// fetches pages/IG accounts, persists each as social_accounts row, then
// redirects user back to the app.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FB_APP_ID = Deno.env.get("FACEBOOK_APP_ID");
const FB_APP_SECRET = Deno.env.get("FACEBOOK_APP_SECRET");
const GRAPH_VERSION = "v22.0";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error_description") || url.searchParams.get("error");

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

  if (!state) return html("Missing state.", "#dc2626");

  // Load state
  const { data: stateRow } = await supabase
    .from("oauth_states")
    .select("*")
    .eq("state", state)
    .maybeSingle();

  if (!stateRow) return html("Invalid or expired state.", "#dc2626");

  // Cleanup state row at the end regardless of outcome
  const cleanup = async () => {
    await supabase.from("oauth_states").delete().eq("state", state);
  };

  if (errorParam) {
    await cleanup();
    return redirectWithStatus(stateRow.redirect_to, "error", errorParam);
  }
  if (!code) {
    await cleanup();
    return redirectWithStatus(stateRow.redirect_to, "error", "missing code");
  }
  if (!FB_APP_ID || !FB_APP_SECRET) {
    await cleanup();
    return redirectWithStatus(stateRow.redirect_to, "error", "Facebook secrets not configured");
  }

  try {
    const callbackUrl = `${SUPABASE_URL}/functions/v1/social-oauth-callback`;

    // 1. Exchange code → short-lived user token
    const tokenRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token?` +
        new URLSearchParams({
          client_id: FB_APP_ID,
          client_secret: FB_APP_SECRET,
          redirect_uri: callbackUrl,
          code,
        }),
    );
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(JSON.stringify(tokenJson));
    }

    // 2. Exchange to long-lived token (60 days)
    const llRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token?` +
        new URLSearchParams({
          grant_type: "fb_exchange_token",
          client_id: FB_APP_ID,
          client_secret: FB_APP_SECRET,
          fb_exchange_token: tokenJson.access_token,
        }),
    );
    const llJson = await llRes.json();
    const userToken = llJson.access_token || tokenJson.access_token;
    const expiresIn = llJson.expires_in || tokenJson.expires_in || 5184000;

    // 3. Get pages
    const pagesRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts?fields=id,name,username,fan_count,link,is_verified,picture,access_token,category,instagram_business_account&limit=200&access_token=${userToken}`,
    );
    const pagesJson = await pagesRes.json();
    if (!pagesRes.ok) throw new Error(JSON.stringify(pagesJson));

    const pages = pagesJson.data || [];
    let connectedCount = 0;
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    for (const p of pages) {
      if (stateRow.network === "facebook") {
        // Insert/upsert FB page account
        await supabase.from("social_accounts").upsert(
          {
            portal_id: stateRow.portal_id,
            pid: p.id,
            name: p.name,
            username: p.username || null,
            avatar: p.picture?.data?.url || null,
            description: p.category || "Page",
            link: p.link || null,
            token: p.access_token, // page token (long-lived since user is)
            token_expires_at: expiresAt,
            module: "FacebookPages",
            social_network: "facebook",
            category: "page",
            can_post: true,
            data: { fan_count: p.fan_count || 0, is_verified: !!p.is_verified },
            status: 1,
          },
          { onConflict: "portal_id,pid" } as never,
        );
        connectedCount++;
      } else if (stateRow.network === "instagram" && p.instagram_business_account) {
        const igId = p.instagram_business_account.id;
        const igRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${igId}?fields=id,name,username,profile_picture_url,followers_count&access_token=${p.access_token}`,
        );
        const ig = await igRes.json();
        if (ig.id) {
          await supabase.from("social_accounts").upsert(
            {
              portal_id: stateRow.portal_id,
              pid: ig.id,
              name: ig.name || ig.username || p.name,
              username: ig.username || null,
              avatar: ig.profile_picture_url || null,
              description: "Instagram Business",
              link: ig.username ? `https://instagram.com/${ig.username}` : null,
              token: p.access_token, // IG uses the page token
              token_expires_at: expiresAt,
              module: "InstagramBusiness",
              social_network: "instagram",
              category: "profile",
              can_post: true,
              data: {
                followers_count: ig.followers_count || 0,
                fb_page_id: p.id,
                fb_page_name: p.name,
              },
              status: 1,
            },
            { onConflict: "portal_id,pid" } as never,
          );
          connectedCount++;
        }
      }
    }

    await cleanup();
    return redirectWithStatus(
      stateRow.redirect_to,
      "ok",
      `${connectedCount} ${stateRow.network} account(s) connected`,
    );
  } catch (e) {
    console.error(e);
    await cleanup();
    return redirectWithStatus(stateRow.redirect_to, "error", (e as Error).message);
  }
});

function redirectWithStatus(redirectTo: string | null, status: string, message: string) {
  const target = redirectTo || "/";
  const url = new URL(target);
  url.searchParams.set("oauth", status);
  url.searchParams.set("oauth_message", message);
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString() },
  });
}

function html(message: string, color = "#16a34a") {
  return new Response(
    `<!doctype html><html><body style="font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0F172A;color:#fff;"><div style="text-align:center;padding:2rem;background:#1e293b;border-radius:1rem;"><h2 style="color:${color};margin:0 0 1rem">${message}</h2><p>Você pode fechar esta aba.</p></div></body></html>`,
    { headers: { "Content-Type": "text/html" } },
  );
}
