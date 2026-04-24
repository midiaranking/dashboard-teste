// Worker da fila de vídeos: chama video-download em modo "process" enquanto houver
// vídeos "queued". Roda 1 por vez (a RPC claim_next_video_for_download garante).
// É chamado: (a) pelo front após enqueue, (b) por cron a cada 1min como rede de segurança.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const MAX_ITERATIONS = 5; // segurança contra loop infinito por execução

async function callDownload(videoId?: string) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/video-download`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify({ mode: "process", ...(videoId ? { video_id: videoId } : {}) }),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supa = createClient(SUPABASE_URL, SERVICE_KEY);

  try {
    const body = await req.json().catch(() => ({}));
    const forcedId: string | undefined = body.video_id;

    // Se o usuário pediu "Baixar agora" um id específico
    if (forcedId) {
      const result = await callDownload(forcedId);
      return new Response(JSON.stringify({ forced: true, result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Caso contrário, processa fila enquanto houver itens (até MAX_ITERATIONS)
    const processed: any[] = [];
    for (let i = 0; i < MAX_ITERATIONS; i++) {
      // Verifica se já tem alguém baixando -> sai
      const { data: busy } = await supa
        .from("scheduled_videos")
        .select("id")
        .eq("status", "downloading")
        .limit(1);
      if (busy && busy.length > 0) {
        processed.push({ skipped: true, reason: "another download in progress" });
        break;
      }

      // Verifica se há fila
      const { data: queued } = await supa
        .from("scheduled_videos")
        .select("id")
        .eq("status", "queued")
        .limit(1);
      if (!queued || queued.length === 0) break;

      const result = await callDownload();
      processed.push(result);

      // Se a RPC não pegou nada (pode ter sido outro worker), sai
      if (result.status !== 200) break;
      if ((result.data as any)?.skipped) break;
    }

    return new Response(JSON.stringify({ processed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
