import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { portal_id, title, subtitle, content_html, category, post_status, image_url } = await req.json();

    if (!portal_id || !title || !content_html) {
      return new Response(
        JSON.stringify({ success: false, error: "portal_id, title e content_html são obrigatórios." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get portal WP credentials
    const { data: portal, error: portalErr } = await sb
      .from("portals")
      .select("wp_url, wp_user, wp_app_password, name")
      .eq("id", portal_id)
      .single();

    if (portalErr || !portal) {
      return new Response(
        JSON.stringify({ success: false, error: "Portal não encontrado." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!portal.wp_url || !portal.wp_user || !portal.wp_app_password) {
      return new Response(
        JSON.stringify({ success: false, error: `Portal "${portal.name}" não tem credenciais WordPress configuradas.` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let baseUrl = portal.wp_url.replace(/\/+$/, "").replace(/\/wp-admin\/?$/, "");
    const credentials = btoa(`${portal.wp_user}:${portal.wp_app_password}`);
    const headers = {
      "Authorization": `Basic ${credentials}`,
      "Content-Type": "application/json",
    };

    // Upload featured image if provided
    let featuredMediaId: number | undefined;
    if (image_url) {
      try {
        const imgRes = await fetch(image_url);
        if (imgRes.ok) {
          const imgBlob = await imgRes.blob();
          const ext = image_url.split(".").pop()?.split("?")[0] || "jpg";
          const filename = `maa-${Date.now()}.${ext}`;
          const uploadRes = await fetch(`${baseUrl}/wp-json/wp/v2/media`, {
            method: "POST",
            headers: {
              "Authorization": `Basic ${credentials}`,
              "Content-Disposition": `attachment; filename="${filename}"`,
              "Content-Type": imgBlob.type || "image/jpeg",
            },
            body: imgBlob,
          });
          if (uploadRes.ok) {
            const media = await uploadRes.json();
            featuredMediaId = media.id;
          }
        }
      } catch (e) {
        console.error("Image upload failed:", e);
      }
    }

    // Find or create category in WP
    let wpCategoryIds: number[] = [];
    if (category) {
      try {
        const catSearch = await fetch(
          `${baseUrl}/wp-json/wp/v2/categories?search=${encodeURIComponent(category)}&per_page=1`,
          { headers }
        );
        if (catSearch.ok) {
          const cats = await catSearch.json();
          if (cats.length > 0) {
            wpCategoryIds = [cats[0].id];
          } else {
            const createCat = await fetch(`${baseUrl}/wp-json/wp/v2/categories`, {
              method: "POST",
              headers,
              body: JSON.stringify({ name: category }),
            });
            if (createCat.ok) {
              const newCat = await createCat.json();
              wpCategoryIds = [newCat.id];
            }
          }
        }
      } catch (e) {
        console.error("Category handling failed:", e);
      }
    }

    // Build full content with subtitle
    let fullContent = content_html;
    if (subtitle) {
      fullContent = `<h2>${subtitle}</h2>\n${content_html}`;
    }

    // Create the post
    const postBody: Record<string, unknown> = {
      title,
      content: fullContent,
      status: post_status || "draft",
    };
    if (wpCategoryIds.length > 0) postBody.categories = wpCategoryIds;
    if (featuredMediaId) postBody.featured_media = featuredMediaId;

    const postRes = await fetch(`${baseUrl}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers,
      body: JSON.stringify(postBody),
    });

    if (!postRes.ok) {
      const errText = await postRes.text();
      return new Response(
        JSON.stringify({ success: false, error: `Erro ao publicar: HTTP ${postRes.status}`, details: errText.substring(0, 300) }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const post = await postRes.json();

    return new Response(
      JSON.stringify({
        success: true,
        post_id: post.id,
        post_url: post.link,
        post_status: post.status,
        portal_name: portal.name,
        message: `Publicado com sucesso em ${portal.name}!`,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("publish-wp error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
