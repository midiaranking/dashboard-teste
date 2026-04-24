-- ============ FEEDS ============
create table public.feeds (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null unique,
  active boolean not null default false,
  interval_minutes integer not null default 30,
  active_from time not null default '06:00',
  active_to time not null default '23:59',
  max_age_hours integer not null default 24,
  topic text not null default '',
  pub_mode text not null default 'ai',
  img_mode text not null default 'source',
  ai_provider text not null default 'gemini',
  ai_model text not null default 'gemini-2.5-flash-lite',
  style text not null default 'conteudo_viral_padrao',
  lang text not null default 'pt-BR',
  country text not null default 'Brasil',
  post_status text not null default 'published',
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.feeds enable row level security;

create policy "feeds select auth" on public.feeds for select to authenticated using (true);
create policy "feeds insert auth" on public.feeds for insert to authenticated with check (true);
create policy "feeds update auth" on public.feeds for update to authenticated using (true);
create policy "feeds delete auth" on public.feeds for delete to authenticated using (true);

-- ============ ARTICLES ============
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  feed_id uuid references public.feeds(id) on delete set null,
  feed_name text,
  source_url text not null unique,
  source_domain text,
  title text not null,
  subtitle text,
  content_html text,
  image_url text,
  category text not null default 'Geral',
  topic text,
  lang text not null default 'pt-BR',
  country text not null default 'Brasil',
  ai_provider text,
  ai_model text,
  pub_mode text not null default 'ai',
  status text not null default 'published',
  word_count integer not null default 0,
  collected_at timestamptz not null default now(),
  published_at timestamptz not null default now()
);

alter table public.articles enable row level security;

create policy "articles select auth" on public.articles for select to authenticated using (true);
create policy "articles insert auth" on public.articles for insert to authenticated with check (true);
create policy "articles update auth" on public.articles for update to authenticated using (true);
create policy "articles delete auth" on public.articles for delete to authenticated using (true);

create index idx_articles_collected_at on public.articles (collected_at desc);
create index idx_articles_feed_id on public.articles (feed_id);

-- ============ COLLECTION LOGS ============
create table public.collection_logs (
  id uuid primary key default gen_random_uuid(),
  feed_id uuid references public.feeds(id) on delete cascade,
  feed_name text,
  event text not null,
  message text,
  article_id uuid references public.articles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.collection_logs enable row level security;

create policy "logs select auth" on public.collection_logs for select to authenticated using (true);
create policy "logs insert auth" on public.collection_logs for insert to authenticated with check (true);
create policy "logs delete auth" on public.collection_logs for delete to authenticated using (true);

create index idx_logs_created_at on public.collection_logs (created_at desc);
create index idx_logs_feed_id on public.collection_logs (feed_id);

-- ============ SETTINGS ============
create table public.settings (
  key text primary key,
  value text not null default ''
);

alter table public.settings enable row level security;

create policy "settings select auth" on public.settings for select to authenticated using (true);
create policy "settings insert auth" on public.settings for insert to authenticated with check (true);
create policy "settings update auth" on public.settings for update to authenticated using (true);
create policy "settings delete auth" on public.settings for delete to authenticated using (true);

insert into public.settings (key, value) values
  ('gemini_api_key', ''),
  ('openai_api_key', ''),
  ('diffbot_token', ''),
  ('default_ai_provider', 'gemini'),
  ('default_gemini_model', 'gemini-2.5-flash-lite'),
  ('default_openai_model', 'gpt-4o-mini'),
  ('default_lang', 'pt-BR'),
  ('default_country', 'Brasil'),
  ('default_style', 'conteudo_viral_padrao'),
  ('default_img_mode', 'source'),
  ('history_max', '2000'),
  ('prompt_template', '')
on conflict (key) do nothing;