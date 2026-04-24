-- 1. social_accounts
CREATE TABLE public.social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portal_id uuid NOT NULL REFERENCES public.portals(id) ON DELETE CASCADE,
  pid text NOT NULL,
  name text NOT NULL,
  username text,
  avatar text,
  description text,
  link text,
  token text NOT NULL,
  refresh_token text,
  token_expires_at timestamptz,
  module text NOT NULL,
  social_network text NOT NULL,
  category text DEFAULT 'profile',
  can_post boolean DEFAULT true,
  data jsonb DEFAULT '{}'::jsonb,
  status integer DEFAULT 1,
  reconnect_url text,
  tmp text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_social_accounts_portal ON public.social_accounts(portal_id);
CREATE INDEX idx_social_accounts_network ON public.social_accounts(social_network);
CREATE INDEX idx_social_accounts_status ON public.social_accounts(status);

ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "social_accounts select" ON public.social_accounts FOR SELECT TO authenticated USING (true);
CREATE POLICY "social_accounts insert" ON public.social_accounts FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "social_accounts update" ON public.social_accounts FOR UPDATE TO authenticated USING (true);
CREATE POLICY "social_accounts delete" ON public.social_accounts FOR DELETE TO authenticated USING (true);

CREATE TRIGGER update_social_accounts_updated_at
  BEFORE UPDATE ON public.social_accounts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. social_posts
CREATE TABLE public.social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_secure text NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  portal_id uuid NOT NULL REFERENCES public.portals(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  news_id uuid REFERENCES public.news(id) ON DELETE SET NULL,
  module text NOT NULL,
  social_network text NOT NULL,
  type text NOT NULL DEFAULT 'text',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  status integer DEFAULT 0,
  result jsonb,
  campaign text,
  labels jsonb,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  repost_frequency integer DEFAULT 0,
  repost_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_social_posts_portal ON public.social_posts(portal_id);
CREATE INDEX idx_social_posts_status_scheduled ON public.social_posts(status, scheduled_at);
CREATE INDEX idx_social_posts_account ON public.social_posts(account_id);

ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "social_posts select" ON public.social_posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "social_posts insert" ON public.social_posts FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "social_posts update" ON public.social_posts FOR UPDATE TO authenticated USING (true);
CREATE POLICY "social_posts delete" ON public.social_posts FOR DELETE TO authenticated USING (true);

CREATE TRIGGER update_social_posts_updated_at
  BEFORE UPDATE ON public.social_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. social_post_stats
CREATE TABLE public.social_post_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES public.social_posts(id) ON DELETE CASCADE,
  portal_id uuid REFERENCES public.portals(id) ON DELETE CASCADE,
  account_id uuid REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  social_network text,
  module text,
  type text,
  status integer,
  post_social_id text,
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_social_post_stats_portal_status ON public.social_post_stats(portal_id, status, created_at);

ALTER TABLE public.social_post_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "social_post_stats select" ON public.social_post_stats FOR SELECT TO authenticated USING (true);
CREATE POLICY "social_post_stats insert" ON public.social_post_stats FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "social_post_stats service insert" ON public.social_post_stats FOR INSERT TO service_role WITH CHECK (true);

-- 4. oauth_states (server-only)
CREATE TABLE public.oauth_states (
  state text PRIMARY KEY,
  portal_id uuid NOT NULL,
  network text NOT NULL,
  code_verifier text,
  redirect_to text,
  data jsonb DEFAULT '{}'::jsonb,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_oauth_states_expires ON public.oauth_states(expires_at);

ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;
-- No policies = no access from clients. Only service_role bypasses RLS.