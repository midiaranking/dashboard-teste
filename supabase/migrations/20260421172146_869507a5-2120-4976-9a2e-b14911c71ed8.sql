ALTER TABLE public.scheduled_videos
  ADD COLUMN IF NOT EXISTS queued_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS download_started_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_scheduled_videos_queue
  ON public.scheduled_videos (status, queued_at)
  WHERE status = 'queued';

-- Reserva o próximo vídeo "queued" e marca como "downloading" atomicamente.
-- Também recupera vídeos travados em "downloading" há mais de 10 minutos.
CREATE OR REPLACE FUNCTION public.claim_next_video_for_download(p_video_id uuid DEFAULT NULL)
RETURNS public.scheduled_videos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.scheduled_videos;
BEGIN
  -- Recupera vídeos travados (downloading há > 10min) -> volta para queued
  UPDATE public.scheduled_videos
     SET status = 'queued',
         download_started_at = NULL,
         error_message = COALESCE(error_message, '') || ' [recovered from stuck download]'
   WHERE status = 'downloading'
     AND download_started_at IS NOT NULL
     AND download_started_at < now() - interval '10 minutes';

  -- Garante que ninguém mais pegue o mesmo vídeo
  IF p_video_id IS NOT NULL THEN
    SELECT * INTO v_row
      FROM public.scheduled_videos
     WHERE id = p_video_id
       AND status = 'queued'
     FOR UPDATE SKIP LOCKED
     LIMIT 1;
  ELSE
    -- Só retorna algo se não houver download em andamento
    IF EXISTS (SELECT 1 FROM public.scheduled_videos WHERE status = 'downloading') THEN
      RETURN NULL;
    END IF;
    SELECT * INTO v_row
      FROM public.scheduled_videos
     WHERE status = 'queued'
     ORDER BY queued_at ASC NULLS LAST, created_at ASC
     FOR UPDATE SKIP LOCKED
     LIMIT 1;
  END IF;

  IF v_row.id IS NULL THEN
    RETURN NULL;
  END IF;

  UPDATE public.scheduled_videos
     SET status = 'downloading',
         download_started_at = now(),
         error_message = NULL
   WHERE id = v_row.id
   RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_next_video_for_download(uuid) TO authenticated, service_role, anon;