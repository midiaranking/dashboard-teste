import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { usePortalsV2 as usePortals } from "@/hooks/usePortals";
import {
  useScheduledVideos,
  useEnqueueVideo,
  useDownloadNow,
  useScheduleVideo,
  usePostNow,
  useDeleteVideo,
  useSyncBufferStatus,
  ScheduledVideo,
} from "@/hooks/useScheduledVideos";
import { Video, Plus, Trash2, Send, Loader2, ExternalLink, Calendar, Download, RefreshCw, ListVideo, Rss, LayoutDashboard, FolderOpen, Settings as SettingsIcon, Zap } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import VideoDetailsDialog from "@/components/VideoDetailsDialog";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import VideoFeedsList from "@/components/automacao/VideoFeedsList";
import VideoDashboard from "@/components/automacao/VideoDashboard";
import VideoCollectedList from "@/components/automacao/VideoCollectedList";
import VideoSettings from "@/components/automacao/VideoSettings";

type PillItem = { value: string; label: string; icon: any };
function PillTabsList({ items }: { items: PillItem[] }) {
  return (
    <TabsPrimitive.List className="flex flex-wrap gap-2 bg-transparent p-0 h-auto">
      {items.map(({ value, label, icon: Icon }) => (
        <TabsPrimitive.Trigger
          key={value}
          value={value}
          className="inline-flex items-center gap-1 h-9 px-3 rounded-md text-sm font-medium border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-transparent data-[state=active]:shadow-sm transition-colors"
        >
          <Icon size={14} className="mr-1" /> {label}
        </TabsPrimitive.Trigger>
      ))}
    </TabsPrimitive.List>
  );
}

const TARGETS = ["Instagram", "TikTok"];

// Mapeia status técnicos para 3 categorias visíveis: pendente, publicado, não publicado
type PubStatus = "pendente" | "publicado" | "nao_publicado";

function getPubStatus(status?: string | null): PubStatus {
  if (status === "sent") return "publicado";
  if (status === "error") return "nao_publicado";
  return "pendente"; // queued, downloading, ready, scheduled, pending, null
}

const PUB_STATUS_STYLE: Record<PubStatus, string> = {
  pendente: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  publicado: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  nao_publicado: "bg-destructive/10 text-destructive",
};

const PUB_STATUS_LABEL: Record<PubStatus, string> = {
  pendente: "Pendente",
  publicado: "Publicado",
  nao_publicado: "Não publicado",
};

// Detalhe técnico do estado interno (mostrado em texto pequeno)
const STATUS_LABEL: Record<string, string> = {
  queued: "na fila",
  downloading: "baixando",
  ready: "pronto",
  scheduled: "agendado",
  sent: "postado",
  error: "erro",
  pending: "pendente",
};

// Monta legenda final juntando os pedaços do prompt
function buildCaption(parts: { caption: string; credits: string; cta: string; hashtags: string }) {
  const blocks: string[] = [];
  if (parts.caption.trim()) blocks.push(parts.caption.trim());
  if (parts.cta.trim()) blocks.push(parts.cta.trim());
  if (parts.credits.trim()) blocks.push(`🎥 Créditos: ${parts.credits.trim().replace(/^@/, "@")}`);
  if (parts.hashtags.trim()) {
    const tags = parts.hashtags
      .split(/[\s,]+/)
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t : `#${t}`))
      .join(" ");
    blocks.push(tags);
  }
  return blocks.join("\n\n");
}

