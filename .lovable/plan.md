

## Coletor Automático de Vídeos (TikTok / Instagram)

Criar um sistema de coleta automática de vídeos análogo ao Coletor RSS: o usuário cadastra **fontes de vídeo** (perfil, hashtag ou trending), define janela horária + intervalo, e um cron baixa os vídeos novos e — se a fonte tiver auto-publicação ligada — joga direto na fila de repostagem para os portais selecionados.

### 1. Nova aba "Fontes" dentro de `/automacao-social`

A página `Coletor de Vídeo` ganha tabs no topo:
- **Fila** (a tela atual de vídeos individuais)
- **Fontes** (novo) — lista + botão "+ Nova fonte"
- **Logs** (novo) — histórico de execuções por fonte

### 2. Cadastro de fonte (modal, parecido com feed RSS)

Campos do modal:

| Campo | Descrição |
|---|---|
| **Nome** | Identificador livre (ex.: "TikTok @gauchaesporte") |
| **Plataforma** | TikTok ou Instagram |
| **Tipo de fonte** | `perfil` / `hashtag` / `trending` |
| **Valor** | URL do perfil, `@usuario`, `#hashtag` ou seleção de categoria/país (para trending) |
| **Ativo** | on/off |
| **Janela ativa** | `active_from` / `active_to` (HH:MM) |
| **Intervalo** | minutos entre coletas |
| **Idade máxima** | em horas (ignora vídeos mais antigos) |
| **Itens por execução** | 1–10 |
| **Portais** | múltipla seleção (mesmo componente do RSS) |
| **Destinos** | Instagram / TikTok (checkboxes) |
| **Auto-publicar** | switch — se ON, abre painel de filtros: |
| ↳ **Filtros virais** (1 ou mais, opcionais) | • Mín. de **views** • Mín. de **likes** • **Top N por engajamento** do ciclo |
| **Prompt da legenda** | usa o padrão Gemini ou custom (igual `use_custom_prompt` do RSS) |
| **Créditos / CTA / Hashtags fixos** | aplicados ao final da legenda |

Vídeos coletados que **não** passam nos filtros virais ficam como `pending` (aparecem na aba Fila para o usuário aprovar manualmente). Os que passam vão direto para `queued` e seguem o pipeline atual de download → ready → scheduled → sent.

### 3. Backend

**Tabela nova** `video_feeds`:
```
id uuid pk
name text
platform text          -- 'tiktok' | 'instagram'
source_type text       -- 'profile' | 'hashtag' | 'trending'
source_value text      -- URL/@user, #hashtag, ou 'BR/sports'
active bool
active_from time, active_to time
interval_minutes int
max_age_hours int
items_per_run int
portal_ids uuid[]
targets text[]         -- ['Instagram','TikTok']
auto_publish bool
filter_min_views int       null
filter_min_likes int       null
filter_top_n int           null
caption_prompt text
caption_credits, caption_cta, caption_hashtags text
last_run_at, next_run_at timestamptz
created_at timestamptz
```

**Tabela nova** `video_collection_logs` (espelha `collection_logs`):
`id, video_feed_id, feed_name, event, message, scheduled_video_id, created_at`.

**Edge function nova** `video-collect-cron` (estrutura igual ao `maa-collect-cron`):
1. Carrega fontes ativas onde `next_run_at <= now()` e dentro da janela horária.
2. Para cada fonte, chama o actor Apify apropriado com o input certo:
   - **Perfil TikTok**: `clockworks/tiktok-scraper` com `profiles: [user]`
   - **Perfil Instagram**: `apify/instagram-scraper` com `directUrls: [profileUrl]`, `resultsType: 'posts'`
   - **Hashtag TikTok**: `clockworks/tiktok-scraper` com `hashtags: [tag]`
   - **Hashtag Instagram**: `apify/instagram-hashtag-scraper`
   - **Trending TikTok**: `clockworks/tiktok-scraper` com `trendingPage: true` + `region`
3. Filtra por `max_age_hours`, deduplica contra `scheduled_videos.url` (URL original).
4. Aplica filtros virais (views/likes/top N) quando `auto_publish = true`.
5. Insere uma linha em `scheduled_videos` para cada combinação **vídeo × portal**, com `status = 'queued'` (auto-publica) ou `'pending'` (manual).
6. Reaproveita o failover de token Apify primário/reserva já existente em `video-download`.
7. Dispara `video-queue-worker` para iniciar downloads.
8. Atualiza `last_run_at` / `next_run_at` e grava log.

**Cron pg_cron**: agendar `video-collect-cron` a cada 5 minutos (mesmo padrão do `maa-collect-cron`).

### 4. UI das tabs

**Aba Fontes** — tabela com colunas: Nome · Plataforma · Tipo · Valor · Portais · Auto · Próx. execução · Última coleta · Ações (Editar / Coletar agora / Ativar-Desativar / Excluir).

**Aba Logs** — lista cronológica de execuções por fonte com badge de evento (`started`, `success`, `duplicate`, `no_news`, `filtered_out`, `error`) — espelha o componente `CollectedNewsList` do MAA.

### 5. Detalhes técnicos

```text
[video-collect-cron] (a cada 5min via pg_cron)
        │
        ├── lê video_feeds ativos / due
        │
        ├── p/ cada fonte → Apify actor (perfil|hashtag|trending)
        │        │
        │        └── token primário → fallback reserva (já existe)
        │
        ├── filtra: max_age + dedupe + (views/likes/top_n se auto)
        │
        ├── INSERT scheduled_videos × portais
        │     status = 'queued'  (auto)  | 'pending' (manual)
        │
        └── aciona video-queue-worker
                    │
                    └── video-download (já existe)
                            ↓
                       baixa, gera legenda, status='ready'
                            ↓
                       agendamento + publicação Buffer
```

- Campo `scheduled_videos.url` continua guardando a URL original pré-download (necessária para dedupe entre execuções e para o reuso entre portais).
- Adiciona coluna opcional `scheduled_videos.video_feed_id uuid` para rastrear de qual fonte automática veio cada vídeo.
- Filtros virais usam os campos do retorno Apify (`playCount`/`diggCount` no TikTok, `videoViewCount`/`likesCount` no Instagram).
- Trending no Instagram não é suportado oficialmente pelo Apify → para Instagram, "Trending" fica desabilitado no select com tooltip explicativo; só TikTok terá essa opção.

### 6. Itens fora do escopo desta entrega

- Métricas pós-publicação por fonte (fica no Métricas global existente).
- Edição em massa de fontes.
- Suporte a YouTube Shorts (pode entrar depois, mesma estrutura).

