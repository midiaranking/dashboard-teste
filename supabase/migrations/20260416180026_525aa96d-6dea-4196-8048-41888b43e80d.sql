ALTER TABLE public.social_accounts
  ADD CONSTRAINT social_accounts_portal_pid_unique UNIQUE (portal_id, pid);