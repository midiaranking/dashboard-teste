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
    const { title, content, keyword, idioma, pais } = await req.json();

    if (!title || !content) {
      return new Response(
        JSON.stringify({ error: "Título e conteúdo são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const lang = idioma || "pt-BR";
    const country = pais || "Brasil";
    const kw = keyword || "";

    const systemPrompt = `Você é um assistente de SEO. Idioma: ${lang}. País: ${country}.
Sempre responda em JSON válido. Nunca inclua códigos de idioma como "pt-BR>" no início.`;

    const userPrompt = `Otimize SEO para o post abaixo. Gere EXCLUSIVAMENTE JSON com:
- slug (kebab-case, com a palavra-chave, sem stopwords, sem acentos)
- meta_description (até 160 caracteres, atrativa no idioma ${lang})
- tags (lista com 5 a 8 termos curtos relevantes)
- title_options (lista com 5 títulos virais de 120-160 caracteres)

Palavra-chave: "${kw}"
TÍTULO: ${title}
CONTEÚDO: ${content.slice(0, 3000)}`;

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
              name: "generate_seo",
              description: "Retorna dados SEO estruturados",
              parameters: {
                type: "object",
                properties: {
                  slug: { type: "string", description: "Slug SEO-friendly em kebab-case" },
                  meta_description: { type: "string", description: "Meta descrição até 160 chars" },
                  tags: { type: "array", items: { type: "string" }, description: "5-8 tags relevantes" },
                  title_options: { type: "array", items: { type: "string" }, description: "5 títulos virais alternativos" },
                },
                required: ["slug", "meta_description", "tags", "title_options"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_seo" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "Erro ao gerar SEO" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall) {
      return new Response(JSON.stringify({ error: "Não foi possível gerar SEO" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const seoData = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(seoData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-seo error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
