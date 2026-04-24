
-- Tabela de fontes automáticas de vídeo
CREATE TABLE public.video_feeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  platform text NOT NULL DEFAULT 'tiktok',           -- 'tiktok' | 'instagram'
  source_type text NOT NULL DEFAULT 'profile',       -- 'profile' | 'hashtag' | 'trending'
  source_value text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT false,
  active_from time NOT NULL DEFAULT '06:00:00',
  active_to time NOT NULL DEFAULT '23:59:00',
  interval_minutes integer NOT NULL DEFAULT 60,
  max_age_hours integer NOT NULL DEFAULT 24,
  items_per_run integer NOT NULL DEFAULT 3,
  portal_ids uuid[] NOT NULL DEFAULT '{}',
  targets text[] NOT NULL DEFAULT ARRAY['Instagram','TikTok'],
  auto_publish boolean NOT NULL DEFAULT false,
  filter_min_views integer,
  filter_min_likes integer,
  filter_top_n integer,
  caption_prompt text DEFAULT '',
  caption_credits text DEFAULT '',
  caption_cta text DEFAULT '',
  caption_hashtags text DEFAULT '',
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.video_feeds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "video_feeds select" ON public.video_feeds FOR SELECT TO authenticated USING (true);
CREATE POLICY "video_feeds insert" ON public.video_feeds FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "video_feeds update" ON public.video_feeds FOR UPDATE TO authenticated USING (true);
CREATE POLICY "video_feeds delete" ON public.video_feeds FOR DELETE TO authenticated USING (true);
CREATE POLICY "video_feeds service all" ON public.video_feeds FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TRIGGER trg_video_feeds_updated
BEFORE UPDATE ON public.video_feeds
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Logs por execução de fonte
CREATE TABLE public.video_collection_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_feed_id uuid REFERENCES public.video_feeds(id) ON DELETE CASCADE,
  feed_name text DEFAULT '',
  event text NOT NULL,                  -- started|success|duplicate|no_news|filtered_out|error
  message text DEFAULT '',
  scheduled_video_id uuid,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.video_collection_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "video_logs select" ON public.video_collection_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "video_logs insert" ON public.video_collection_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "video_logs service all" ON public.video_collection_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX idx_video_logs_feed_created ON public.video_collection_logs (video_feed_id, created_at DESC);

-- Rastrear origem automática em scheduled_videos
ALTER TABLE public.scheduled_videos
  ADD COLUMN IF NOT EXISTS video_feed_id uuid REFERENCES public.video_feeds(id) ON DELETE SET NULL;
