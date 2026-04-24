// RSS fetching com múltiplas estratégias de fallback (CORS proxies + direto)

export interface RSSItem {
  title: string;
  link: string;
  pubDate: string;
  description: string;
  imageUrl?: string;
  /** Alias retrocompatível para imageUrl */
  thumbnail?: string;
  enclosure?: { link?: string };
  categories?: string[];
}

/** Alias retrocompatível */
export type RssItem = RSSItem;

// ---------- Helpers ----------

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function stripHtml(html: string): string {
  return (html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export function countWords(html: string): number {
  const text = stripHtml(html);
  if (!text) return 0;
  return text.split(/\s+/).length;
}

// ---------- XML parsing ----------

function parseXML(xmlText: string): RSSItem[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");

  const parseError = doc.querySelector("parsererror");
  if (parseError) throw new Error("XML inválido");

  const items = Array.from(doc.querySelectorAll("item, entry"));
  if (items.length === 0) throw new Error("Nenhum item encontrado no feed");

  return items.map((item) => {
    const title = item.querySelector("title")?.textContent?.trim() || "(sem título)";

    const linkEl = item.querySelector("link");
    const link =
      linkEl?.getAttribute("href") ||
      linkEl?.textContent?.trim() ||
      item.querySelector("guid")?.textContent?.trim() ||
      "";

    const pubDate =
      item.querySelector("pubDate")?.textContent?.trim() ||
      item.querySelector("published")?.textContent?.trim() ||
      item.querySelector("updated")?.textContent?.trim() ||
      new Date().toISOString();

    const description =
      item.querySelector("description")?.textContent?.trim() ||
      item.querySelector("summary")?.textContent?.trim() ||
      item.querySelector("content")?.textContent?.trim() ||
      "";

    const enclosure = item.querySelector('enclosure[type^="image"]');
    const mediaContent = item.querySelector('content[medium="image"], content[type^="image"]');
    const mediaThumbnail = item.querySelector("thumbnail");
    let imageUrl =
      enclosure?.getAttribute("url") ||
      mediaContent?.getAttribute("url") ||
      mediaThumbnail?.getAttribute("url") ||
      undefined;

    if (!imageUrl && description) {
      const imgMatch = description.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch) imageUrl = imgMatch[1];
    }

    return {
      title,
      link,
      pubDate,
      description,
      imageUrl,
      thumbnail: imageUrl,
      enclosure: imageUrl ? { link: imageUrl } : undefined,
    };
  });
}

// ---------- Strategies ----------

async function fetchViaEdge(url: string): Promise<RSSItem[]> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.functions.invoke("rss-proxy", {
    body: { url },
  });
  if (error) throw new Error(`edge: ${error.message}`);
  if (data?.error) throw new Error(`edge: ${data.error}`);
  if (!data?.xml) throw new Error("edge: sem XML");
  return parseXML(data.xml);
}

async function fetchViaRss2Json(url: string, count = 20): Promise<RSSItem[]> {
  const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}&count=${count}`;
  const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`rss2json HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== "ok") throw new Error(`rss2json: ${data.message || "erro desconhecido"}`);
  return (data.items || []).map((it: any) => {
    const img = it.enclosure?.link || it.thumbnail || undefined;
    return {
      title: it.title || "",
      link: it.link || it.guid || "",
      pubDate: it.pubDate || new Date().toISOString(),
      description: it.description || it.content || "",
      imageUrl: img,
      thumbnail: img,
      enclosure: img ? { link: img } : undefined,
      categories: it.categories,
    };
  });
}

async function fetchViaAllOrigins(url: string): Promise<RSSItem[]> {
  const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
  const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`allorigins HTTP ${res.status}`);
  const data = await res.json();
  if (!data.contents) throw new Error("allorigins: resposta vazia");
  return parseXML(data.contents);
}

async function fetchViaCorsProxy(url: string): Promise<RSSItem[]> {
  const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
  const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`corsproxy HTTP ${res.status}`);
  const text = await res.text();
  return parseXML(text);
}

async function fetchDirect(url: string): Promise<RSSItem[]> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  });
  if (!res.ok) throw new Error(`direct HTTP ${res.status}`);
  const text = await res.text();
  return parseXML(text);
}

// ---------- Main exports ----------

export async function fetchRSSFeed(url: string, count = 20): Promise<RSSItem[]> {
  const strategies = [
    { name: "edge", fn: () => fetchViaEdge(url) },
    { name: "rss2json", fn: () => fetchViaRss2Json(url, count) },
    { name: "allorigins", fn: () => fetchViaAllOrigins(url) },
    { name: "corsproxy", fn: () => fetchViaCorsProxy(url) },
    { name: "direct", fn: () => fetchDirect(url) },
  ];

  const errors: string[] = [];

  for (const strategy of strategies) {
    try {
      const items = await strategy.fn();
      if (items.length > 0) {
        console.log(`[RSS] Sucesso via ${strategy.name} para ${url}`);
        return items.slice(0, count);
      }
      errors.push(`${strategy.name}: 0 itens`);
    } catch (err: any) {
      const msg = err?.message || String(err);
      errors.push(`${strategy.name}: ${msg}`);
      console.warn(`[RSS] Falha ${strategy.name} (${url}):`, msg);
    }
  }

  throw new Error(`Falha após 4 tentativas. ${errors.join(" | ")}`);
}

/** Alias retrocompatível usado pelo restante do app */
export const fetchRss = fetchRSSFeed;
