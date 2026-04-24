
-- Profiles table for authenticated users
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'viewer',
  portal_id UUID REFERENCES public.portals(id) ON DELETE SET NULL,
  permissions JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles viewable by authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'name', NEW.email));
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Feeds RSS table
CREATE TABLE public.feeds_rss (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'geral',
  portal_id UUID REFERENCES public.portals(id) ON DELETE SET NULL,
  interval TEXT NOT NULL DEFAULT '60min',
  mode TEXT NOT NULL DEFAULT 'manual',
  days_of_week JSONB DEFAULT '["seg","ter","qua","qui","sex"]',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_fetched_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.feeds_rss ENABLE ROW LEVEL SECURITY;
CREATE POLICY "feeds_rss select" ON public.feeds_rss FOR SELECT TO authenticated USING (true);
CREATE POLICY "feeds_rss insert" ON public.feeds_rss FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "feeds_rss update" ON public.feeds_rss FOR UPDATE TO authenticated USING (true);
CREATE POLICY "feeds_rss delete" ON public.feeds_rss FOR DELETE TO authenticated USING (true);
CREATE TRIGGER update_feeds_rss_updated_at BEFORE UPDATE ON public.feeds_rss FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Automacoes table
CREATE TABLE public.automacoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'rewrite',
  status TEXT NOT NULL DEFAULT 'pending',
  details JSONB DEFAULT '{}',
  portal_id UUID REFERENCES public.portals(id) ON DELETE SET NULL,
  news_id UUID REFERENCES public.news(id) ON DELETE SET NULL,
  executed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.automacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "automacoes select" ON public.automacoes FOR SELECT TO authenticated USING (true);
CREATE POLICY "automacoes insert" ON public.automacoes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "automacoes update" ON public.automacoes FOR UPDATE TO authenticated USING (true);
CREATE POLICY "automacoes delete" ON public.automacoes FOR DELETE TO authenticated USING (true);

-- Blogs table
CREATE TABLE public.blogs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  subdomain TEXT UNIQUE,
  logo_url TEXT,
  primary_color TEXT DEFAULT '#FFD700',
  secondary_color TEXT DEFAULT '#1a1a1a',
  template TEXT DEFAULT 'default',
  menu_items JSONB DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'building',
  portal_id UUID REFERENCES public.portals(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blogs select" ON public.blogs FOR SELECT TO authenticated USING (true);
CREATE POLICY "blogs insert" ON public.blogs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "blogs update" ON public.blogs FOR UPDATE TO authenticated USING (true);
CREATE POLICY "blogs delete" ON public.blogs FOR DELETE TO authenticated USING (true);
CREATE TRIGGER update_blogs_updated_at BEFORE UPDATE ON public.blogs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Configuracoes table
CREATE TABLE public.configuracoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL,
  value JSONB DEFAULT '{}',
  portal_id UUID REFERENCES public.portals(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(key, portal_id)
);
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "configuracoes select" ON public.configuracoes FOR SELECT TO authenticated USING (true);
CREATE POLICY "configuracoes insert" ON public.configuracoes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "configuracoes update" ON public.configuracoes FOR UPDATE TO authenticated USING (true);
CREATE POLICY "configuracoes delete" ON public.configuracoes FOR DELETE TO authenticated USING (true);
CREATE TRIGGER update_configuracoes_updated_at BEFORE UPDATE ON public.configuracoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Imagens geradas table
CREATE TABLE public.imagens_geradas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  prompt TEXT NOT NULL,
  image_url TEXT,
  news_id UUID REFERENCES public.news(id) ON DELETE SET NULL,
  format TEXT DEFAULT '1080x1080',
  style TEXT DEFAULT 'realistic',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.imagens_geradas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "imagens_geradas select" ON public.imagens_geradas FOR SELECT TO authenticated USING (true);
CREATE POLICY "imagens_geradas insert" ON public.imagens_geradas FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "imagens_geradas update" ON public.imagens_geradas FOR UPDATE TO authenticated USING (true);
CREATE POLICY "imagens_geradas delete" ON public.imagens_geradas FOR DELETE TO authenticated USING (true);

-- Videos social table
CREATE TABLE public.videos_social (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  original_url TEXT NOT NULL,
  caption TEXT,
  channels JSONB DEFAULT '[]',
  scheduled_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'downloading',
  video_url TEXT,
  portal_id UUID REFERENCES public.portals(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.videos_social ENABLE ROW LEVEL SECURITY;
CREATE POLICY "videos_social select" ON public.videos_social FOR SELECT TO authenticated USING (true);
CREATE POLICY "videos_social insert" ON public.videos_social FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "videos_social update" ON public.videos_social FOR UPDATE TO authenticated USING (true);
CREATE POLICY "videos_social delete" ON public.videos_social FOR DELETE TO authenticated USING (true);

-- Add write policies to existing tables for authenticated users
CREATE POLICY "Authenticated can insert portals" ON public.portals FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update portals" ON public.portals FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete portals" ON public.portals FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert news" ON public.news FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update news" ON public.news FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete news" ON public.news FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update categories" ON public.categories FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete categories" ON public.categories FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert events" ON public.events FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update events" ON public.events FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete events" ON public.events FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert platform_users" ON public.platform_users FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update platform_users" ON public.platform_users FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete platform_users" ON public.platform_users FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert metrics" ON public.metrics FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update metrics" ON public.metrics FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert reach_data" ON public.reach_data FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update reach_data" ON public.reach_data FOR UPDATE TO authenticated USING (true);

-- Add status and integration fields to portals
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'wordpress';
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS wp_url TEXT;
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS wp_user TEXT;
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS wp_app_password TEXT;
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS meta_app_id TEXT;
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS meta_app_secret TEXT;
ALTER TABLE public.portals ADD COLUMN IF NOT EXISTS integration_status JSONB DEFAULT '{}';

-- Add more fields to news for AI rewriting
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS content TEXT;
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS original_content TEXT;
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS rewrite_status TEXT DEFAULT 'pending';
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS subtitle TEXT;
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]';
ALTER TABLE public.news ADD COLUMN IF NOT EXISTS feed_id UUID REFERENCES public.feeds_rss(id) ON DELETE SET NULL;
