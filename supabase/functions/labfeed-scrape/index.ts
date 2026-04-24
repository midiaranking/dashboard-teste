import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url, selector, max_items } = await req.json();

    if (!url) {
      return new Response(
        JSON.stringify({ error: "URL é obrigatória" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Step 1: Fetch the page HTML
    const pageResponse = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    });

    if (!pageResponse.ok) {
      return new Response(
        JSON.stringify({ error: `Falha ao acessar a URL: ${pageResponse.status}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const html = await pageResponse.text();
    // Limit HTML to ~30k chars to fit in context
    const trimmedHtml = html.substring(0, 30000);

    const itemLimit = max_items || 10;

    // Step 2: Use AI to extract structured articles from the HTML
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `Você é um extrator de conteúdo web especializado. Dado o HTML de uma página, extraia os artigos/notícias encontrados e retorne como itens de feed RSS sintético.
Para cada artigo encontrado, extraia: título, link (URL completa), resumo/descrição, data de publicação (se disponível), categoria e autor (se disponível).
Retorne no máximo ${itemLimit} itens. Priorize os mais recentes.
Se o HTML contiver seletores CSS específicos informados pelo usuário, priorize esses elementos.
${selector ? `Seletor CSS fornecido pelo usuário: ${selector}` : ""}
A URL base do site é: ${url}`
          },
          {
            role: "user",
            content: `Extraia os artigos/notícias do seguinte HTML e retorne como feed RSS sintético:\n\n${trimmedHtml}`
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_feed_items",
              description: "Extrai itens de feed RSS sintético de uma página HTML",
              parameters: {
                type: "object",
                properties: {
                  site_title: { type: "string", description: "Nome/título do site" },
                  site_description: { type: "string", description: "Descrição do site" },
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string", description: "Título do artigo" },
                        link: { type: "string", description: "URL completa do artigo" },
                        description: { type: "string", description: "Resumo do artigo" },
                        pub_date: { type: "string", description: "Data de publicação ISO 8601" },
                        category: { type: "string", description: "Categoria do artigo" },
                        author: { type: "string", description: "Autor do artigo" },
                      },
                      required: ["title", "link", "description"],
                    },
                    description: "Lista de artigos extraídos",
                  },
                },
                required: ["site_title", "items"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "extract_feed_items" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "Erro ao processar com IA" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall) {
      return new Response(
        JSON.stringify({ error: "Não foi possível extrair itens da página" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const feedData = JSON.parse(toolCall.function.arguments);

    // Build RSS XML
    const rssXml = buildRssXml(url, feedData);

    return new Response(JSON.stringify({ ...feedData, rss_xml: rssXml }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("labfeed-scrape error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function buildRssXml(url: string, feedData: any): string {
  const items = (feedData.items || [])
    .map((item: any) => `    <item>
      <title><![CDATA[${item.title}]]></title>
      <link>${item.link}</link>
      <description><![CDATA[${item.description || ""}]]></description>
      ${item.pub_date ? `<pubDate>${item.pub_date}</pubDate>` : ""}
      ${item.category ? `<category>${item.category}</category>` : ""}
      ${item.author ? `<author>${item.author}</author>` : ""}
    </item>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${feedData.site_title || "LabFeed"}</title>
    <link>${url}</link>
    <description>${feedData.site_description || "Feed sintético gerado pelo LabFeed"}</description>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;
}
