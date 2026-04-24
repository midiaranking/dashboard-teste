import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();

    const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

    if (!url || typeof url !== "string") {
      return new Response(JSON.stringify({ error: "URL é obrigatória" }), {
        status: 200,
        headers: jsonHeaders,
      });
    }

    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; NewsBot/1.0; +https://lovable.dev)",
        Accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: `Feed retornou HTTP ${response.status}` }),
        { status: 200, headers: jsonHeaders },
      );
    }

    const xmlText = await response.text();

    if (!xmlText.includes("<item") && !xmlText.includes("<entry")) {
      return new Response(
        JSON.stringify({ error: "Resposta não contém itens RSS/Atom válidos" }),
        { status: 200, headers: jsonHeaders },
      );
    }

    return new Response(JSON.stringify({ xml: xmlText }), {
      status: 200,
      headers: jsonHeaders,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ error: `Erro interno: ${message}` }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
