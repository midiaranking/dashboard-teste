
CREATE TABLE public.cron_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  feeds_processed integer NOT NULL DEFAULT 0,
  articles_generated integer NOT NULL DEFAULT 0,
  articles_published integer NOT NULL DEFAULT 0,
  errors integer NOT NULL DEFAULT 0,
  duration_ms integer DEFAULT 0,
  details jsonb DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'success'
);

ALTER TABLE public.cron_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cron_logs select" ON public.cron_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "cron_logs insert" ON public.cron_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "cron_logs service_role insert" ON public.cron_logs FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "cron_logs select anon" ON public.cron_logs FOR SELECT TO anon USING (true);
