import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const REQUEST_TIMEOUT_MS = 8000;
const FETCH_RETRIES = 2;
const SERIES_CONCURRENCY = 3;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// fetch com timeout + retry para evitar quebrar a função em resets de conexão do WP
async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  ms = REQUEST_TIMEOUT_MS,
  retries = FETCH_RETRIES,
) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);

    try {
      return await fetch(url, { ...init, signal: ctrl.signal });
    } catch (error) {
      const err = error as Error;
      const lastAttempt = attempt === retries;

      console.warn(
        `wp-stats fetch failed (${attempt + 1}/${retries + 1}) for ${url}: ${err.message}`,
      );

      if (lastAttempt) return null;

      await sleep(250 * (attempt + 1));
    } finally {
      clearTimeout(t);
    }
  }

  return null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
) {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const currentIndex = nextIndex++;
      if (currentIndex >= items.length) return;

      results[currentIndex] = await mapper(items[currentIndex], currentIndex);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length || 1) }, () => worker()),
  );

  return results;
}

async function safeJson<T = unknown>(response: Response | null, fallback: T): Promise<T> {
  if (!response?.ok) return fallback;
  try {
    return await response.json();
  } catch {
    return fallback;
  }
}

function safeTotal(response: Response | null) {
  return response ? parseInt(response.headers.get("X-WP-Total") || "0") : 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { portal_id, period_days = 7 } = await req.json();
    if (!portal_id) {
      return json({ success: false, error: "portal_id é obrigatório." }, 400);
    }

    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: portal, error: pErr } = await sb
      .from("portals")
      .select("name, wp_url, wp_user, wp_app_password, reach")
      .eq("id", portal_id)
      .single();

    if (pErr || !portal) return json({ success: false, error: "Portal não encontrado." }, 404);
    if (!portal.wp_url || !portal.wp_user || !portal.wp_app_password) {
      return json({ success: false, error: `Portal "${portal.name}" sem credenciais WP.` }, 400);
    }

    const baseUrl = portal.wp_url.replace(/\/+$/, "").replace(/\/wp-admin\/?$/, "");
    const credentials = btoa(`${portal.wp_user}:${portal.wp_app_password}`);
    const headers = { "Authorization": `Basic ${credentials}` };

    const since = new Date(Date.now() - period_days * 24 * 3600 * 1000).toISOString();
    const buckets = Math.min(period_days, 14);
    const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

    // Monta requisições da série temporal
    const seriesReqs = Array.from({ length: buckets }, (_, idx) => {
      const i = buckets - 1 - idx;
      const start = new Date(Date.now() - (i + 1) * 24 * 3600 * 1000).toISOString();
      const end = new Date(Date.now() - i * 24 * 3600 * 1000).toISOString();
      return { start, end };
    });

    // Endpoints principais em paralelo; série temporal com concorrência limitada
    const [
      totalRes,
      periodRes,
      catsRes,
      recentRes,
      usersRes,
      tagsRes,
      commentsRes,
    ] = await Promise.all([
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/posts?per_page=1&status=publish`, { headers }),
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/posts?per_page=1&status=publish&after=${since}`, { headers }),
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/categories?per_page=20&orderby=count&order=desc&hide_empty=true`, { headers }),
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/posts?per_page=10&status=publish&_embed=1&orderby=date&order=desc`, { headers }),
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/users?per_page=1&who=authors`, { headers }),
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/tags?per_page=1&hide_empty=true`, { headers }),
      fetchWithTimeout(`${baseUrl}/wp-json/wp/v2/comments?per_page=1`, { headers }),
    ]);

    const mainResponses = [totalRes, periodRes, catsRes, recentRes];
    const hasPrimaryConnection = mainResponses.some((response) => response?.ok);

    if (!hasPrimaryConnection) {
      return json(
        {
          success: false,
          error: `Falha ao conectar ao WordPress do portal "${portal.name}" no momento.`,
        },
        200,
      );
    }

    const seriesResponses = await mapWithConcurrency(
      seriesReqs,
      SERIES_CONCURRENCY,
      ({ start, end }) =>
        fetchWithTimeout(
          `${baseUrl}/wp-json/wp/v2/posts?per_page=1&status=publish&after=${start}&before=${end}`,
          { headers },
        ),
    );

    const totalPosts = safeTotal(totalRes);
    const postsInPeriod = safeTotal(periodRes);

    const catsRaw = await safeJson<any[]>(catsRes, []);
    const categories = catsRaw
      .filter((c) => c.count > 0)
      .map((c) => ({ id: c.id, name: c.name, count: c.count, slug: c.slug }));

    const recentRaw = await safeJson<any[]>(recentRes, []);
    const recentPosts = recentRaw.map((p) => ({
      id: p.id,
      title: p.title?.rendered || "",
      link: p.link,
      date: p.date,
      category_ids: p.categories || [],
      featured_image: p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || null,
    }));

    const totalAuthors = safeTotal(usersRes);
    const totalTags = safeTotal(tagsRes);
    const totalComments = safeTotal(commentsRes);

    const series = seriesResponses.map((response, idx) => {
      const { end } = seriesReqs[idx];
      const d = new Date(end);
      return {
        date: d.toISOString().slice(0, 10),
        day_name: dayNames[d.getDay()],
        count: safeTotal(response),
      };
    });

    const warnings = [
      !totalRes ? "total_posts_unavailable" : null,
      !periodRes ? "posts_in_period_unavailable" : null,
      !catsRes ? "categories_unavailable" : null,
      !recentRes ? "recent_posts_unavailable" : null,
      seriesResponses.some((response) => !response) ? "series_partially_unavailable" : null,
    ].filter(Boolean);

    return json({
      success: true,
      portal: { name: portal.name, reach: portal.reach || 0, base_url: baseUrl },
      stats: {
        total_posts: totalPosts,
        posts_in_period: postsInPeriod,
        total_authors: totalAuthors,
        total_tags: totalTags,
        total_comments: totalComments,
        categories_count: categories.length,
      },
      categories,
      recent_posts: recentPosts,
      series,
      warnings,
    });
  } catch (err) {
    console.error("wp-stats error:", err);
    return json({ success: false, error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
