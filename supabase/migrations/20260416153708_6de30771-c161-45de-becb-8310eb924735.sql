
ALTER TABLE public.feeds_rss 
  ADD COLUMN IF NOT EXISTS ai_provider text DEFAULT 'gemini',
  ADD COLUMN IF NOT EXISTS ai_model text DEFAULT 'gemini-2.5-flash-lite',
  ADD COLUMN IF NOT EXISTS post_status text DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS keyword text DEFAULT '',
  ADD COLUMN IF NOT EXISTS idioma text DEFAULT 'pt-BR',
  ADD COLUMN IF NOT EXISTS pais text DEFAULT 'Brasil',
  ADD COLUMN IF NOT EXISTS items_per_run integer DEFAULT 3,
  ADD COLUMN IF NOT EXISTS source_brand text DEFAULT '',
  ADD COLUMN IF NOT EXISTS articles_generated integer DEFAULT 0;
