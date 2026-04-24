// Initiates OAuth flow for Facebook/Instagram (via Facebook Login)
// Creates an oauth_states row, returns the auth URL.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FB_APP_ID = Deno.env.get("FACEBOOK_APP_ID");
const GRAPH_VERSION = "v22.0";

const FB_PAGE_SCOPES =
  "pages_read_engagement,pages_manage_posts,pages_show_list,business_management";
const IG_SCOPES =
  "instagram_basic,instagram_content_publish,pages_read_engagement,pages_show_list,business_management,instagram_manage_insights";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { portal_id, network, redirect_to } = await req.json();
    if (!portal_id || !network) {
      return json({ error: "portal_id and network are required" }, 400);
    }
    if (!FB_APP_ID && (network === "facebook" || network === "instagram")) {
      return json({ error: "FACEBOOK_APP_ID secret not configured" }, 500);
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
    const state = crypto.randomUUID();

    // Build callback URL pointing back to the OAuth callback edge function
    const callbackUrl = `${SUPABASE_URL}/functions/v1/social-oauth-callback`;

    await supabase.from("oauth_states").insert({
      state,
      portal_id,
      network,
      redirect_to: redirect_to || null,
      data: { callback: callbackUrl },
    });

    let authUrl = "";
    if (network === "facebook" || network === "instagram") {
      const scope = network === "instagram" ? IG_SCOPES : FB_PAGE_SCOPES;
      const params = new URLSearchParams({
        client_id: FB_APP_ID!,
        redirect_uri: callbackUrl,
        scope,
        response_type: "code",
        state,
      });
      authUrl = `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
    } else {
      return json({ error: `Network not yet implemented: ${network}` }, 400);
    }

    return json({ auth_url: authUrl, state });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
