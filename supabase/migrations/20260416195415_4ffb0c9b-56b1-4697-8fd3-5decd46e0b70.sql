-- 1) Config do feed: como reescrever / próximas etapas
ALTER TABLE public.feeds_rss
  ADD COLUMN IF NOT EXISTS rewrite_mode text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS auto_generate_image boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_publish boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'rss';

-- 2) Estado do item dentro do pipeline
ALTER TABLE public.news
  ADD COLUMN IF NOT EXISTS pipeline_stage text NOT NULL DEFAULT 'collected',
  ADD COLUMN IF NOT EXISTS pipeline_error text,
  ADD COLUMN IF NOT EXISTS rewrite_model text,
  ADD COLUMN IF NOT EXISTS image_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS publish_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS wp_post_id text,
  ADD COLUMN IF NOT EXISTS wp_post_url text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Trigger updated_at em news (reaproveitando função existente)
DROP TRIGGER IF EXISTS update_news_updated_at ON public.news;
CREATE TRIGGER update_news_updated_at
BEFORE UPDATE ON public.news
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Índices úteis para o Kanban / consultas do pipeline
CREATE INDEX IF NOT EXISTS idx_news_pipeline_stage ON public.news(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_news_feed_id ON public.news(feed_id);
CREATE INDEX IF NOT EXISTS idx_news_portal_pipeline ON public.news(portal_id, pipeline_stage);