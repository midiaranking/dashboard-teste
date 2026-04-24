import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FileText,
  Sparkles,
  ExternalLink,
  Eye,
  Wand2,
  Send,
  Loader2,
  Globe,
  ChevronDown,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { usePortals } from "@/hooks/useDatabase";

type Mode = "collected" | "generated";

const STAGE_LABELS: Record<string, string> = {
  collected: "Coletado",
  rewriting: "Reescrevendo",
  rewritten: "Reescrito",
  image_pending: "Aguardando imagem",
  image_generated: "Imagem gerada",
  imaged: "Com imagem",
  publishing: "Publicando",
  published: "Publicado",
  error: "Erro",
};

export default function CollectedNewsList({ mode }: { mode: Mode }) {
  const qc = useQueryClient();
  const { data: portals } = usePortals();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["news-pipeline", mode],
    queryFn: async () => {
      let query = supabase
        .from("news")
        .select(
          "id, title, subtitle, content, original_content, source_url, image_url, category, pipeline_stage, rewrite_status, publish_status, wp_post_url, created_at, portal_id, portals(name)"
        )
        .order("created_at", { ascending: false })
        .limit(50);

      if (mode === "collected") {
        query = query.in("pipeline_stage", ["collected", "rewriting"]);
      } else {
        query = query.in("pipeline_stage", [
          "rewritten",
          "image_pending",
          "image_generated",
          "imaged",
          "publishing",
          "published",
        ]);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 15000,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["news-pipeline"] });
  };

  const handleRewrite = async (item: any) => {
    setBusyId(item.id);
    try {
      const { data, error } = await supabase.functions.invoke("pipeline-process", {
        body: { news_id: item.id, action: "rewrite" },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Reescrita concluída");
      refresh();
    } catch (e: any) {
      toast.error("Erro ao reescrever", { description: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const publishToPortal = async (item: any, portalId: string, portalName?: string) => {
    const { data, error } = await supabase.functions.invoke("publish-wp", {
      body: {
        portal_id: portalId,
        title: item.title,
        subtitle: item.subtitle || "",
        content_html: item.content || item.original_content || "",
        category: item.category,
        post_status: "draft",
        image_url: item.image_url,
      },
    });
    if (error) throw error;
    if ((data as any)?.error || (data as any)?.success === false) {
      throw new Error((data as any)?.error || `Falha em ${portalName || portalId}`);
    }
    return data;
  };

  const handlePublishOne = async (item: any, portalId: string, portalName: string) => {
    setBusyId(item.id);
    try {
      const result = await publishToPortal(item, portalId, portalName);
      // Se for o portal da própria news, atualiza pipeline_stage
      if (portalId === item.portal_id) {
        await supabase
          .from("news")
          .update({
            publish_status: "done",
            pipeline_stage: "published",
            wp_post_url: (result as any)?.post_url || null,
            wp_post_id: (result as any)?.post_id ? String((result as any).post_id) : null,
          })
          .eq("id", item.id);
      }
      toast.success(`Publicado em ${portalName}`);
      refresh();
    } catch (e: any) {
      toast.error("Erro ao publicar", { description: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishAll = async (item: any) => {
    if (!portals?.length) {
      toast.error("Nenhum portal cadastrado");
      return;
    }
    setBusyId(item.id);
    let ok = 0;
    const errors: string[] = [];
    for (const p of portals) {
      try {
        await publishToPortal(item, p.id, p.name);
        ok++;
      } catch (e: any) {
        errors.push(`${p.name}: ${e.message}`);
      }
    }
    if (ok > 0) {
      toast.success(`Publicado em ${ok} de ${portals.length} portais`);
      // Marca como publicado se ao menos um deu certo
      await supabase
        .from("news")
        .update({ publish_status: "done", pipeline_stage: "published" })
        .eq("id", item.id);
      refresh();
    }
    if (errors.length) {
      toast.error("Alguns portais falharam", { description: errors.slice(0, 3).join("\n") });
    }
    setBusyId(null);
  };

  if (isLoading) {
    return (
      <div className="grid gap-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-[2rem]" />
        ))}
      </div>
    );
  }

  if (!data?.length) {
    const Icon = mode === "collected" ? FileText : Sparkles;
    return (
      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardContent className="flex flex-col items-center justify-center py-16">
          <Icon size={48} className="text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            {mode === "collected"
              ? "Nenhum conteúdo coletado ainda"
              : "Nenhum conteúdo gerado ainda"}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-3">
        {data.map((item: any) => {
          const isBusy = busyId === item.id;
          const canRewrite = item.pipeline_stage === "collected";
          return (
            <Card
              key={item.id}
              className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow"
            >
              <CardContent className="p-5 flex items-center gap-4">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt=""
                    className="w-16 h-16 rounded-2xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center shrink-0">
                    {mode === "collected" ? (
                      <FileText size={20} className="text-accent-foreground" />
                    ) : (
                      <Sparkles size={20} className="text-accent-foreground" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm line-clamp-1">{item.title}</p>
                  {item.subtitle && (
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                      {item.subtitle}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <Badge variant="secondary" className="rounded-xl text-[10px]">
                      {STAGE_LABELS[item.pipeline_stage] || item.pipeline_stage}
                    </Badge>
                    {item.category && (
                      <Badge variant="outline" className="rounded-xl text-[10px]">
                        {item.category}
                      </Badge>
                    )}
                    {item.portals?.name && (
                      <Badge variant="outline" className="rounded-xl text-[10px]">
                        {item.portals.name}
                      </Badge>
                    )}
                    {item.source_url && (
                      <span className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                        Fonte: {(() => { try { return new URL(item.source_url).hostname.replace(/^www\./, ""); } catch { return item.source_url; } })()}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      {formatDistanceToNow(new Date(item.created_at), { addSuffix: true, locale: ptBR })}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewItem(item)}
                    className="rounded-xl gap-1.5 h-9"
                    title="Visualizar notícia"
                  >
                    <Eye size={14} /> Ver
                  </Button>

                  {item.source_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                      className="rounded-xl gap-1.5 h-9"
                      title="Abrir notícia original"
                    >
                      <a href={item.source_url} target="_blank" rel="noopener">
                        <ExternalLink size={14} /> Original
                      </a>
                    </Button>
                  )}

                  {canRewrite && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleRewrite(item)}
                      disabled={isBusy}
                      className="rounded-xl gap-1.5 h-9"
                      title="Reescrever automaticamente com IA"
                    >
                      {isBusy ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Wand2 size={14} />
                      )}
                      Reescrever
                    </Button>
                  )}

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        disabled={isBusy}
                        className="rounded-xl gap-1.5 h-9 bg-primary text-primary-foreground"
                      >
                        {isBusy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Send size={14} />
                        )}
                        Publicar
                        <ChevronDown size={12} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-2xl w-60">
                      <DropdownMenuLabel>Publicar em…</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => handlePublishAll(item)}
                        className="gap-2 rounded-xl cursor-pointer"
                      >
                        <Globe size={14} /> Todos os portais
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {portals?.map((p) => (
                        <DropdownMenuItem
                          key={p.id}
                          onClick={() => handlePublishOne(item, p.id, p.name)}
                          className="gap-2 rounded-xl cursor-pointer"
                        >
                          <Send size={14} /> {p.name}
                        </DropdownMenuItem>
                      ))}
                      {!portals?.length && (
                        <DropdownMenuItem disabled>Nenhum portal cadastrado</DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Preview Dialog */}
      <Dialog open={!!previewItem} onOpenChange={(o) => !o && setPreviewItem(null)}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl pr-8">{previewItem?.title}</DialogTitle>
          </DialogHeader>
          {previewItem && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="secondary" className="rounded-xl text-[10px]">
                  {STAGE_LABELS[previewItem.pipeline_stage] || previewItem.pipeline_stage}
                </Badge>
                {previewItem.category && (
                  <Badge variant="outline" className="rounded-xl text-[10px]">
                    {previewItem.category}
                  </Badge>
                )}
                {previewItem.source_url && (
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="rounded-xl gap-1.5 h-7 ml-auto"
                  >
                    <a href={previewItem.source_url} target="_blank" rel="noopener">
                      <ExternalLink size={12} /> Abrir original
                    </a>
                  </Button>
                )}
              </div>

              {previewItem.image_url && (
                <img
                  src={previewItem.image_url}
                  alt=""
                  className="w-full max-h-72 object-cover rounded-2xl"
                />
              )}

              {previewItem.subtitle && (
                <p className="text-sm text-muted-foreground italic">{previewItem.subtitle}</p>
              )}

              <div
                className="prose prose-sm max-w-none dark:prose-invert text-foreground"
                dangerouslySetInnerHTML={{
                  __html:
                    previewItem.content ||
                    previewItem.original_content ||
                    "<p><em>Sem conteúdo</em></p>",
                }}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
