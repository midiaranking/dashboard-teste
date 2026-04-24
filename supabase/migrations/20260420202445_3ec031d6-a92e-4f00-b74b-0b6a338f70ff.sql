-- 1. Colunas de credenciais por portal
ALTER TABLE public.portals
  ADD COLUMN IF NOT EXISTS buffer_api_key TEXT,
  ADD COLUMN IF NOT EXISTS buffer_channel_instagram TEXT,
  ADD COLUMN IF NOT EXISTS buffer_channel_tiktok TEXT,
  ADD COLUMN IF NOT EXISTS apify_tiktok_url TEXT,
  ADD COLUMN IF NOT EXISTS apify_instagram_url TEXT;

-- 2. Tabela de histórico de postagens
CREATE TABLE IF NOT EXISTS public.scheduled_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portal_id UUID REFERENCES public.portals(id) ON DELETE CASCADE,
  url TEXT,
  title TEXT,
  caption TEXT,
  creator TEXT,
  targets JSONB DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'pending',
  buffer_post_id TEXT,
  scheduled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.scheduled_videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "scheduled_videos select" ON public.scheduled_videos
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "scheduled_videos insert" ON public.scheduled_videos
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "scheduled_videos update" ON public.scheduled_videos
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY "scheduled_videos delete" ON public.scheduled_videos
  FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_scheduled_videos_portal
  ON public.scheduled_videos(portal_id, created_at DESC);

-- 3. Bucket de storage
INSERT INTO storage.buckets (id, name, public)
VALUES ('video-reposts', 'video-reposts', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "video-reposts public read"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'video-reposts');

CREATE POLICY "video-reposts authenticated write"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'video-reposts');