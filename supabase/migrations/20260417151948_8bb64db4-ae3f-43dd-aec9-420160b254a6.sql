ALTER TABLE public.feeds 
  ADD COLUMN IF NOT EXISTS source_brand text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Geral',
  ADD COLUMN IF NOT EXISTS items_per_run integer NOT NULL DEFAULT 3;

CREATE INDEX IF NOT EXISTS idx_feeds_source_brand ON public.feeds(source_brand);
CREATE INDEX IF NOT EXISTS idx_feeds_category ON public.feeds(category);
CREATE UNIQUE INDEX IF NOT EXISTS idx_feeds_url_unique ON public.feeds(url);