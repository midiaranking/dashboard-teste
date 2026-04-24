import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { usePortals } from "@/hooks/useDatabase";
import {
  Rss, Sparkles, ImagePlus, Send, Loader2, ExternalLink, Play, RefreshCw, Settings as SettingsIcon, Video, TrendingUp, Link2, Scissors,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

type Stage = "collected" | "rewritten" | "imaged" | "published";

const STAGES: { id: Stage; label: string; icon: any; color: string }[] = [
  { id: "collected",  label: "Coletadas",  icon: Rss,       color: "bg-muted text-foreground" },
  { id: "rewritten",  label: "Reescritas", icon: Sparkles,  color: "bg-primary/15 text-primary" },
  { id: "imaged",     label: "Com imagem", icon: ImagePlus, color: "bg-secondary/30 text-secondary-foreground" },
  { id: "published",  label: "Publicadas", icon: Send,      color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
];

const SOURCE_SHORTCUTS = [
  { to: "/feeds",            icon: Rss,        label: "RSS" },
  { to: "/automacao-social", icon: Video,      label: "Vídeo" },
  { to: "/coletor-trends",   icon: TrendingUp, label: "Trends" },
  { to: "/noticia-link",     icon: Link2,      label: "Link/YouTube" },
  { to: "/labfeed",          icon: Scissors,   label: "LabFeed" },
];

export default function ModuloRssPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: portals } = usePortals();
  const [portalId, setPortalId] = useState<string>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: news, isLoading, refetch } = useQuery({
    queryKey: ["pipeline_news", portalId],
    refetchInterval: 15000,
    queryFn: async () => {
      let q = supabase
        .from("news")
        .select("id, title, subtitle, image_url, portal_id, feed_id, source_url, pipeline_stage, image_status, publish_status, wp_post_url, pipeline_error, created_at, updated_at")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (portalId !== "all") q = q.eq("portal_id", portalId);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });

  const grouped = useMemo(() => {
    const g: Record<Stage, any[]> = { collected: [], rewritten: [], imaged: [], published: [] };
    (news || []).forEach((n: any) => {
      const s = (n.pipeline_stage || "collected") as Stage;
      if (g[s]) g[s].push(n);
    });
    return g;
  }, [news]);

  const counts = useMemo(() => ({
    collected: grouped.collected.length,
    rewritten: grouped.rewritten.length,
    imaged: grouped.imaged.length,
    published: grouped.published.length,
  }), [grouped]);

  const advance = async (n: any, action: "auto" | "rewrite" | "image" | "publish") => {
    setBusyId(n.id);
    try {
      const { data, error } = await supabase.functions.invoke("pipeline-process", {
        body: { news_id: n.id, action },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Etapa avançada");
      qc.invalidateQueries({ queryKey: ["pipeline_news"] });
    } catch (e: any) {
      toast.error("Falha no pipeline", { description: e.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />

        <div className="mt-8 space-y-6">
          {/* Cabeçalho */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Módulo RSS — Pipeline</h2>
              <p className="text-muted-foreground text-sm">
                Coleta → Reescrita IA → Imagem → Publicação. {counts.collected + counts.rewritten + counts.imaged + counts.published} itens.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select value={portalId} onValueChange={setPortalId}>
                <SelectTrigger className="w-[200px] rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os portais</SelectItem>
                  {portals?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button variant="outline" className="rounded-xl gap-2" onClick={() => refetch()}>
                <RefreshCw size={14} /> Atualizar
              </Button>
              <Button variant="outline" className="rounded-xl gap-2" onClick={() => navigate("/feeds")}>
                <SettingsIcon size={14} /> Configurar feeds
              </Button>
            </div>
          </div>

          {/* Atalhos de fontes */}
          <Card>
            <CardContent className="p-4 flex flex-wrap gap-2">
              <span className="text-xs text-muted-foreground self-center mr-2">Fontes:</span>
              {SOURCE_SHORTCUTS.map((s) => (
                <Button key={s.to} size="sm" variant="secondary" className="rounded-xl gap-2" onClick={() => navigate(s.to)}>
                  <s.icon size={14} /> {s.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          {/* Kanban */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {STAGES.map((stage) => {
              const items = grouped[stage.id];
              return (
                <Card key={stage.id} className="flex flex-col min-h-[400px]">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span className={`p-1.5 rounded-lg ${stage.color}`}><stage.icon size={14} /></span>
                        {stage.label}
                      </span>
                      <Badge variant="secondary">{items.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-2 overflow-y-auto max-h-[600px]">
                    {isLoading && [1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
                    {!isLoading && items.length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-8">Vazio</p>
                    )}
                    {items.map((n) => (
                      <div key={n.id} className="border border-border rounded-xl p-3 hover:bg-muted/40 transition-colors">
                        <div className="flex gap-2">
                          {n.image_url && (
                            <img src={n.image_url} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs font-medium leading-tight line-clamp-2">{n.title}</h4>
                            {n.pipeline_error && (
                              <p className="text-[10px] text-destructive mt-1 line-clamp-1">{n.pipeline_error}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1 mt-2 flex-wrap">
                          {stage.id === "collected" && (
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1 rounded-lg"
                              disabled={busyId === n.id} onClick={() => advance(n, "rewrite")}>
                              {busyId === n.id ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Reescrever
                            </Button>
                          )}
                          {stage.id === "rewritten" && (
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1 rounded-lg"
                              disabled={busyId === n.id} onClick={() => advance(n, "image")}>
                              {busyId === n.id ? <Loader2 size={12} className="animate-spin" /> : <ImagePlus size={12} />} Gerar imagem
                            </Button>
                          )}
                          {(stage.id === "rewritten" || stage.id === "imaged") && (
                            <Button size="sm" className="h-7 text-xs gap-1 rounded-lg bg-secondary text-secondary-foreground"
                              disabled={busyId === n.id} onClick={() => advance(n, "publish")}>
                              {busyId === n.id ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Publicar
                            </Button>
                          )}
                          {stage.id !== "published" && stage.id !== "collected" && (
                            <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 rounded-lg"
                              disabled={busyId === n.id} onClick={() => advance(n, "auto")} title="Avançar até o fim respeitando config do feed">
                              <Play size={12} /> Auto
                            </Button>
                          )}
                          {stage.id === "published" && n.wp_post_url && (
                            <a href={n.wp_post_url} target="_blank" rel="noreferrer">
                              <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 rounded-lg">
                                <ExternalLink size={12} /> Abrir
                              </Button>
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <Footer />
      </main>
    </div>
  );
}
