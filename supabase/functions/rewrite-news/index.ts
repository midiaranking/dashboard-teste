import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const styleMap: Record<string, string> = {
  conteudo_viral_padrao: "Conteúdo viral padrão — chamativo, engajante, otimizado para cliques",
  jornalistico: "Jornalístico — formal, factual, neutro",
  artigo_blog: "Artigo de blog — informativo, pessoal, detalhado",
  noticia_curta: "Notícia curta — direto ao ponto, 2-3 parágrafos",
  review: "Review — análise crítica, prós e contras",
  nota: "Nota — brevíssimo, 1-2 parágrafos",
  formal: "formal e profissional",
  informal: "informal e acessível",
  neutral: "neutro e objetivo",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      title,
      content,
      tone,
      length,
      style,
      fonte_conteudo1,
      fonte_conteudo2,
      fonte_conteudo3,
      keyword,
      idioma,
      pais,
      pauta,
    } = await req.json();

    const sourceContent = fonte_conteudo1 || content;
    const newsTitle = pauta || title;

    if (!newsTitle || !sourceContent) {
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
    const estilo = styleMap[style || tone || "conteudo_viral_padrao"] || styleMap.conteudo_viral_padrao;

    const systemPrompt = `Você é um redator jornalístico e sempre responde em JSON válido.
Retorne apenas {"title","subtitle","content_html","tags"}.
Escreva com clareza, factualidade e boa legibilidade.
IMPORTANTE: Não escreva códigos de idioma como "pt-BR", "en-US" em nenhuma parte da resposta.
Comece SEMPRE o título diretamente com o conteúdo.`;

    let userPrompt = `(Pauta=${newsTitle})
(fonte_conteudo1=${sourceContent.slice(0, 6000)})`;

    if (fonte_conteudo2) userPrompt += `\n(fonte_conteudo2=${fonte_conteudo2.slice(0, 3000)})`;
    if (fonte_conteudo3) userPrompt += `\n(fonte_conteudo3=${fonte_conteudo3.slice(0, 3000)})`;

    userPrompt += `
(estilo=${estilo})
(palavra-chave-alvo:${kw})

## Você é um jornalista que escreve notícias no idioma ${lang} do país ${country} com base em fontes recebidas. Produza uma matéria original e fácil de entender, especialista em rankear no Google Discover.

## Para a pauta acima, elabore um título de cauda longa altamente chamativo e otimizado para SEO de entidades e interesses para o Google Discover.

## Com base nas fontes, escreva uma notícia original com cerca da mesma quantidade de palavras do fonte_conteudo1, estruturada em título, subtítulo h2 e até 4 subtítulos h3.

## Comece o conteúdo com um h2 (~150 caracteres), depois uma lead de 3 parágrafos curtos introduzindo o conteúdo.

## Cite as fontes atribuindo corretamente a origem. Exemplo: "conforme informação divulgada pelo G1". Faça essa citação ao final da lead.

## Utilize a palavra-chave-alvo no título, no subtítulo e distribuída ao longo do texto. Use negritos com <b> em palavras importantes.

## Parágrafos curtos, ~150 a 250 caracteres cada. Prefira texto corrido em vez de listas.

## Use vírgulas em vez de travessões. Nunca use — para separar frases.

## Nunca coloque <h1> dentro do content_html. O <h2> (subtítulo) sempre entra dentro do content_html.

## HTML permitido: <h2>, <h3>, <p>, <b>, <em>, <ul>, <li>, <a>. Sem <html>, <body>, <script>, <style>.`;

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
              name: "rewrite_news",
              description: "Retorna a notícia reescrita de forma estruturada",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Título SEO de cauda longa" },
                  subtitle: { type: "string", description: "Subtítulo h2 ~150 caracteres" },
                  content_html: { type: "string", description: "Conteúdo HTML completo com h2, h3, p, b" },
                  tags: { type: "array", items: { type: "string" }, description: "5-8 tags relevantes" },
                },
                required: ["title", "subtitle", "content_html", "tags"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "rewrite_news" } },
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
        JSON.stringify({ error: "Não foi possível reescrever a notícia" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rewritten = JSON.parse(toolCall.function.arguments);

    // Clean language codes from beginning
    if (rewritten.title) {
      rewritten.title = rewritten.title.replace(/^([a-z]{2}-[A-Z]{2})\s*[>:\-–—]?\s*/u, '');
    }
    if (rewritten.subtitle) {
      rewritten.subtitle = rewritten.subtitle.replace(/^([a-z]{2}-[A-Z]{2})\s*[>:\-–—]?\s*/u, '');
    }

    // Map content_html to content for backward compatibility
    return new Response(JSON.stringify({
      title: rewritten.title,
      subtitle: rewritten.subtitle,
      content: rewritten.content_html,
      content_html: rewritten.content_html,
      tags: rewritten.tags,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("rewrite-news error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
