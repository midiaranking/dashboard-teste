import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ColetorNav from "@/components/maa/ColetorNav";
import ArticleDetailSheet from "@/components/maa/ArticleDetailSheet";
import { useState, useMemo } from "react";
import { useArticles } from "@/hooks/useArticles";
import { useFeeds } from "@/hooks/useFeeds";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Bot, Search } from "lucide-react";
import type { Article } from "@/types/maa";
import { gradientFor, initialFor } from "@/lib/gradients";

export default function NoticiasMaaPage() {
  const [search, setSearch] = useState("");
  const [feedId, setFeedId] = useState("all");
  const [topic, setTopic] = useState("all");
  const [status, setStatus] = useState("all");
  const [days, setDays] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState<"recent" | "old" | "source">("recent");
  const [page, setPage] = useState(1);
  const [active, setActive] = useState<Article | null>(null);

  const { data: feeds } = useFeeds();
  const { data: articles, isLoading } = useArticles({ search, feedId, topic, status, days, sort });

  const topics = useMemo(() => {
    const s = new Set<string>();
    articles?.forEach((a) => a.topic && s.add(a.topic));
    return Array.from(s);
  }, [articles]);

  const perPage = 24;
  const total = articles?.length || 0;
  const paged = (articles || []).slice((page - 1) * perPage, page * perPage);
  const totalPages = Math.ceil(total / perPage);

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-6">
          <h1 className="text-3xl font-black">Coletor RSS</h1>
          <p className="text-muted-foreground">{total} notícia(s) encontradas</p>
        </div>

        <ColetorNav />

        {/* Filtros */}
        <div className="mt-4 bg-card border rounded-2xl p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar título..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={feedId} onValueChange={setFeedId}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Fonte" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as fontes</SelectItem>
              {feeds?.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={topic} onValueChange={setTopic}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Assunto" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os assuntos</SelectItem>
              {topics.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="published">Publicado</SelectItem>
              <SelectItem value="draft">Rascunho</SelectItem>
              <SelectItem value="pending">Pendente</SelectItem>
            </SelectContent>
          </Select>
          <Select value={days?.toString() || "all"} onValueChange={(v) => setDays(v === "all" ? undefined : Number(v))}>
            <SelectTrigger className="w-32"><SelectValue placeholder="Período" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="1">Hoje</SelectItem>
              <SelectItem value="7">7 dias</SelectItem>
              <SelectItem value="30">30 dias</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as any)}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Mais recentes</SelectItem>
              <SelectItem value="old">Mais antigas</SelectItem>
              <SelectItem value="source">Por fonte</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-card border rounded-2xl overflow-hidden animate-pulse">
                <div className="aspect-video bg-muted" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : paged.length === 0 ? (
          <div className="mt-10 text-center py-16 text-muted-foreground border rounded-2xl bg-card">
            Nenhuma notícia encontrada.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paged.map((a: any) => {
              const img = a.final_image_url || a.image_url || a.original_image_url || a.ai_image_url;
              const seed = a.category || a.feed_name || a.source_domain || "default";
              return (
                <article
                  key={a.id}
                  onClick={() => setActive(a)}
                  className="bg-card border rounded-2xl overflow-hidden flex flex-col hover:shadow-lg hover:-translate-y-0.5 transition cursor-pointer group"
                >
                  {/* Imagem SEMPRE — placeholder gradient se faltar */}
                  <div className={`relative aspect-video overflow-hidden ${img ? "bg-muted" : gradientFor(seed)}`}>
                    {img ? (
                      <img
                        src={img}
                        alt={a.title || ""}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        onError={(e) => {
                          // fallback: hide broken img and show gradient via parent class
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                          e.currentTarget.parentElement?.classList.add(...gradientFor(seed).split(" "));
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-6xl font-black text-white/40">{initialFor(a.feed_name || a.category)}</span>
                      </div>
                    )}
                    {/* Overlay badges */}
                    <div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-2">
                      {a.category && (
                        <Badge className="bg-background/90 text-foreground hover:bg-background/90 backdrop-blur shadow-sm">
                          {a.category}
                        </Badge>
                      )}
                      {a.pub_mode === "ai" && (
                        <Badge className="bg-violet-500/95 hover:bg-violet-500 gap-1 backdrop-blur shadow-sm">
                          <Bot size={10} /> IA
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col">
                    <h3 className="font-semibold text-sm line-clamp-2 group-hover:text-primary transition">
                      {a.title || a.original_title || "Sem título"}
                    </h3>
                    {(a.subtitle || a.ai_subtitle) && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                        {a.subtitle || a.ai_subtitle}
                      </p>
                    )}
                    <div className="mt-auto pt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="truncate max-w-[60%]" title={a.feed_name}>{a.feed_name || a.source_domain}</span>
                      <span>{relTime(a.collected_at)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2 text-sm">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border hover:bg-muted disabled:opacity-50"
            >
              Anterior
            </button>
            <span className="text-muted-foreground">Página {page} de {totalPages}</span>
            <button
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border hover:bg-muted disabled:opacity-50"
            >
              Próxima
            </button>
          </div>
        )}

        <Footer />

        <ArticleDetailSheet article={active} open={!!active} onOpenChange={(v) => !v && setActive(null)} />
      </main>
    </div>
  );
}

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}
