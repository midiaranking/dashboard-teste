-- 1) Adiciona coluna auto_publish em feeds (default false, usuário precisa ativar)
ALTER TABLE public.feeds
ADD COLUMN IF NOT EXISTS auto_publish boolean NOT NULL DEFAULT false;

-- 2) ON DELETE CASCADE para articles.feed_id
ALTER TABLE public.articles
DROP CONSTRAINT IF EXISTS articles_feed_id_fkey;

ALTER TABLE public.articles
ADD CONSTRAINT articles_feed_id_fkey
FOREIGN KEY (feed_id) REFERENCES public.feeds(id) ON DELETE CASCADE;

-- 3) ON DELETE CASCADE para publications.article_id
ALTER TABLE public.publications
DROP CONSTRAINT IF EXISTS publications_article_id_fkey;

ALTER TABLE public.publications
ADD CONSTRAINT publications_article_id_fkey
FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;

-- 4) ON DELETE CASCADE para collection_logs.feed_id e article_id
ALTER TABLE public.collection_logs
DROP CONSTRAINT IF EXISTS collection_logs_feed_id_fkey;

ALTER TABLE public.collection_logs
ADD CONSTRAINT collection_logs_feed_id_fkey
FOREIGN KEY (feed_id) REFERENCES public.feeds(id) ON DELETE CASCADE;

ALTER TABLE public.collection_logs
DROP CONSTRAINT IF EXISTS collection_logs_article_id_fkey;

ALTER TABLE public.collection_logs
ADD CONSTRAINT collection_logs_article_id_fkey
FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;