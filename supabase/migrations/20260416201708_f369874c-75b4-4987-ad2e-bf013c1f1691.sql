-- Cache de estatísticas WordPress por portal
CREATE TABLE IF NOT EXISTS public.wp_stats_cache (
  portal_id uuid PRIMARY KEY REFERENCES public.portals(id) ON DELETE CASCADE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  estimated_reach integer NOT NULL DEFAULT 0,
  estimated_online integer NOT NULL DEFAULT 0,
  refreshed_at timestamptz NOT NULL DEFAULT now(),
  error text
);

ALTER TABLE public.wp_stats_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wp_stats_cache select all"
  ON public.wp_stats_cache FOR SELECT
  TO authenticated, anon
  USING (true);

CREATE POLICY "wp_stats_cache service write"
  ON public.wp_stats_cache FOR ALL
  TO service_role
  USING (true) WITH CHECK (true);

-- Cron a cada 15 minutos
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
  PERFORM cron.unschedule('wp-stats-refresh-15min');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'wp-stats-refresh-15min',
  '*/15 * * * *',
  $cron$
  SELECT net.http_post(
    url := 'https://yeggtktgemrdlmpaxrqn.supabase.co/functions/v1/wp-stats-refresh',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
  $cron$
);