export default function AutomacaoSocialPage() {
  const { data: videos, isLoading } = useScheduledVideos();
  const { data: portals } = usePortals();
  const enqueue = useEnqueueVideo();
  const downloadNow = useDownloadNow();
  const schedule = useScheduleVideo();
  const postNow = usePostNow();
  const remove = useDeleteVideo();
  const syncStatus = useSyncBufferStatus();

  const [url, setUrl] = useState("");
  const [portalIds, setPortalIds] = useState<string[]>([]);
  const [targets, setTargets] = useState<string[]>(["Instagram", "TikTok"]);
  const [scheduleAt, setScheduleAt] = useState<string>("");
  const [showPrompt, setShowPrompt] = useState(false);
  const [caption, setCaption] = useState("");
  const [credits, setCredits] = useState("");
  const [cta, setCta] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [selected, setSelected] = useState<ScheduledVideo | null>(null);

  const allPortalIds = (portals || []).map((p) => p.id);
  const allSelected = allPortalIds.length > 0 && portalIds.length === allPortalIds.length;

  const togglePortal = (id: string) =>
    setPortalIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleAllPortals = () =>
    setPortalIds(allSelected ? [] : allPortalIds);

  const portalsLabel = (() => {
    if (!portalIds.length) return "Selecione";
    if (allSelected) return "Todos os portais";
    if (portalIds.length === 1) {
      return (portals || []).find((p) => p.id === portalIds[0])?.name || "1 portal";
    }
    return `${portalIds.length} portais`;
  })();

  const toggle = (t: string) =>
    setTargets((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const resetForm = () => {
    setUrl("");
    setScheduleAt("");
    setCaption("");
    setCredits("");
    setCta("");
    setHashtags("");
  };

  const buildEnqueueArgs = () => {
    const isoScheduled = scheduleAt ? new Date(scheduleAt).toISOString() : null;
    const finalCaption = buildCaption({ caption, credits, cta, hashtags });
    const targetPortals = portalIds.length ? portalIds : [null];
    return { isoScheduled, finalCaption, targetPortals };
  };

  const handleEnqueue = async () => {
    if (!url) return;
    const { isoScheduled, finalCaption, targetPortals } = buildEnqueueArgs();
    for (const pid of targetPortals) {
      await enqueue.mutateAsync({
        url,
        portal_id: pid,
        caption: finalCaption,
        targets,
        scheduled_at: isoScheduled,
      });
    }
    resetForm();
  };

  // "Postar agora" no form: cria + dispara fluxo automático de download/publicação
  const handlePostNowForm = async () => {
    if (!url) return;
    const { finalCaption, targetPortals } = buildEnqueueArgs();
    const created: any[] = [];
    for (const pid of targetPortals) {
      const res: any = await enqueue.mutateAsync({
        url,
        portal_id: pid,
        caption: finalCaption,
        targets,
        scheduled_at: null,
      });
      // o backend retorna o vídeo criado em data.video (ou similar). Como pode variar,
      // leremos pela URL na próxima query — aqui só guardamos o id se vier
      const id = res?.video?.id || res?.id || res?.video_id;
      if (id) created.push(id);
    }
    // dispara post-now para cada um (se não conseguimos os ids, o usuário pode usar o card)
    for (const id of created) {
      postNow.mutate(id);
    }
    resetForm();
  };

  const handleSchedule = (id: string) => {
    const isoScheduled = scheduleAt ? new Date(scheduleAt).toISOString() : undefined;
    schedule.mutate({ video_id: id, scheduled_at: isoScheduled });
  };

  const [tab, setTab] = useState("postagem");

  const TAB_INFO: Record<string, { title: string; subtitle: string }> = {
    postagem: { title: "Coletor Vídeo", subtitle: "Repostar vídeos do TikTok/Instagram via Buffer" },
    fontes: { title: "Coletor Vídeo", subtitle: "Cadastre perfis, hashtags ou trending para coleta automática" },
    dashboard: { title: "Coletor Vídeo", subtitle: "Visão geral da coleta e publicação de vídeos" },
    coletados: { title: "Coletor Vídeo", subtitle: "Vídeos coletados automaticamente das suas fontes" },
    configuracoes: { title: "Coletor Vídeo", subtitle: "Logs de execução e configurações do coletor" },
  };
  const current = TAB_INFO[tab] || TAB_INFO.postagem;

  return (
    <div className="min-h-screen bg-background flex p-4 sm:p-6 md:p-10">
      <Sidebar />
      <main className="flex-1 md:ml-32 overflow-x-hidden w-full">
        <Header />
        <div className="mt-6 md:mt-8 space-y-6">
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <div>
              <h1 className="text-3xl font-black">{current.title}</h1>
              <p className="text-muted-foreground">{current.subtitle}</p>
            </div>

            <div className="mt-6">
              <PillTabsList items={[
                { value: "postagem", label: "Postagem", icon: ListVideo },
                { value: "fontes", label: "Fontes", icon: Rss },
                { value: "dashboard", label: "Dashboard", icon: LayoutDashboard },
                { value: "coletados", label: "Vídeos coletados", icon: FolderOpen },
                { value: "configuracoes", label: "Configurações", icon: SettingsIcon },
              ]} />
            </div>

            <TabsContent value="postagem" className="space-y-6 mt-6">
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => syncStatus.mutate()}
                  disabled={syncStatus.isPending}
                  className="rounded-xl gap-2"
                >
                  {syncStatus.isPending ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                  Checar status
                </Button>
              </div>
          {/* Barra inline para adicionar novo vídeo */}
          <Card className="border-none shadow-sm bg-card rounded-[2rem]">
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-2 xl:col-span-5">
                  <Label className="text-xs text-muted-foreground">Link TikTok ou Instagram *</Label>
                  <Input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://www.tiktok.com/..."
                    className="rounded-xl bg-muted/30 border-none mt-1"
                  />
                </div>
                <div className="xl:col-span-3">
                  <Label className="text-xs text-muted-foreground">Portais</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start rounded-xl bg-muted/30 border-none mt-1 font-normal h-10 truncate"
                      >
                        <span className="truncate">{portalsLabel}</span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 p-2 rounded-xl">
                      <label className="flex items-center gap-2 px-2 py-1.5 text-sm font-medium rounded-md hover:bg-accent cursor-pointer">
                        <Checkbox checked={allSelected} onCheckedChange={toggleAllPortals} />
                        Todos os portais
                      </label>
                      <div className="h-px bg-border my-1" />
                      <div className="max-h-60 overflow-y-auto">
                        {(portals || []).map((p) => (
                          <label
                            key={p.id}
                            className="flex items-center gap-2 px-2 py-1.5 text-sm rounded-md hover:bg-accent cursor-pointer"
                          >
                            <Checkbox
                              checked={portalIds.includes(p.id)}
                              onCheckedChange={() => togglePortal(p.id)}
                            />
                            <span className="truncate">{p.name}</span>
                          </label>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="xl:col-span-2">
                  <Label className="text-xs text-muted-foreground">Destinos</Label>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 min-h-10 items-center">
                    {TARGETS.map((t) => (
                      <label key={t} className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                        <Checkbox checked={targets.includes(t)} onCheckedChange={() => toggle(t)} />
                        {t}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="xl:col-span-2">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1">
                    <Calendar size={12} /> Agendar
                  </Label>
                  <Input
                    type="datetime-local"
                    value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value)}
                    className="rounded-xl bg-muted/30 border-none mt-1 w-full min-w-0"
                  />
                </div>
              </div>

              {/* Linha de ações: 3 padrões do sistema */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  onClick={handlePostNowForm}
                  disabled={enqueue.isPending || postNow.isPending || !url || !!scheduleAt}
                  className="rounded-xl h-10 gap-1.5"
                  title={scheduleAt ? "Remova o horário para postar agora" : "Baixa e publica imediatamente"}
                >
                  {postNow.isPending ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                  Postar agora
                </Button>
                <Button
                  onClick={handleEnqueue}
                  disabled={enqueue.isPending || !url || !scheduleAt}
                  variant="outline"
                  className="rounded-xl h-10 gap-1.5"
                  title={!scheduleAt ? "Defina um horário em 'Agendar'" : "Agenda no Buffer no horário definido"}
                >
                  {enqueue.isPending ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
                  Agendar
                </Button>
                <Button
                  onClick={handleEnqueue}
                  disabled={enqueue.isPending || !url}
                  variant="outline"
                  className="rounded-xl h-10 gap-1.5 bg-muted/40"
                  title="Adiciona à fila aguardando confirmação manual"
                >
                  {enqueue.isPending ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                  Adicionar à fila
                </Button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowPrompt((v) => !v)}
                  className="text-xs text-muted-foreground hover:text-primary underline"
                >
                  {showPrompt ? "− Ocultar prompt" : "+ Personalizar prompt (créditos, CTA, hashtags, legenda)"}
                </button>
                {showPrompt && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">Legenda</Label>
                      <Textarea
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder="Texto principal do post..."
                        rows={3}
                        className="rounded-xl bg-muted/30 border-none mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">CTA (chamada para ação)</Label>
                      <Textarea
                        value={cta}
                        onChange={(e) => setCta(e.target.value)}
                        placeholder="Comenta aí o que achou! 👇"
                        rows={3}
                        className="rounded-xl bg-muted/30 border-none mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Créditos</Label>
                      <Input
                        value={credits}
                        onChange={(e) => setCredits(e.target.value)}
                        placeholder="@usuario_original"
                        className="rounded-xl bg-muted/30 border-none mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Hashtags</Label>
                      <Input
                        value={hashtags}
                        onChange={(e) => setHashtags(e.target.value)}
                        placeholder="#futebol #viral #brasil"
                        className="rounded-xl bg-muted/30 border-none mt-1"
                      />
                    </div>
                    <p className="md:col-span-2 text-xs text-muted-foreground">
                      Se você deixar tudo vazio, a IA gera a legenda automaticamente.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {isLoading ? (
            <div className="grid gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 rounded-[2rem]" />
              ))}
            </div>
          ) : !videos?.length ? (
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="flex flex-col items-center py-16">
                <Video size={48} className="text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Nenhum vídeo cadastrado</p>
              </CardContent>
            </Card>
          ) : (() => {
            // Apenas vídeos adicionados manualmente (sem video_feed_id)
            const manualVideos = videos.filter((v) => !v.video_feed_id);
            if (!manualVideos.length) {
              return (
                <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                  <CardContent className="flex flex-col items-center py-16">
                    <Video size={48} className="text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">Nenhum vídeo na fila de postagem</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Adicione um link acima ou envie um vídeo coletado para a fila
                    </p>
                  </CardContent>
                </Card>
              );
            }
            return (
            <div className="grid gap-4">
              {(() => {
                // Agrupa vídeos com a mesma URL (ou pelo id se não houver url)
                const groups = new Map<string, ScheduledVideo[]>();
                for (const v of manualVideos) {
                  const key = v.url || `__no_url__${v.id}`;
                  const arr = groups.get(key) || [];
                  arr.push(v);
                  groups.set(key, arr);
                }
                // Mantém ordem de criação (mais recente primeiro) pelo primeiro item de cada grupo
                const groupList = Array.from(groups.values()).sort(
                  (a, b) => new Date(b[0].created_at).getTime() - new Date(a[0].created_at).getTime()
                );
                return groupList.map((group) => {
                  const v = group[0]; // representante do grupo
                  const pub = getPubStatus(v.status);
                  const portalNames = Array.from(
                    new Set(group.map((x) => x.portals?.name).filter(Boolean) as string[])
                  );
                  const portalsLabel = portalNames.length ? portalNames.join(", ") : "Sem portal";
                  const allTargets = Array.from(
                    new Set(group.flatMap((x) => x.targets || []))
                  );
                  const anyQueued = group.some((x) => x.status === "queued");
                  const anyReady = group.some((x) => x.status === "ready");
                  return (
                    <Card
                      key={group.map((x) => x.id).join("-")}
                      className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => setSelected(v)}
                    >
                      <CardContent className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4">
                        <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0 w-full">
                          <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center shrink-0">
                            <Video size={22} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <p className="font-bold truncate min-w-0 flex-1">{v.title || v.url || "Sem título"}</p>
                              {v.url && v.status === "ready" && (
                                <a
                                  href={v.url}
                                  target="_blank"
                                  rel="noopener"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-muted-foreground hover:text-primary shrink-0"
                                >
                                  <ExternalLink size={14} />
                                </a>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2 lg:truncate">
                              {v.creator ? `@${v.creator} · ` : ""}
                              {v.caption || "Sem legenda"}
                            </p>
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground flex-wrap">
                              <span className="truncate">{portalsLabel}</span>
                              <span>·</span>
                              <span>{allTargets.join(", ") || "—"}</span>
                              <span>·</span>
                              {pub === "publicado" && v.sent_at ? (
                                <span>
                                  postado {formatDistanceToNow(new Date(v.sent_at), { addSuffix: true, locale: ptBR })}
                                </span>
                              ) : v.scheduled_at ? (
                                <span className="text-primary font-medium">
                                  📅 Agendado p/ {new Date(v.scheduled_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                                </span>
                              ) : (
                                <span>
                                  {formatDistanceToNow(new Date(v.created_at), { addSuffix: true, locale: ptBR })}
                                </span>
                              )}
                            </div>
                            {v.error_message && (
                              <p className="text-xs text-destructive mt-1 break-words">{v.error_message}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap justify-end lg:justify-start lg:shrink-0">
                          <span
                            className={`text-xs px-3 py-1 rounded-lg font-medium whitespace-nowrap ${PUB_STATUS_STYLE[pub]}`}
                            title={STATUS_LABEL[v.status || "pending"] || v.status || ""}
                          >
                            {PUB_STATUS_LABEL[pub]}
                          </span>

                          {/* Postar agora: disponível para qualquer vídeo ainda não publicado/agendado */}
                          {(group.some((x) => ["pending", "queued", "downloading", "ready", "error"].includes(x.status || ""))) && (
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                // Pega o melhor candidato (ready > queued > pending > error)
                                const priority = ["ready", "queued", "pending", "downloading", "error"];
                                const target = priority
                                  .map((s) => group.find((x) => x.status === s))
                                  .find(Boolean) || v;
                                postNow.mutate(target!.id);
                              }}
                              disabled={postNow.isPending}
                              className="rounded-xl gap-2"
                              title="Baixa (se necessário) e publica imediatamente"
                            >
                              {postNow.isPending ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                              <span className="hidden sm:inline">Postar agora</span>
                            </Button>
                          )}

                          {anyQueued && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                const target = group.find((x) => x.status === "queued") || v;
                                downloadNow.mutate(target.id);
                              }}
                              disabled={downloadNow.isPending}
                              className="rounded-xl gap-2"
                            >
                              {downloadNow.isPending ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Download size={14} />
                              )}
                              <span className="hidden sm:inline">Baixar</span>
                            </Button>
                          )}

                          {anyReady && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                group
                                  .filter((x) => x.status === "ready")
                                  .forEach((x) => handleSchedule(x.id));
                              }}
                              disabled={schedule.isPending}
                              className="rounded-xl gap-2"
                            >
                              {schedule.isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                              <span className="hidden sm:inline">Agendar</span>
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              // Remove todos os vídeos do grupo
                              group.forEach((x) => remove.mutate(x.id));
                            }}
                            className="rounded-xl text-destructive"
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                });
              })()}
            </div>
            );
          })()}
            </TabsContent>

            <TabsContent value="fontes" className="mt-6">
              <VideoFeedsList />
            </TabsContent>

            <TabsContent value="dashboard" className="mt-6">
              <VideoDashboard />
            </TabsContent>

            <TabsContent value="coletados" className="mt-6">
              <VideoCollectedList />
            </TabsContent>

            <TabsContent value="configuracoes" className="mt-6">
              <VideoSettings />
            </TabsContent>
          </Tabs>
        </div>
        <Footer />
      </main>

      <VideoDetailsDialog
        video={selected}
        open={!!selected}
        onOpenChange={(v) => !v && setSelected(null)}
      />
    </div>
  );
}
