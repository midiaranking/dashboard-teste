import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function fetchPortalStats(portal: any) {
  const baseUrl = portal.wp_url.replace(/\/+$/, "").replace(/\/wp-admin\/?$/, "");
  const credentials = btoa(`${portal.wp_user}:${portal.wp_app_password}`);
  const headers = { Authorization: `Basic ${credentials}` };
  const periodDays = 7;
  const since = new Date(Date.now() - periodDays * 86400000).toISOString();
  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const seriesReqs = Array.from({ length: periodDays }, (_, idx) => {
    const i = periodDays - 1 - idx;
    const start = new Date(Date.now() - (i + 1) * 86400000).toISOString();
    const end = new Date(Date.now() - i * 86400000).toISOString();
    return { start, end };
  });

  const [
    totalRes, periodRes, catsRes, recentRes, usersRes, tagsRes, commentsRes,
    ...seriesResponses
  ] = await Promise.all([
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/posts?per_page=1&status=publish`, { headers }),
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/posts?per_page=1&status=publish&after=${since}`, { headers }),
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/categories?per_page=20&orderby=count&order=desc&hide_empty=true`, { headers }),
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/posts?per_page=10&status=publish&_embed=1&orderby=date&order=desc`, { headers }),
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/users?per_page=1&who=authors`, { headers }),
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/tags?per_page=1&hide_empty=true`, { headers }),
    fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/comments?per_page=1`, { headers }),
    ...seriesReqs.map(({ start, end }) =>
      fetchWithTimeout(
        `${baseUrl}/wp-json/wp/v2/posts?per_page=1&status=publish&after=${start}&before=${end}`,
        { headers }
      ).catch(() => null)
    ),
  ]);

  const totalPosts = parseInt(totalRes.headers.get("X-WP-Total") || "0");
  const postsInPeriod = parseInt(periodRes.headers.get("X-WP-Total") || "0");
  const totalAuthors = parseInt(usersRes.headers.get("X-WP-Total") || "0");
  const totalTags = parseInt(tagsRes.headers.get("X-WP-Total") || "0");
  const totalComments = parseInt(commentsRes.headers.get("X-WP-Total") || "0");

  const categories = catsRes.ok
    ? ((await catsRes.json()) as any[])
        .filter((c) => c.count > 0)
        .map((c) => ({ id: c.id, name: c.name, count: c.count, slug: c.slug }))
    : [];

  const recent_posts = recentRes.ok
    ? ((await recentRes.json()) as any[]).map((p) => ({
        id: p.id,
        title: p.title?.rendered || "",
        link: p.link,
        date: p.date,
        category_ids: p.categories || [],
        featured_image: p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || null,
      }))
    : [];

  const series = seriesResponses.map((r, idx) => {
    const { end } = seriesReqs[idx];
    const c = r ? parseInt(r.headers.get("X-WP-Total") || "0") : 0;
    const d = new Date(end);
    return { date: d.toISOString().slice(0, 10), day_name: dayNames[d.getDay()], count: c };
  });

  // Estimativa de alcance e online
  // alcance ≈ posts_periodo * 50 + comentarios * 10 + reach_configurado
  // online ≈ alcance / (24*60) * fator_horario (3 = horario de pico)
  const baseReach = postsInPeriod * 50 + totalComments * 10 + (portal.reach || 0);
  const hour = new Date().getUTCHours();
  const peakFactor = hour >= 12 && hour <= 23 ? 3 : 1;
  const estimatedOnline = Math.max(1, Math.round((baseReach / 1440) * peakFactor));

  return {
    payload: {
      stats: {
        total_posts: totalPosts,
        posts_in_period: postsInPeriod,
        total_authors: totalAuthors,
        total_tags: totalTags,
        total_comments: totalComments,
        categories_count: categories.length,
      },
      categories,
      recent_posts,
      series,
    },
    estimated_reach: baseReach,
    estimated_online: estimatedOnline,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const body = await req.json().catch(() => ({} as any));
    const onlyPortalId = body?.portal_id as string | undefined;

    let q = sb
      .from("portals")
      .select("id, name, reach, wp_url, wp_user, wp_app_password")
      .not("wp_url", "is", null)
      .not("wp_user", "is", null)
      .not("wp_app_password", "is", null);
    if (onlyPortalId) q = q.eq("id", onlyPortalId);

    const { data: portals, error } = await q;
    if (error) throw error;

    const results = await Promise.allSettled(
      (portals || []).map(async (p) => {
        try {
          const r = await fetchPortalStats(p);
          await sb.from("wp_stats_cache").upsert({
            portal_id: p.id,
            payload: r.payload,
            estimated_reach: r.estimated_reach,
            estimated_online: r.estimated_online,
            refreshed_at: new Date().toISOString(),
            error: null,
          });
          return { portal_id: p.id, ok: true };
        } catch (e) {
          await sb.from("wp_stats_cache").upsert({
            portal_id: p.id,
            payload: {},
            estimated_reach: 0,
            estimated_online: 0,
            refreshed_at: new Date().toISOString(),
            error: (e as Error).message,
          });
          return { portal_id: p.id, ok: false, error: (e as Error).message };
        }
      })
    );

    return new Response(
      JSON.stringify({
        success: true,
        refreshed: results.length,
        details: results.map((r) => (r.status === "fulfilled" ? r.value : { ok: false, error: String(r.reason) })),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
