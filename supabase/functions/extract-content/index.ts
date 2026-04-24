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
    const { url, type } = await req.json();

    if (!url || !type) {
      return new Response(
        JSON.stringify({ error: "URL e tipo são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = type === "youtube"
      ? `Você é um jornalista especializado em criar notícias a partir de vídeos do YouTube.
Dado o link de um vídeo do YouTube, crie uma notícia completa baseada no conteúdo provável do vídeo.
Analise a URL para extrair informações como o ID do vídeo e canal.
Gere um título jornalístico atraente, um subtítulo complementar, e um conteúdo noticioso completo com pelo menos 4 parágrafos.
Sugira também 3-5 tags relevantes e uma categoria apropriada.`
      : `Você é um jornalista especializado em reescrever e criar notícias a partir de links da web.
Dado o link de uma notícia ou artigo, crie uma notícia original e completa baseada no conteúdo provável da fonte.
Analise a URL para extrair informações sobre o domínio, tema e contexto.
Gere um título jornalístico atraente, um subtítulo complementar, e um conteúdo noticioso completo com pelo menos 4 parágrafos.
Sugira também 3-5 tags relevantes e uma categoria apropriada.`;

    const userPrompt = type === "youtube"
      ? `Crie uma notícia completa baseada neste vídeo do YouTube: ${url}`
      : `Crie uma notícia completa baseada neste link: ${url}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_news",
              description: "Gera uma notícia estruturada a partir de uma URL",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Título da notícia" },
                  subtitle: { type: "string", description: "Subtítulo da notícia" },
                  content: { type: "string", description: "Conteúdo completo da notícia em texto formatado" },
                  category: { type: "string", description: "Categoria da notícia (ex: Tecnologia, Política, Economia)" },
                  tags: {
                    type: "array",
                    items: { type: "string" },
                    description: "Tags relevantes para a notícia",
                  },
                },
                required: ["title", "subtitle", "content", "category", "tags"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_news" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos insuficientes. Adicione créditos em Settings > Workspace > Usage." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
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
        JSON.stringify({ error: "Não foi possível gerar a notícia" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const newsData = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(newsData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-content error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
