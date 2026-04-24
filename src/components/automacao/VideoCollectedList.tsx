import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Video, ExternalLink, Eye, Heart, MessageCircle, Share2, Music2,
  Clock, Hash, BadgeCheck, Pin, Megaphone, MapPin, Image as ImageIcon, Settings2,
} from "lucide-react";
import { useScheduledVideos, type ScheduledVideo } from "@/hooks/useScheduledVideos";
import VideoDetailsDialog from "@/components/VideoDetailsDialog";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const STATUS_STYLE: Record<string, string> = {
  queued: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  downloading: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  ready: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  scheduled: "bg-primary/10 text-primary",
  sent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  error: "bg-destructive/10 text-destructive",
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

const STATUS_LABEL: Record<string, string> = {
  queued: "Na fila",
  downloading: "Baixando",
  ready: "Pronto",
  scheduled: "Agendado",
  sent: "Publicado",
  error: "Erro",
  pending: "Pendente",
};

function formatNumber(n?: number | null) {
  if (n == null || isNaN(n as number)) return "—";
  const v = Number(n);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(v % 1_000_000 ? 1 : 0).replace(".0", "") + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(v % 1_000 ? 1 : 0).replace(".0", "") + "K";
  return String(v);
}
function formatDuration(s?: number | null) {
  if (!s || s <= 0) return null;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

export default function VideoCollectedList() {
  const { data: videos, isLoading } = useScheduledVideos();
  const [selected, setSelected] = useState<ScheduledVideo | null>(null);
  const [open, setOpen] = useState(false);

  const collected = (videos || []).filter((v) => v.video_feed_id);

  if (isLoading) {
    return (
      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardContent className="py-10 text-center text-muted-foreground">Carregando…</CardContent>
      </Card>
    );
  }

  if (!collected.length) {
    return (
      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardContent className="flex flex-col items-center py-16">
          <Video size={48} className="text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Nenhum vídeo coletado automaticamente ainda</p>
          <p className="text-xs text-muted-foreground mt-1">
            Cadastre fontes na aba "Fontes" para começar a coletar
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-3">
        {collected.map((v) => {
          const status = v.status || "pending";
          const m = v.metadata || {};
          const author = m.author || {};
          const duration = formatDuration(m.duration);
          const thumb = m.thumbnail;
          const hashtags = (m.hashtags || []).slice(0, 5);
          const previewText = (v.title || v.caption || v.url || "").trim();

          return (
            <Card
              key={v.id}
              onClick={() => { setSelected(v); setOpen(true); }}
              className="border-none shadow-sm bg-card rounded-2xl overflow-hidden cursor-pointer hover:bg-accent/30 transition-colors"
            >
              <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row gap-3">
                {/* Thumbnail */}
                <div
                  className="relative w-full sm:w-24 h-40 sm:h-32 shrink-0 rounded-xl bg-accent overflow-hidden group"
                  aria-label="Ver detalhes"
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={previewText.slice(0, 60)}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <ImageIcon size={24} />
                    </div>
                  )}
                  {duration && (
                    <span className="absolute bottom-1 right-1 text-[10px] bg-black/70 text-white px-1.5 py-0.5 rounded">
                      {duration}
                    </span>
                  )}
                </div>

                {/* Conteúdo */}
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="font-bold text-sm truncate">{previewText || "Sem título"}</p>
                        {v.url && (
                          <a
                            href={v.url}
                            target="_blank"
                            rel="noopener"
                            onClick={(e) => e.stopPropagation()}
                            className="text-muted-foreground hover:text-primary shrink-0"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 flex-wrap">
                        {author.avatar && (
                          <img
                            src={author.avatar}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-cover"
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                          />
                        )}
                        {v.creator && (
                          <span className="inline-flex items-center gap-0.5">
                            @{v.creator}
                            {author.verified && <BadgeCheck size={11} className="text-sky-500" />}
                          </span>
                        )}
                        {author.fans != null && <span>· {formatNumber(author.fans)} seguidores</span>}
                        {m.platform && <span className="capitalize">· {m.platform}</span>}
                      </div>
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-lg font-medium whitespace-nowrap ${STATUS_STYLE[status] || "bg-muted"}`}>
                      {STATUS_LABEL[status] || status}
                    </span>
                  </div>

                  {/* Métricas */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Eye size={12} />{formatNumber(m.views)}</span>
                    <span className="inline-flex items-center gap-1"><Heart size={12} />{formatNumber(m.likes)}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle size={12} />{formatNumber(m.comments)}</span>
                    <span className="inline-flex items-center gap-1"><Share2 size={12} />{formatNumber(m.shares)}</span>
                    {m.music?.name && (
                      <span className="inline-flex items-center gap-1 truncate max-w-[180px]" title={`${m.music.name} — ${m.music.author || ""}`}>
                        <Music2 size={12} />{m.music.name}
                      </span>
                    )}
                    {m.locationCreated && (
                      <span className="inline-flex items-center gap-1"><MapPin size={12} />{m.locationCreated}</span>
                    )}
                  </div>

                  {/* Hashtags + flags */}
                  {(hashtags.length > 0 || m.isAd || m.isSponsored || m.isPinned) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {m.isPinned && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary inline-flex items-center gap-1"><Pin size={10} />Fixado</span>
                      )}
                      {(m.isAd || m.isSponsored) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 inline-flex items-center gap-1"><Megaphone size={10} />Patrocinado</span>
                      )}
                      {hashtags.map((h: string) => (
                        <span key={h} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground inline-flex items-center gap-0.5">
                          <Hash size={9} />{h}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Rodapé */}
                  <div className="flex items-center justify-between gap-2 pt-1 mt-auto">
                    <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <Clock size={11} />
                      {m.createTimeISO
                        ? `Publicado ${formatDistanceToNow(new Date(m.createTimeISO), { addSuffix: true, locale: ptBR })}`
                        : `Coletado ${formatDistanceToNow(new Date(v.created_at), { addSuffix: true, locale: ptBR })}`}
                      {" · "}
                      <span>{v.portals?.name || "Sem portal"}</span>
                      {v.targets?.length ? <span>· {v.targets.join(", ")}</span> : null}
                    </p>
                    <button
                      type="button"
                      onClick={() => { setSelected(v); setOpen(true); }}
                      className="text-[11px] text-primary hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <Settings2 size={11} />Detalhes
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <VideoDetailsDialog video={selected} open={open} onOpenChange={setOpen} />
    </>
  );
}
