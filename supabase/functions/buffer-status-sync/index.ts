// Sincroniza status de vídeos agendados consultando o Buffer GraphQL.
// Estratégia:
//  1) Para cada portal com vídeos "scheduled", descobre a organizationId do Buffer.
//  2) Busca todos os posts com status "sent" e "failed" daquela organização.
//  3) Cruza os IDs com os buffer_post_id locais e atualiza para "sent" / "error".
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUFFER_GQL_URL = "https://api.buffer.com/graphql";

async function getSetting(supa: any, key: string) {
  const { data } = await supa.from("settings").select("value").eq("key", key).maybeSingle();
  return data?.value || "";
}

async function gql(apiKey: string, query: string, variables: Record<string, any> = {}) {
  const r = await fetch(BUFFER_GQL_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  return await r.json();
}

// Descobre a organizationId padrão do usuário da API key
async function fetchOrganizationId(apiKey: string): Promise<string | null> {
  const data = await gql(
    apiKey,
    `query { account { currentOrganization { id } organizations { id } } }`
  );
  if (data.errors) {
    console.warn("[buffer-sync] erro ao buscar organization:", data.errors[0]?.message);
    return null;
  }
  return (
    data?.data?.account?.currentOrganization?.id ||
    data?.data?.account?.organizations?.[0]?.id ||
    null
  );
}

// Busca posts com determinado status na organização. Pagina simples (até 200).
async function fetchPostsByStatus(
  apiKey: string,
  organizationId: string,
  status: string,
  maxPages = 10
): Promise<Array<{ id: string }>> {
  const query = `
    query GetPosts($input: PostsInput!, $after: String) {
      posts(input: $input, after: $after) {
        edges {
          cursor
          node { id }
        }
        pageInfo { hasNextPage endCursor }
      }
    }
  `;
  const all: Array<{ id: string }> = [];
  let cursor: string | null = null;
  for (let i = 0; i < maxPages; i++) {
    const input: any = { organizationId, filter: { status: [status] } };
    const data = await gql(apiKey, query, { input, after: cursor });
    if (data.errors) {
      console.warn(`[buffer-sync] erro posts(${status}):`, data.errors[0]?.message);
      return all;
    }
    const edges = data?.data?.posts?.edges || [];
    for (const e of edges) all.push({ id: e.node.id });
    const pageInfo = data?.data?.posts?.pageInfo;
    if (!pageInfo?.hasNextPage || !pageInfo?.endCursor) break;
    cursor = pageInfo.endCursor;
  }
  return all;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supa = createClient(SUPABASE_URL, SERVICE_KEY);

  try {
    // Só checa vídeos ainda marcados como "scheduled" e que tenham buffer_post_id.
    // Uma vez que o status vira "sent" ou "error", o vídeo deixa de ser checado.
    const { data: videos, error } = await supa
      .from("scheduled_videos")
      .select("id, portal_id, buffer_post_id, scheduled_at, status, portals(buffer_api_key)")
      .eq("status", "scheduled")
      .not("buffer_post_id", "is", null)
      .limit(200);

    if (error) throw error;

    if (!videos || videos.length === 0) {
      return new Response(JSON.stringify({ ok: true, checked: 0, results: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fallbackKey = await getSetting(supa, "buffer_api_key");
    const results: any[] = [];

    // Agrupa videos por API key (uma chamada por chave)
    const byKey = new Map<string, typeof videos>();
    for (const v of videos) {
      const apiKey = (v as any).portals?.buffer_api_key || fallbackKey;
      if (!apiKey) {
        results.push({ id: v.id, skipped: "no_api_key" });
        continue;
      }
      if (!byKey.has(apiKey)) byKey.set(apiKey, [] as any);
      byKey.get(apiKey)!.push(v);
    }

    for (const [apiKey, group] of byKey) {
      const orgId = await fetchOrganizationId(apiKey);
      if (!orgId) {
        for (const v of group) results.push({ id: v.id, skipped: "no_organization" });
        continue;
      }

      const sentPosts = await fetchPostsByStatus(apiKey, orgId, "sent");
      // Tenta vários nomes possíveis do enum para "falha" no Buffer
      const errorPosts = [
        ...(await fetchPostsByStatus(apiKey, orgId, "error")),
        ...(await fetchPostsByStatus(apiKey, orgId, "needs_approval")),
      ];
      const sentIds = new Set(sentPosts.map((p) => p.id));
      const failedIds = new Set(errorPosts.map((p) => p.id));

      for (const v of group) {
        const bid = v.buffer_post_id!;
        let newStatus: string | null = null;
        let errMsg: string | null = null;

        if (sentIds.has(bid)) {
          newStatus = "sent";
        } else if (failedIds.has(bid)) {
          newStatus = "error";
          errMsg = "Buffer reportou falha na postagem";
        }

        if (newStatus) {
          await supa
            .from("scheduled_videos")
            .update({
              status: newStatus,
              sent_at: newStatus === "sent" ? new Date().toISOString() : null,
              error_message: errMsg,
            })
            .eq("id", v.id);
          results.push({ id: v.id, updated: newStatus });
        } else {
          results.push({ id: v.id, kept: true });
        }
      }
    }

    return new Response(JSON.stringify({ ok: true, checked: videos.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("[buffer-sync] erro:", e.message);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
