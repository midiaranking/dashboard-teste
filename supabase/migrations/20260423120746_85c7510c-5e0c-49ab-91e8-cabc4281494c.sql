CREATE OR REPLACE FUNCTION public.set_video_collect_cron_interval(p_minutes integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, cron
AS $$
DECLARE
  v_schedule text;
  v_jobid bigint;
BEGIN
  IF p_minutes IS NULL OR p_minutes < 1 OR p_minutes > 1440 THEN
    RAISE EXCEPTION 'Intervalo inválido: deve estar entre 1 e 1440 minutos';
  END IF;

  IF p_minutes = 1 THEN
    v_schedule := '* * * * *';
  ELSIF p_minutes < 60 THEN
    v_schedule := '*/' || p_minutes || ' * * * *';
  ELSIF p_minutes = 60 THEN
    v_schedule := '0 * * * *';
  ELSIF p_minutes < 1440 AND (p_minutes % 60 = 0) THEN
    v_schedule := '0 */' || (p_minutes / 60) || ' * * *';
  ELSIF p_minutes = 1440 THEN
    v_schedule := '0 0 * * *';
  ELSE
    v_schedule := '*/' || p_minutes || ' * * * *';
  END IF;

  SELECT jobid INTO v_jobid FROM cron.job WHERE jobname = 'video-collect-cron-5min' LIMIT 1;
  IF v_jobid IS NULL THEN
    SELECT jobid INTO v_jobid FROM cron.job WHERE jobname LIKE 'video-collect-cron%' LIMIT 1;
  END IF;

  IF v_jobid IS NULL THEN
    RAISE EXCEPTION 'Cron job de coleta de vídeo não encontrado';
  END IF;

  PERFORM cron.alter_job(job_id := v_jobid, schedule := v_schedule);

  INSERT INTO public.settings(key, value) VALUES ('video_collect_cron_minutes', p_minutes::text)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

  RETURN v_schedule;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_video_collect_cron_interval(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_video_collect_cron_schedule()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, cron
AS $$
  SELECT schedule FROM cron.job WHERE jobname LIKE 'video-collect-cron%' LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_video_collect_cron_schedule() TO authenticated;