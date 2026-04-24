
-- Limpar cache órfão (portais que foram deletados)
DELETE FROM public.wp_stats_cache
WHERE portal_id NOT IN (SELECT id FROM public.portals);

-- Adicionar FK com CASCADE para evitar órfãos no futuro
ALTER TABLE public.wp_stats_cache
ADD CONSTRAINT wp_stats_cache_portal_id_fkey
FOREIGN KEY (portal_id) REFERENCES public.portals(id) ON DELETE CASCADE;
