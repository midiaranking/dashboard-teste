-- Drop apenas tabelas do escopo MAA News (preserva auth, social, wp, etc)
DROP TABLE IF EXISTS public.collection_logs CASCADE;
DROP TABLE IF EXISTS public.articles CASCADE;
DROP TABLE IF EXISTS public.feeds CASCADE;
DROP TABLE IF EXISTS public.settings CASCADE;

-- PORTAIS V2 (recriar — versão antiga tinha muitas colunas WP/social que não usamos no MAA)
DROP TABLE IF EXISTS public.portals CASCADE;
CREATE TABLE public.portals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  description text DEFAULT '',
  color text DEFAULT '#6366f1',
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- FEEDS V2
CREATE TABLE public.feeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  source_type text NOT NULL DEFAULT 'rss',
  active boolean NOT NULL DEFAULT false,
  interval_minutes integer NOT NULL DEFAULT 60,
  active_from time NOT NULL DEFAULT '06:00',
  active_to time NOT NULL DEFAULT '23:59',
  max_age_hours integer NOT NULL DEFAULT 24,
  topic text NOT NULL DEFAULT '',
  category_filter text NOT NULL DEFAULT '',
  pub_mode text NOT NULL DEFAULT 'ai',
  img_mode text NOT NULL DEFAULT 'source',
  ai_provider text NOT NULL DEFAULT 'gemini',
  ai_model text NOT NULL DEFAULT 'gemini-2.5-flash-lite',
  style text NOT NULL DEFAULT 'conteudo_viral_padrao',
  lang text NOT NULL DEFAULT 'pt-BR',
  country text NOT NULL DEFAULT 'Brasil',
  portal_ids uuid[] NOT NULL DEFAULT '{}',
  post_status text NOT NULL DEFAULT 'published',
  custom_prompt text DEFAULT '',
  use_custom_prompt boolean DEFAULT false,
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ARTICLES V2
CREATE TABLE public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_id uuid REFERENCES public.feeds(id) ON DELETE SET NULL,
  feed_name text DEFAULT '',
  source_url text NOT NULL UNIQUE,
  source_domain text DEFAULT '',
  original_title text DEFAULT '',
  original_text text DEFAULT '',
  original_image_url text DEFAULT '',
  original_category text DEFAULT 'Geral',
  original_description text DEFAULT '',
  pub_date timestamptz,
  ai_title text DEFAULT '',
  ai_subtitle text DEFAULT '',
  ai_content_html text DEFAULT '',
  ai_image_url text DEFAULT '',
  ai_provider text DEFAULT '',
  ai_model text DEFAULT '',
  ai_rewritten_at timestamptz,
  final_image_url text DEFAULT '',
  image_source text DEFAULT 'none',
  collection_status text NOT NULL DEFAULT 'collected',
  publish_status text NOT NULL DEFAULT 'pending',
  topic text DEFAULT '',
  word_count integer DEFAULT 0,
  collected_at timestamptz NOT NULL DEFAULT now()
);

-- PUBLICATIONS (texto único por portal)
CREATE TABLE public.publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  portal_id uuid NOT NULL REFERENCES public.portals(id) ON DELETE CASCADE,
  portal_name text DEFAULT '',
  title text DEFAULT '',
  subtitle text DEFAULT '',
  content_html text DEFAULT '',
  image_url text DEFAULT '',
  ai_provider text DEFAULT '',
  ai_model text DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(article_id, portal_id)
);

-- COLLECTION LOGS V2
CREATE TABLE public.collection_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_id uuid REFERENCES public.feeds(id) ON DELETE CASCADE,
  feed_name text DEFAULT '',
  article_id uuid REFERENCES public.articles(id) ON DELETE SET NULL,
  event text NOT NULL,
  message text DEFAULT '',
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- SETTINGS V2
CREATE TABLE public.settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT ''
);

INSERT INTO public.settings (key, value) VALUES
  ('gemini_api_key', ''),
  ('openai_api_key', ''),
  ('default_ai_provider', 'gemini'),
  ('default_gemini_model', 'gemini-2.5-flash-lite'),
  ('default_openai_model', 'gpt-4o-mini'),
  ('default_lang', 'pt-BR'),
  ('default_country', 'Brasil'),
  ('default_style', 'conteudo_viral_padrao'),
  ('default_img_mode', 'source'),
  ('default_interval_minutes', '60'),
  ('history_max', '500'),
  ('prompt_template', '');

-- Portais demo
INSERT INTO public.portals (name, url, description, color) VALUES
  ('Blog Principal', 'https://meublog.com.br', 'Blog de notícias gerais', '#6366f1'),
  ('Blog de Esportes', 'https://esportes.meublog.com.br', 'Cobertura esportiva', '#22c55e');

-- RLS
ALTER TABLE public.portals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Policies (autenticados acessam tudo)
CREATE POLICY "auth all portals" ON public.portals FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth all feeds" ON public.feeds FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth all articles" ON public.articles FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth all publications" ON public.publications FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth select logs" ON public.collection_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth insert logs" ON public.collection_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth all settings" ON public.settings FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "service all logs" ON public.collection_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Triggers updated_at
CREATE TRIGGER trg_portals_updated BEFORE UPDATE ON public.portals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_feeds_updated BEFORE UPDATE ON public.feeds
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.articles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.collection_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.publications;

-- Índices úteis
CREATE INDEX idx_articles_feed ON public.articles(feed_id);
CREATE INDEX idx_articles_collected ON public.articles(collected_at DESC);
CREATE INDEX idx_publications_article ON public.publications(article_id);
CREATE INDEX idx_publications_portal ON public.publications(portal_id);
CREATE INDEX idx_logs_feed ON public.collection_logs(feed_id, created_at DESC);
CREATE INDEX idx_feeds_active ON public.feeds(active, next_run_at);