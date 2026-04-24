// Runs every minute. Picks scheduled social_posts whose time arrived
// and dispatches social-publish for each.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
  const now = new Date().toISOString();

  const { data: pending } = await supabase
    .from("social_posts")
    .select("id")
    .eq("status", 0)
    .lte("scheduled_at", now)
    .limit(20);

  const processed: string[] = [];
  for (const p of pending || []) {
    // Mark as processing
    await supabase.from("social_posts").update({ status: 1 }).eq("id", p.id);
    try {
      await fetch(`${SUPABASE_URL}/functions/v1/social-publish`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SERVICE_ROLE}`,
        },
        body: JSON.stringify({ post_id: p.id }),
      });
      processed.push(p.id);
    } catch (e) {
      console.error("dispatch error", e);
    }
  }

  // Cleanup expired oauth_states
  await supabase.from("oauth_states").delete().lt("expires_at", now);

  return new Response(
    JSON.stringify({ processed: processed.length, ids: processed }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
