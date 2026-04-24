import { useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ExternalLink, Trash2, Bot, FileText, Send, Calendar, Globe, Hash, Loader2, CheckCircle2, Clock, XCircle, Sparkles, Image as ImageIcon, Layout } from "lucide-react";
import type { Article } from "@/types/maa";
import { usePublicationsByArticle } from "@/hooks/usePublications";
import { useDeleteArticle } from "@/hooks/useArticles";
import { useRewriteArticle, useGenerateArticleImage, usePublishArticle } from "@/hooks/useArticleActions";
import { useArticleImages, useSelectArticleImage } from "@/hooks/useArticleImages";
import PublishPortalDialog from "./PublishPortalDialog";
import NewsCardComposer from "./NewsCardComposer";
import { gradientFor, initialFor } from "@/lib/gradients";
import { cn } from "@/lib/utils";

interface Props {
  article: Article | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const STATUS_ICON: Record<string, JSX.Element> = {
  published: <CheckCircle2 size={12} className="text-green-600" />,
  pending: <Clock size={12} className="text-amber-500" />,
  draft: <Clock size={12} className="text-muted-foreground" />,
  error: <XCircle size={12} className="text-destructive" />,
  failed: <XCircle size={12} className="text-destructive" />,
};

export default function ArticleDetailSheet({ article, open, onOpenChange }: Props) {
  const [tab, setTab] = useState("original");
  const [publishOpen, setPublishOpen] = useState(false);
  const { data: publications, isLoading: loadingPubs } = usePublicationsByArticle(article?.id);
  const del = useDeleteArticle();
  const rewrite = useRewriteArticle();
  const genImage = useGenerateArticleImage();
  const publish = usePublishArticle();
  const { data: imageHistory } = useArticleImages(article?.id);
  const selectImage = useSelectArticleImage();

  if (!article) return null;
  const a: any = article;

  const hasOriginal = !!(a.original_title || a.original_text || a.original_description);
  const hasRewrite = !!(a.ai_title || a.ai_content_html);
  const heroImg = a.final_image_url || a.image_url || a.original_image_url || a.ai_image_url;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl p-0 overflow-y-auto">
        {/* Hero */}
        <div className={`relative h-56 ${heroImg ? "" : gradientFor(a.category || a.feed_name)}`}>
          {heroImg ? (
            <img src={heroImg} alt={a.title || ""} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-7xl font-black text-white/30">{initialFor(a.feed_name || a.category)}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex flex-wrap gap-1.5">
            {a.category && <Badge className="bg-background/90 text-foreground hover:bg-background/90">{a.category}</Badge>}
            {a.pub_mode === "ai" && <Badge className="bg-violet-500/90 hover:bg-violet-500/90 gap-1"><Bot size={10} /> IA</Badge>}
            <Badge variant="outline" className="bg-background/90 gap-1">
              {STATUS_ICON[a.status] || STATUS_ICON.pending}
              {a.status}
            </Badge>
          </div>
        </div>

        <div className="px-6 pb-6 space-y-4">
          <div>
            <h1 className="text-xl font-bold leading-tight">{a.title || a.original_title || "Sem título"}</h1>
            {(a.subtitle || a.ai_subtitle) && (
              <p className="text-sm text-muted-foreground mt-1">{a.subtitle || a.ai_subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Calendar size={11} /> {new Date(a.collected_at).toLocaleString("pt-BR")}</span>
            <span className="flex items-center gap-1.5"><Globe size={11} /> {a.feed_name || a.source_domain}</span>
            <span className="flex items-center gap-1.5"><Hash size={11} /> {a.word_count || 0} palavras</span>
            {a.ai_model && <span className="flex items-center gap-1.5"><Bot size={11} /> {a.ai_provider}/{a.ai_model}</span>}
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="original" className="gap-1.5"><FileText size={13} /> Original</TabsTrigger>
              <TabsTrigger value="reescrito" className="gap-1.5"><Bot size={13} /> Reescrito</TabsTrigger>
              <TabsTrigger value="card" className="gap-1.5"><Layout size={13} /> Card</TabsTrigger>
              <TabsTrigger value="portais" className="gap-1.5"><Send size={13} /> Portais ({publications?.length || 0})</TabsTrigger>
            </TabsList>

            {/* TAB: ORIGINAL */}
            <TabsContent value="original" className="space-y-4 pt-4">
              {(() => {
                if (!hasOriginal) {
                  return <p className="text-sm text-muted-foreground italic">Nenhum conteúdo original capturado.</p>;
                }

                const desc = (a.original_description || "").trim();
                const text = (a.original_text || "").trim();
                const subtitleShown = (a.subtitle || a.ai_subtitle || "").trim();

                // Evita repetir descrição se já é o subtítulo OU se o texto já começa com ela
                const showDesc =
                  desc &&
                  desc !== subtitleShown &&
                  !text.toLowerCase().startsWith(desc.toLowerCase());

                // Quebra em parágrafos. Se houver quebras de linha, usa-as.
                // Caso contrário, agrupa frases em blocos de ~3 para criar parágrafos legíveis.
                let paragraphs: string[] = [];
                if (/\n/.test(text)) {
                  paragraphs = text
                    .split(/\n\s*\n|\n/g)
                    .map((p) => p.trim())
                    .filter(Boolean);
                } else {
                  // Divide em sentenças preservando o pontuador final
                  const sentences = text.match(/[^.!?]+[.!?]+(?:["')\]]+)?(?:\s+|$)/g) || [text];
                  const cleaned = sentences.map((s) => s.trim()).filter(Boolean);
                  const chunkSize = 3;
                  for (let i = 0; i < cleaned.length; i += chunkSize) {
                    paragraphs.push(cleaned.slice(i, i + chunkSize).join(" "));
                  }
                }

                return (
                  <>
                    {a.original_image_url && a.original_image_url !== heroImg && (
                      <img src={a.original_image_url} alt="" className="w-full rounded-lg" />
                    )}
                    {showDesc && (
                      <p className="text-sm text-muted-foreground font-medium">{desc}</p>
                    )}
                    {paragraphs.length > 0 && (
                      <div className="space-y-3 text-sm leading-relaxed border-l-2 border-muted pl-4">
                        {paragraphs.map((p, i) => (
                          <p key={i} className="text-foreground/80">{p}</p>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </TabsContent>

            {/* TAB: REESCRITO */}
            <TabsContent value="reescrito" className="space-y-4 pt-4">
              {!hasRewrite ? (
                <div className="text-sm text-muted-foreground italic flex items-center gap-2">
                  <Bot size={14} /> Esta notícia ainda não foi reescrita pela IA.
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge variant="outline" className="gap-1"><Bot size={11} /> {a.ai_provider || "IA"}</Badge>
                    {a.ai_model && <Badge variant="outline">{a.ai_model}</Badge>}
                    {a.ai_rewritten_at && (
                      <span className="text-muted-foreground">
                        Reescrito em {new Date(a.ai_rewritten_at).toLocaleString("pt-BR")}
                      </span>
                    )}
                  </div>
                  {(a.ai_image_url || (imageHistory && imageHistory.length > 0)) && (
                    <div className="space-y-2">
                      {a.ai_image_url && (
                        <img src={a.ai_image_url} alt="" className="w-full rounded-lg" />
                      )}
                      {imageHistory && imageHistory.length > 0 && (
                        <div>
                          <p className="text-[11px] text-muted-foreground mb-1.5">Histórico ({imageHistory.length}/4) — clique para usar como final</p>
                          <div className="grid grid-cols-4 gap-1.5">
                            {imageHistory.map((img) => {
                              const isSelected = img.image_url === a.final_image_url;
                              return (
                                <button
                                  key={img.id}
                                  type="button"
                                  onClick={() => img.image_url && selectImage.mutate({ articleId: a.id, imageUrl: img.image_url })}
                                  disabled={selectImage.isPending}
                                  className={cn(
                                    "relative aspect-video rounded-md overflow-hidden border-2 transition",
                                    isSelected ? "border-primary ring-2 ring-primary/30" : "border-transparent hover:border-muted-foreground/40"
                                  )}
                                >
                                  <img src={img.image_url!} alt="" className="w-full h-full object-cover" />
                                  {isSelected && (
                                    <div className="absolute top-0.5 right-0.5 bg-primary rounded-full p-0.5">
                                      <CheckCircle2 size={10} className="text-primary-foreground" />
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full gap-1.5"
                        disabled={genImage.isPending}
                        onClick={() => genImage.mutate({ article: a, retry: true })}
                      >
                        {genImage.isPending ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                        Tentar outro ângulo
                      </Button>
                    </div>
                  )}
                  <div>
                    <h2 className="font-bold text-base">{a.ai_title}</h2>
                    {a.ai_subtitle && <p className="text-sm text-muted-foreground mt-1">{a.ai_subtitle}</p>}
                  </div>
                  {a.ai_content_html && (
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ __html: a.ai_content_html }}
                    />
                  )}
                </>
              )}
            </TabsContent>

            {/* TAB: CARD SOCIAL */}
            <TabsContent value="card" className="pt-4">
              <NewsCardComposer
                defaultTitle={a.ai_title || a.title || a.original_title || ""}
                defaultImageUrl={a.final_image_url || a.ai_image_url || a.image_url || a.original_image_url || ""}
                defaultCategory={a.category || ""}
              />
            </TabsContent>

            {/* TAB: PORTAIS */}
            <TabsContent value="portais" className="space-y-3 pt-4">
              {loadingPubs ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 size={14} className="animate-spin" /> Carregando publicações...
                </div>
              ) : !publications?.length ? (
                <div className="text-sm text-muted-foreground italic flex items-center gap-2">
                  <Send size={14} /> Esta notícia ainda não foi publicada em nenhum portal.
                </div>
              ) : (
                publications.map((p) => (
                  <div key={p.id} className="border rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Send size={13} className="text-muted-foreground shrink-0" />
                        <span className="font-medium text-sm truncate">{p.portal_name || "Portal"}</span>
                      </div>
                      <Badge variant="outline" className="gap-1 shrink-0">
                        {STATUS_ICON[p.status] || STATUS_ICON.pending}
                        {p.status}
                      </Badge>
                    </div>
                    {p.title && <p className="text-xs font-medium line-clamp-2">{p.title}</p>}
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      {p.ai_model && <span><Bot size={10} className="inline mr-0.5" />{p.ai_provider}/{p.ai_model}</span>}
                      {p.published_at && <span><Calendar size={10} className="inline mr-0.5" />{new Date(p.published_at).toLocaleString("pt-BR")}</span>}
                    </div>
                  </div>
                ))
              )}
            </TabsContent>
          </Tabs>

          <Separator />

          {/* Ações manuais */}
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={rewrite.isPending}
              onClick={() => rewrite.mutate(a, { onSuccess: () => setTab("reescrito") })}
            >
              {rewrite.isPending ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {hasRewrite ? "Reescrever" : "Reescrever IA"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={genImage.isPending}
              onClick={() => genImage.mutate({ article: a })}
            >
              {genImage.isPending ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
              Gerar imagem
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              disabled={publish.isPending}
              onClick={() => setPublishOpen(true)}
            >
              {publish.isPending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              Publicar
            </Button>
          </div>

          <div className="flex gap-2">
            <a href={a.source_url} target="_blank" rel="noreferrer" className="flex-1">
              <Button variant="outline" className="w-full gap-2">
                <ExternalLink size={14} /> Ver Fonte Original
              </Button>
            </a>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => {
                if (confirm("Excluir esta notícia?")) {
                  del.mutate(a.id);
                  onOpenChange(false);
                }
              }}
            >
              <Trash2 size={14} />
            </Button>
          </div>
        </div>

        <PublishPortalDialog
          open={publishOpen}
          onOpenChange={setPublishOpen}
          loading={publish.isPending}
          defaultCategory={a.category}
          onConfirm={(payload) => {
            publish.mutate(
              { article: a, ...payload },
              {
                onSuccess: () => {
                  setPublishOpen(false);
                  setTab("portais");
                },
              }
            );
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
