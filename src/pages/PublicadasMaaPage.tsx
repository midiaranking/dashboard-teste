import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ColetorNav from "@/components/maa/ColetorNav";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePortals } from "@/hooks/useDatabase";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ExternalLink, Search, Send, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { gradientFor, initialFor } from "@/lib/gradients";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type PublicationRow = {
  id: string;
  article_id: string;
  portal_id: string;
  portal_name: string | null;
  title: string | null;
  subtitle: string | null;
  image_url: string | null;
  status: string;
  published_at: string | null;
  created_at: string;
  category: string | null;
  // joined
  articles?: {
    id: string;
    title: string | null;
    ai_title: string | null;
    original_title: string | null;
    image_url: string | null;
    ai_image_url: string | null;
    final_image_url: string | null;
    original_image_url: string | null;
    feed_name: string | null;
    source_domain: string | null;
    category: string | null;
  } | null;
  portals?: { id: string; name: string; url: string | null; logo_url: string | null } | null;
};

const STATUS_LABEL: Record<string, string> = {
  published: "Publicado",
  pending: "Pendente",
  scheduled: "Agendado",
  error: "Erro",
};

export default function PublicadasMaaPage() {
  const [search, setSearch] = useState("");
  const [portalId, setPortalId] = useState("all");
  const [status, setStatus] = useState("published");
  const [days, setDays] = useState<number | undefined>(undefined);

  const { data: portals } = usePortals();

  const { data, isLoading } = useQuery({
    queryKey: ["publications-list", { search, portalId, status, days }],
    queryFn: async () => {
      let q = supabase
        .from("publications")
        .select(
          "id, article_id, portal_id, portal_name, title, subtitle, image_url, status, published_at, created_at, category, articles(id, title, ai_title, original_title, image_url, ai_image_url, final_image_url, original_image_url, feed_name, source_domain, category), portals(id, name, url, logo_url)"
        )
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(200);

      if (status !== "all") q = q.eq("status", status);
      if (portalId !== "all") q = q.eq("portal_id", portalId);
      if (days) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
        q = q.gte("published_at", since);
      }
      if (search) q = q.ilike("title", `%${search}%`);

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as PublicationRow[];
    },
    refetchInterval: 30000,
  });

  const total = data?.length || 0;

  const grouped = useMemo(() => {
    const m = new Map<string, PublicationRow[]>();
    (data || []).forEach((p) => {
      const k = p.article_id;
      const arr = m.get(k) || [];
      arr.push(p);
      m.set(k, arr);
    });
    return Array.from(m.entries()).map(([article_id, items]) => ({
      article_id,
      items: items.sort(
        (a, b) =>
          new Date(b.published_at || b.created_at).getTime() -
          new Date(a.published_at || a.created_at).getTime()
      ),
    }));
  }, [data]);

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-6">
          <h1 className="text-3xl font-black">Coletor RSS</h1>
          <p className="text-muted-foreground">
            {total} publicação(ões) {status !== "all" ? `· ${STATUS_LABEL[status] || status}` : ""}
          </p>
        </div>

        <ColetorNav />

        {/* Filtros */}
        <div className="mt-4 bg-card border rounded-2xl p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              placeholder="Buscar título..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={portalId} onValueChange={setPortalId}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Portal" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os portais</SelectItem>
              {portals?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="published">Publicado</SelectItem>
              <SelectItem value="scheduled">Agendado</SelectItem>
              <SelectItem value="pending">Pendente</SelectItem>
              <SelectItem value="error">Erro</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={days?.toString() || "all"}
            onValueChange={(v) => setDays(v === "all" ? undefined : Number(v))}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="1">Hoje</SelectItem>
              <SelectItem value="7">7 dias</SelectItem>
              <SelectItem value="30">30 dias</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Lista agrupada por notícia */}
        {isLoading ? (
          <div className="mt-6 grid gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-card border rounded-2xl h-28 animate-pulse" />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="mt-10 text-center py-16 text-muted-foreground border rounded-2xl bg-card">
            Nenhuma notícia publicada encontrada.
          </div>
        ) : (
          <div className="mt-5 grid gap-3">
            {grouped.map(({ article_id, items }) => {
              const first = items[0];
              const a = first.articles;
              const img =
                a?.final_image_url ||
                a?.image_url ||
                a?.ai_image_url ||
                a?.original_image_url ||
                first.image_url;
              const seed = a?.category || a?.feed_name || a?.source_domain || "default";
              const title = first.title || a?.title || a?.ai_title || a?.original_title || "Sem título";

              return (
                <article
                  key={article_id}
                  className="bg-card border rounded-2xl overflow-hidden hover:shadow-md transition flex"
                >
                  <div
                    className={`relative w-40 shrink-0 ${img ? "bg-muted" : gradientFor(seed)}`}
                  >
                    {img ? (
                      <img
                        src={img}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                          e.currentTarget.parentElement?.classList.add(
                            ...gradientFor(seed).split(" ")
                          );
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-4xl font-black text-white/40">
                          {initialFor(a?.feed_name || a?.category)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 p-4 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-sm line-clamp-2">{title}</h3>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {a?.feed_name || a?.source_domain}
                          {first.category ? ` · ${first.category}` : ""}
                        </p>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        <Send size={10} className="mr-1" />
                        {items.length} portal{items.length > 1 ? "is" : ""}
                      </Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {items.map((p) => {
                        const portalUrl = p.portals?.url;
                        const portalName = p.portal_name || p.portals?.name || "Portal";
                        // Tentamos abrir no portal: se houver URL do portal, usamos
                        const openHref = portalUrl || undefined;
                        const isPublished = p.status === "published";
                        const isError = p.status === "error";
                        const isScheduled = p.status === "scheduled";
                        const Icon = isPublished
                          ? CheckCircle2
                          : isError
                            ? AlertCircle
                            : Clock;
                        const tone = isPublished
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : isError
                            ? "border-destructive/40 bg-destructive/10 text-destructive"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400";

                        return (
                          <div
                            key={p.id}
                            className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${tone}`}
                          >
                            <Icon size={12} />
                            <span className="font-medium">{portalName}</span>
                            <span className="text-muted-foreground hidden sm:inline">
                              ·{" "}
                              {p.published_at
                                ? format(new Date(p.published_at), "dd/MM HH:mm", {
                                    locale: ptBR,
                                  })
                                : isScheduled && p.created_at
                                  ? format(new Date(p.created_at), "dd/MM HH:mm", {
                                      locale: ptBR,
                                    })
                                  : "—"}
                            </span>
                            {openHref && (
                              <Button
                                asChild
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 ml-1"
                                title={`Abrir ${portalName}`}
                              >
                                <a href={openHref} target="_blank" rel="noopener">
                                  <ExternalLink size={11} />
                                </a>
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Footer />
      </main>
    </div>
  );
}
