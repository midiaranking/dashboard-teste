import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml,application/rss+xml,*/*;q=0.8",
  "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
  "Cache-Control": "no-cache",
};

// ---------- HTML metadata extractors ----------
function extractMetaContent(html: string, key: string, val: string): string {
  const a = new RegExp(
    `<meta[^>]+${key}=["']${val}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const b = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${key}=["']${val}["']`,
    "i",
  );
  return (html.match(a) || html.match(b) || [])[1] || "";
}

function extractImageFromHtml(html: string): string {
  const og = extractMetaContent(html, "property", "og:image");
  if (og) return og;
  const tw = extractMetaContent(html, "name", "twitter:image");
  if (tw) return tw;
  const img = html.match(
    /<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp|gif)[^"']*)["']/i,
  );
  return img ? img[1] : "";
}

function extractTitleFromHtml(html: string): string {
  const og = extractMetaContent(html, "property", "og:title");
  if (og) return og;
  const t = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (t) return t[1].split("|")[0].split("–")[0].split(" - ")[0].trim();
  return "";
}

function extractDescriptionFromHtml(html: string): string {
  const og = extractMetaContent(html, "property", "og:description");
  if (og) return og;
  const meta = extractMetaContent(html, "name", "description");
  return meta || "";
}

function extractArticleText(html: string): string {
  let clean = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<header[\s\S]*?<\/header>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "");

  const articleMatch =
    clean.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    clean.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const source = articleMatch ? articleMatch[1] : clean;

  const paragraphs = [...source.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => m[1].replace(/<[^>]+>/g, "").trim())
    .filter((t) => t.length > 40);

  return paragraphs.slice(0, 10).join("\n\n");
}

// ---------- RSS / Atom parser ----------
function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function getTag(block: string, tag: string): string {
  const cdata = new RegExp(
    `<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`,
    "i",
  );
  const m1 = block.match(cdata);
  if (m1) return m1[1].trim();
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m2 = block.match(re);
  return m2 ? decodeEntities(m2[1].trim()) : "";
}

function parseRssXml(
  xml: string,
): Array<{
  title: string;
  link: string;
  pubDate: string;
  description: string;
  imageUrl: string;
  category: string;
}> {
  const items: any[] = [];
  const isAtom = /<feed[\s>]/i.test(xml);
  const matches = isAtom
    ? [...xml.matchAll(/<entry[\s>]([\s\S]*?)<\/entry>/gi)]
    : [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)];

  for (const m of matches) {
    const block = m[1];
    const title = getTag(block, "title");

    let link = "";
    const linkHref = block.match(/<link[^>]+href=["']([^"']+)["']/i);
    if (linkHref) link = linkHref[1];
    else link = getTag(block, "link") || getTag(block, "guid");

    const pubDate =
      getTag(block, "pubDate") ||
      getTag(block, "published") ||
      getTag(block, "updated") ||
      "";

    const description = (
      getTag(block, "description") || getTag(block, "summary")
    )
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    let imageUrl = "";
    const enclosure = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
    if (enclosure) imageUrl = enclosure[1];
    if (!imageUrl) {
      const mt = block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i);
      if (mt) imageUrl = mt[1];
    }
    if (!imageUrl) {
      const mc = block.match(/<media:content[^>]+url=["']([^"']+)["']/i);
      if (mc) imageUrl = mc[1];
    }
    if (!imageUrl) {
      const img = block.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (img) imageUrl = img[1];
    }

    const category = getTag(block, "category");

    if (title && link) {
      items.push({ title, link, pubDate, description, imageUrl, category });
    }
  }
  return items;
}

// ---------- HTML scraper (labfeed-style link harvester) ----------
function scrapeLinksFromHtml(html: string, baseUrl: string): any[] {
  const base = new URL(baseUrl);
  const links: any[] = [];
  const seen = new Set<string>();
  const skip = [
    "login",
    "register",
    "contato",
    "sobre",
    "anuncie",
    "privacidade",
    "termos",
    "autor",
    "categoria",
    "tag",
    "page",
    "busca",
    "search",
  ];

  const anchors = [
    ...html.matchAll(
      /<a[^>]+href=["']([^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    ),
  ];

  for (const [, href, rawText] of anchors) {
    const text = decodeEntities(rawText.replace(/<[^>]+>/g, "").trim());
    if (text.length < 20) continue;

    let absUrl: string;
    try {
      absUrl = new URL(href, baseUrl).href;
    } catch {
      continue;
    }

    if (/\.(pdf|jpg|jpeg|png|gif|webp|svg|mp4)$/i.test(absUrl)) continue;
    if (seen.has(absUrl)) continue;
    if (new URL(absUrl).hostname !== base.hostname) continue;

    const lower = absUrl.toLowerCase();
    if (skip.some((s) => lower.includes("/" + s + "/"))) continue;

    seen.add(absUrl);
    links.push({
      title: text,
      link: absUrl,
      pubDate: "",
      description: "",
      imageUrl: "",
      category: "",
    });

    if (links.length >= 25) break;
  }

  return links;
}

// ---------- Trends scraper ----------
async function fetchTrendsBR(): Promise<string[]> {
  try {
    const res = await fetch("https://trends24.in/brazil/", { headers: HEADERS });
    if (!res.ok) return [];
    const html = await res.text();
    const trends = new Set<string>();
    const matches = [
      ...html.matchAll(
        /<a[^>]+class=["'][^"']*trend-link[^"']*["'][^>]*>([^<]+)<\/a>/gi,
      ),
    ];
    for (const m of matches) {
      const t = decodeEntities(m[1].trim());
      if (t && t.length < 60) trends.add(t);
      if (trends.size >= 20) break;
    }
    return [...trends];
  } catch {
    return [];
  }
}

// ---------- Main handler ----------
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const body = await req.json().catch(() => ({}));
    const { url, mode } = body as { url?: string; mode?: string };

    // TRENDS MODE
    if (mode === "trends") {
      const trends = await fetchTrendsBR();
      return new Response(JSON.stringify({ trends }), { headers: jsonHeaders });
    }

    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ error: "URL é obrigatória" }),
        { status: 400, headers: jsonHeaders },
      );
    }

    const res = await fetch(url, {
      headers: HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: `HTTP ${res.status} ao acessar ${url}` }),
        { status: 200, headers: jsonHeaders },
      );
    }

    const text = await res.text();

    // ARTICLE MODE: extrair conteúdo completo de uma página
    if (mode === "article") {
      return new Response(
        JSON.stringify({
          image: extractImageFromHtml(text),
          title: extractTitleFromHtml(text),
          description: extractDescriptionFromHtml(text),
          text: extractArticleText(text),
        }),
        { headers: jsonHeaders },
      );
    }

    // RSS MODE (ou auto-detect)
    const looksLikeFeed =
      text.includes("<rss") ||
      text.includes("<feed") ||
      text.includes("<item") ||
      text.includes("<entry");

    if (mode === "rss" || (!mode && looksLikeFeed)) {
      const items = parseRssXml(text);
      if (items.length > 0) {
        return new Response(
          JSON.stringify({ type: "rss", items, xml: text }),
          { headers: jsonHeaders },
        );
      }
      if (mode === "rss") {
        return new Response(
          JSON.stringify({ error: "Feed não contém itens válidos" }),
          { status: 200, headers: jsonHeaders },
        );
      }
    }

    // SCRAPE MODE: harvest links da página
    const items = scrapeLinksFromHtml(text, url);
    return new Response(
      JSON.stringify({ type: "scrape", items }),
      { headers: jsonHeaders },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ error: `Erro: ${message}` }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
