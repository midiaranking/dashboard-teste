// Regenera o título e a legenda viral de um vídeo já baixado, usando Gemini.
// Entrada: { video_id }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") || "";

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"];
const geminiUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

function buildPrompt(originalCaption: string, creator: string) {
  return `Você é um estrategista de conteúdo especializado em crescimento viral para TikTok e Instagram, com foco em maximizar retenção e comentários.

Sua tarefa é analisar o vídeo e criar uma legenda altamente otimizada.

Legenda original:
${(originalCaption || "").slice(0, 500)}

Perfil de origem do vídeo (para créditos obrigatórios):
@${creator || "desconhecido"}

----------------------------------------
ETAPA 1 (ANÁLISE INTERNA – OBRIGATÓRIA)

Classifique o estilo principal em apenas UM:

POLÊMICO → gera debate, opinião forte  
NARRATIVO → conta situação ou história  
MEME → engraçado, leve, irônico  

NÃO misturar estilos.

----------------------------------------
ETAPA 2 (ANÁLISE DE RETENÇÃO)

Avalie o potencial do vídeo:

ALTA RETENÇÃO → impactante, prende nos primeiros segundos  
MÉDIA RETENÇÃO → interessante, mas não extremamente forte  
BAIXA RETENÇÃO → precisa de ajuda no gancho  

----------------------------------------
ETAPA 3 (ESTRATÉGIA BASEADA NA RETENÇÃO)

Se ALTA RETENÇÃO:
- Hook mais direto e curto possível
- Criar curiosidade mínima (o vídeo já segura)

Se MÉDIA RETENÇÃO:
- Hook com curiosidade moderada
- Criar leve tensão ou dúvida

Se BAIXA RETENÇÃO:
- Hook forte e chamativo
- Pode usar choque, exagero ou provocação

----------------------------------------
ETAPA 4 (CRIAÇÃO DA LEGENDA)

Aplicar estilo + estratégia de retenção:

POLÊMICO:
- Frase forte/opinião
- Pergunta que divide

NARRATIVO:
- Sensação de história
- Pergunta reflexiva

MEME:
- Engraçado/irônico
- Pergunta leve

----------------------------------------
⚠️ REGRA MAIS IMPORTANTE

A legenda DEVE ser extremamente curta.

----------------------------------------
📏 ESTRUTURA OBRIGATÓRIA

TÍTULO (máx. 4 palavras)

(linha em branco)

HOOK (1 linha, máx. 12 palavras)

PERGUNTA (1 linha, máx. 12 palavras)

(linha em branco)

🎥 Créditos: @${creator || "desconhecido"}

(linha em branco)

HASHTAGS (3 a 6 no máximo)

----------------------------------------
🚫 PROIBIDO

- Mais de 3 frases (excluindo hashtags)
- Frases longas
- Explicações
- Texto descritivo
- Emoji em excesso
- Frases genéricas

----------------------------------------
✅ OBRIGATÓRIO

- Curiosidade imediata
- Linguagem natural
- Fácil leitura (menos de 3 segundos)
- Incentivar comentários

----------------------------------------
⚠️ VALIDAÇÃO FINAL (CRÍTICA)

Antes de responder:

- Contar frases → máximo 3
- Conferir tamanho → frases curtas
- Garantir leitura rápida

Se falhar:
→ REESCREVER automaticamente

Se ainda estiver longo:
→ REDUZIR novamente

----------------------------------------
⚠️ REGRA ABSOLUTA

Se passar de 3 frases, está ERRADO.

----------------------------------------
⚠️ SAÍDA FINAL

- Retorne APENAS o texto final
- NÃO explique nada
- NÃO use aspas
- NÃO quebre o formato`;
}

async function callGemini(prompt: string): Promise<{ title: string; caption: string }> {
  if (!GEMINI_KEY) throw new Error("GEMINI_API_KEY não configurada");

  const MAX_TRIES = (model: string) => (model === GEMINI_MODELS[0] ? 10 : 5);
  const WAIT_MS = 10_000;

  for (const model of GEMINI_MODELS) {
    let overloaded = false;
    const tries = MAX_TRIES(model);
    for (let i = 1; i <= tries; i++) {
      try {
        const r = await fetch(`${geminiUrl(model)}?key=${GEMINI_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.9, maxOutputTokens: 4096 },
          }),
          signal: AbortSignal.timeout(60_000),
        });

        if (r.status === 503 || r.status === 429) {
          overloaded = true;
          if (i < tries) {
            console.warn(`[Gemini:${model}] Tentativa ${i} falhou (${r.status}). Aguardando ${WAIT_MS}ms...`);
            await new Promise((res) => setTimeout(res, WAIT_MS));
            continue;
          }
          console.warn(`[Gemini:${model}] Sobrecarga persistente. Tentando próximo modelo…`);
          break;
        }
        if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);

        const data = await r.json();
        const candidate = data?.candidates?.[0];
        const raw: string = candidate?.content?.parts?.[0]?.text || "";
        const finishReason = candidate?.finishReason || "";
        console.log(`[Gemini:${model}] finishReason=${finishReason} chars=${raw.length}`);
        const clean = raw
          .replace(/^```[a-z]*\n?/gm, "")
          .replace(/^```$/gm, "")
          .replace(/^\s*\(linha em branco\)\s*$/gim, "")
          .replace(/^\s*(?:TÍTULO|TITULO|LEGENDA|HOOK|PERGUNTA|HASHTAGS)\s*(?:\([^)]*\))?\s*[:\-–]?\s*$/gim, "")
          .replace(/^(\s*)(?:HOOK|PERGUNTA|HASHTAGS)\s*(?:\([^)]*\))?\s*[:\-–]\s+/gim, "$1")
          .replace(/\n{3,}/g, "\n\n")
          .trim();

        const allLines = clean.split("\n");
        const firstNonEmpty = allLines.findIndex((l) => l.trim().length > 0);
        const title = (allLines[firstNonEmpty] || "").trim().slice(0, 80);
        const caption = allLines.slice(firstNonEmpty + 1).join("\n").replace(/^\n+/, "").slice(0, 2000);
        if (model !== GEMINI_MODELS[0]) console.info(`[Gemini] Legenda gerada com modelo alternativo: ${model}`);
        return { title, caption };
      } catch (err) {
        if (i === tries) {
          if (overloaded) break;
          throw err;
        }
        console.warn(`[Gemini:${model}] Erro tentativa ${i}: ${(err as Error).message}. Retentando...`);
        await new Promise((res) => setTimeout(res, WAIT_MS));
      }
    }
  }
  throw new Error("Todos os modelos Gemini estão indisponíveis no momento. Tente novamente em alguns minutos.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supa = createClient(SUPABASE_URL, SERVICE_KEY);

  try {
    const { video_id } = await req.json();
    if (!video_id) throw new Error("video_id obrigatório");

    const { data: video, error } = await supa
      .from("scheduled_videos")
      .select("id, caption, creator, title")
      .eq("id", video_id)
      .single();
    if (error) throw error;

    const prompt = buildPrompt(video.caption || video.title || "", video.creator || "");
    const result = await callGemini(prompt);

    return new Response(JSON.stringify({ ok: true, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});