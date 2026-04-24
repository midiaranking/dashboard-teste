-- Agenda verificação automática do status no Buffer a cada 5 minutos
SELECT cron.schedule(
  'buffer-status-sync-5min',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url:='https://yeggtktgemrdlmpaxrqn.supabase.co/functions/v1/buffer-status-sync',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllZ2d0a3RnZW1yZGxtcGF4cnFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNTk5MjMsImV4cCI6MjA5MTgzNTkyM30.OzwXU2VI7z2bJ9HRxcZcVVNP_y6D3HOQF0I-ptBN3gM"}'::jsonb,
    body:='{}'::jsonb
  ) AS request_id;
  $$
);