import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { wp_url, wp_user, wp_app_password } = await req.json();

    if (!wp_url || !wp_user || !wp_app_password) {
      return new Response(
        JSON.stringify({ success: false, error: "Preencha todos os campos de conexão WordPress." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Normalize the WP URL to point to wp-json
    let baseUrl = wp_url.replace(/\/+$/, "");
    // Remove /wp-admin if present
    baseUrl = baseUrl.replace(/\/wp-admin\/?$/, "");
    const apiUrl = `${baseUrl}/wp-json/wp/v2/posts?per_page=1`;

    const credentials = btoa(`${wp_user}:${wp_app_password}`);

    const response = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "Authorization": `Basic ${credentials}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorMsg = "Falha na conexão com WordPress.";
      if (response.status === 401) {
        errorMsg = "Credenciais inválidas. Verifique usuário e App Password.";
      } else if (response.status === 403) {
        errorMsg = "Acesso proibido. Verifique as permissões do usuário.";
      } else if (response.status === 404) {
        errorMsg = "API WordPress não encontrada. Verifique a URL.";
      }
      return new Response(
        JSON.stringify({ success: false, error: errorMsg, status: response.status, details: errorText.substring(0, 200) }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Try to get site info
    const siteInfoUrl = `${baseUrl}/wp-json`;
    const siteRes = await fetch(siteInfoUrl, {
      headers: { "Authorization": `Basic ${credentials}` },
    });
    let siteName = "";
    let siteDescription = "";
    if (siteRes.ok) {
      const siteData = await siteRes.json();
      siteName = siteData.name || "";
      siteDescription = siteData.description || "";
    }

    const posts = await response.json();
    const totalPosts = response.headers.get("X-WP-Total") || String(posts.length);

    return new Response(
      JSON.stringify({
        success: true,
        site_name: siteName,
        site_description: siteDescription,
        total_posts: parseInt(totalPosts),
        message: `Conexão bem-sucedida! Site: ${siteName || baseUrl}`,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: `Erro de rede: ${error.message}` }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
