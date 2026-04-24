import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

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
    const { prompt, style, format, reference_image_url, angle_hint, article_id } = await req.json();

    if (!prompt) {
      return new Response(
        JSON.stringify({ error: "Prompt é obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const styleMap: Record<string, string> = {
      realistic: "hyper-realistic, photographic, ultra-detailed, 4K, DSLR, natural lighting, shallow depth of field",
      editorial: "editorial photography, clean, magazine cover quality, hyper-realistic",
      artistic: "artistic, creative, painterly style",
    };
    const styleDesc = styleMap[style] || styleMap.realistic;
    const formatStr = format || "1200x675";
    const angleHintStr = angle_hint
      ? `: ${angle_hint}`
      : " (for example: wider shot, side view, low angle, behind-the-scenes, over-the-shoulder)";

    // Defaults (fallback se settings não tiver template customizado)
    const DEFAULT_REF = `Use the attached photograph as the absolute visual reference. Recreate the EXACT SAME scene as a new hyper-realistic photograph, but shot from a DIFFERENT camera angle / perspective / focal length{{angle_hint}}.

CRITICAL — you MUST faithfully preserve every visible detail from the reference:
- Same exact people: same faces, same skin tone, same hair color and hairstyle, same body type, same age, same expressions.
- Same exact clothing and uniforms: identical colors, identical patterns, identical sponsor logos, identical jersey numbers, identical text/letters, identical shoes, identical accessories (gloves, armbands, tattoos, jewelry).
- Same exact environment: same stadium / location, same crowd, same lighting conditions (day/night, color temperature), same advertising boards and brand logos visible, same field/ground surface.
- Same moment in time and same mood/action.

Only the camera viewpoint changes. Do NOT invent new people, new logos, new text or new clothing. Do NOT alter jersey numbers, names on the back, or sponsor logos. Keep all written text identical to the reference.

Scene context (news headline for additional context only): "{{prompt}}".
Style: {{style}}. Photojournalistic sports/news photography. Format: {{format}}. No watermark, no captions, no added text overlays.`;

    const DEFAULT_NOREF = `Generate a hyper-realistic photograph illustrating this news headline: "{{prompt}}".
Style: {{style}}. Photojournalistic, no text overlays, no watermarks, no logos. Format: {{format}}.`;

    // Carrega templates customizados das settings
    const supabaseUrlEarly = Deno.env.get("SUPABASE_URL")!;
    const supabaseKeyEarly = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrlEarly, supabaseKeyEarly);
    const { data: settingRows } = await sb
      .from("settings")
      .select("key, value")
      .in("key", ["image_prompt_template", "image_prompt_template_no_ref"]);
    const settingsMap: Record<string, string> = {};
    (settingRows || []).forEach((r: any) => { settingsMap[r.key] = r.value; });

    const refTemplate = settingsMap.image_prompt_template?.trim() || DEFAULT_REF;
    const noRefTemplate = settingsMap.image_prompt_template_no_ref?.trim() || DEFAULT_NOREF;

    const fillVars = (tpl: string) => tpl
      .replaceAll("{{prompt}}", prompt)
      .replaceAll("{{style}}", styleDesc)
      .replaceAll("{{format}}", formatStr)
      .replaceAll("{{angle_hint}}", angleHintStr);

    const textPrompt = reference_image_url ? fillVars(refTemplate) : fillVars(noRefTemplate);

    const userContent: any = reference_image_url
      ? [
          { type: "text", text: textPrompt },
          { type: "image_url", image_url: { url: reference_image_url } },
        ]
      : textPrompt;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: userContent }],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Adicione créditos em Settings > Workspace > Usage." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "Erro ao gerar imagem" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await response.json();
    let imageData = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    // Retry com modelo mais robusto se a primeira tentativa não retornar imagem
    if (!imageData) {
      console.warn("Primeira geração sem imagem. Response:", JSON.stringify(data).slice(0, 800));
      const retryResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-3.1-flash-image-preview",
          messages: [{ role: "user", content: userContent }],
          modalities: ["image", "text"],
        }),
      });
      if (retryResp.ok) {
        const retryData = await retryResp.json();
        imageData = retryData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        if (!imageData) console.warn("Retry também sem imagem:", JSON.stringify(retryData).slice(0, 800));
      } else {
        console.error("Retry falhou:", retryResp.status, await retryResp.text());
      }
    }

    if (!imageData) {
      const finishReason = data.choices?.[0]?.finish_reason;
      const msg = finishReason === "content_filter"
        ? "Imagem bloqueada pelo filtro de conteúdo. Tente outro ângulo ou edite o título."
        : "Não foi possível gerar a imagem. Tente novamente em instantes.";
      return new Response(JSON.stringify({ error: msg }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Upload to Supabase Storage
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Ensure bucket exists
    const { data: buckets } = await supabase.storage.listBuckets();
    if (!buckets?.find(b => b.name === "generated-images")) {
      await supabase.storage.createBucket("generated-images", { public: true });
    }

    // Decode base64 and upload
    const base64Content = imageData.replace(/^data:image\/\w+;base64,/, "");
    const imageBytes = Uint8Array.from(atob(base64Content), c => c.charCodeAt(0));
    const fileName = `img_${Date.now()}.png`;

    const { error: uploadError } = await supabase.storage
      .from("generated-images")
      .upload(fileName, imageBytes, { contentType: "image/png" });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      // Return base64 as fallback
      return new Response(JSON.stringify({ image_url: imageData, prompt }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: publicUrl } = supabase.storage.from("generated-images").getPublicUrl(fileName);

    // Save to imagens_geradas table (history)
    await supabase.from("imagens_geradas").insert({
      prompt,
      style: style || "realistic",
      format: format || "1080x1080",
      image_url: publicUrl.publicUrl,
      status: "completed",
      news_id: article_id || null,
    });

    return new Response(JSON.stringify({ image_url: publicUrl.publicUrl, prompt }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-image error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
