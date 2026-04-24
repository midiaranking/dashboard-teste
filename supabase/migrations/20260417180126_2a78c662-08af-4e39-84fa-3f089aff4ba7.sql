-- portals: colunas legadas
ALTER TABLE public.portals
  ADD COLUMN IF NOT EXISTS reach integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS type text DEFAULT 'wordpress',
  ADD COLUMN IF NOT EXISTS wp_url text,
  ADD COLUMN IF NOT EXISTS wp_user text,
  ADD COLUMN IF NOT EXISTS wp_app_password text,
  ADD COLUMN IF NOT EXISTS meta_app_id text,
  ADD COLUMN IF NOT EXISTS meta_app_secret text,
  ADD COLUMN IF NOT EXISTS integration_status jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS primary_color text DEFAULT '#FFD700',
  ADD COLUMN IF NOT EXISTS secondary_color text DEFAULT '#1a1a1a',
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS social_template text DEFAULT 'default';

-- feeds: colunas legadas
ALTER TABLE public.feeds
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Geral',
  ADD COLUMN IF NOT EXISTS source_brand text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS items_per_run integer NOT NULL DEFAULT 3;

-- articles: aliases legados
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS subtitle text,
  ADD COLUMN IF NOT EXISTS content_html text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS category text DEFAULT 'Geral',
  ADD COLUMN IF NOT EXISTS lang text DEFAULT 'pt-BR',
  ADD COLUMN IF NOT EXISTS country text DEFAULT 'Brasil',
  ADD COLUMN IF NOT EXISTS pub_mode text DEFAULT 'ai',
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS published_at timestamptz DEFAULT now();

-- Trigger: sincroniza aliases (title <-> ai_title/original_title) ao inserir/atualizar
CREATE OR REPLACE FUNCTION public.sync_article_aliases()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- title: prefere ai_title, senão original_title
  IF NEW.title IS NULL OR NEW.title = '' THEN
    NEW.title := COALESCE(NULLIF(NEW.ai_title, ''), NEW.original_title);
  END IF;
  IF NEW.subtitle IS NULL OR NEW.subtitle = '' THEN
    NEW.subtitle := NEW.ai_subtitle;
  END IF;
  IF NEW.content_html IS NULL OR NEW.content_html = '' THEN
    NEW.content_html := NEW.ai_content_html;
  END IF;
  IF NEW.image_url IS NULL OR NEW.image_url = '' THEN
    NEW.image_url := NEW.final_image_url;
  END IF;
  IF NEW.category IS NULL OR NEW.category = '' OR NEW.category = 'Geral' THEN
    NEW.category := COALESCE(NULLIF(NEW.original_category, ''), 'Geral');
  END IF;
  IF NEW.published_at IS NULL THEN
    NEW.published_at := COALESCE(NEW.pub_date, NEW.collected_at, now());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_article_aliases ON public.articles;
CREATE TRIGGER trg_sync_article_aliases
  BEFORE INSERT OR UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.sync_article_aliases();