ALTER TABLE public.publications 
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS post_status text DEFAULT 'publish',
  ADD COLUMN IF NOT EXISTS error text;

CREATE INDEX IF NOT EXISTS idx_publications_scheduled 
  ON public.publications (status, scheduled_at) 
  WHERE status = 'scheduled';