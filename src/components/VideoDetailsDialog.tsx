import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sparkles, Loader2, Save, ExternalLink, Send, Calendar,
  Eye, Heart, MessageCircle, Share2, Music2, Hash, BadgeCheck, Clock, MapPin,
} from "lucide-react";
import {
  ScheduledVideo,
  useRegenerateCaption,
  useUpdateVideo,
  useScheduleVideo,
  usePostNow,
} from "@/hooks/useScheduledVideos";
import { usePortalsV2 as usePortals } from "@/hooks/usePortals";

const TARGETS = ["Instagram", "TikTok"];

interface Props {
  video: ScheduledVideo | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export default function VideoDetailsDialog({ video, open, onOpenChange }: Props) {
  const { data: portals } = usePortals();
  const update = useUpdateVideo();
  const regen = useRegenerateCaption();
  const schedule = useScheduleVideo();
  const postNow = usePostNow();

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [portalId, setPortalId] = useState<string>("");
  const [targets, setTargets] = useState<string[]>([]);
  const [scheduleAt, setScheduleAt] = useState<string>("");

  useEffect(() => {
    if (!video) return;
    setTitle(video.title || "");
    setCaption(video.caption || "");
    setPortalId(video.portal_id || "");
    setTargets(video.targets || []);
    // Converte ISO UTC -> "YYYY-MM-DDTHH:mm" no fuso local p/ datetime-local
    if (video.scheduled_at) {
      const d = new Date(video.scheduled_at);
      const pad = (n: number) => String(n).padStart(2, "0");
      const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      setScheduleAt(local);
    } else {
      setScheduleAt("");
    }
  }, [video?.id, video?.scheduled_at]);

  if (!video) return null;

  const toggleTarget = (t: string) =>
    setTargets((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const persist = async () => {
    await update.mutateAsync({
      id: video.id,
      title,
      caption,
      portal_id: portalId || null,
      targets,
    });
  };

  const handleSave = async () => {
    await persist();
    onOpenChange(false);
  };

  const handlePostNow = async () => {
    await persist();
    await postNow.mutateAsync(video.id);
    onOpenChange(false);
  };

  const handleScheduleAt = async () => {
    if (!scheduleAt) return;
    await persist();
    const iso = new Date(scheduleAt).toISOString();
    await schedule.mutateAsync({ video_id: video.id, scheduled_at: iso });
    onOpenChange(false);
  };

  const handleRegenerate = async () => {
    const r = await regen.mutateAsync(video.id);
    if (r?.title) setTitle(r.title);
    if (r?.caption) setCaption(r.caption);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Detalhes do vídeo
            {video.url && (
              <a
                href={video.url}
                target="_blank"
                rel="noopener"
                className="text-muted-foreground hover:text-primary"
              >
                <ExternalLink size={16} />
              </a>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {video.url && video.status === "ready" && (
            <video
              src={video.url}
              controls
              className="w-full max-h-72 rounded-2xl bg-black"
            />
          )}

          {(() => {
            const m = video.metadata || {};
            const author = m.author || {};
            const fmt = (n?: number | null) => {
              if (n == null) return "—";
              const v = Number(n);
              if (v >= 1_000_000) return (v / 1_000_000).toFixed(v % 1_000_000 ? 1 : 0).replace(".0", "") + "M";
              if (v >= 1_000) return (v / 1_000).toFixed(v % 1_000 ? 1 : 0).replace(".0", "") + "K";
              return String(v);
            };
            const dur = m.duration ? `${Math.floor(m.duration / 60)}:${String(Math.round(m.duration % 60)).padStart(2, "0")}` : null;
            const hashtags = (m.hashtags || []).slice(0, 12);
            const showRich = m.thumbnail || m.views || m.likes || author.name;
            if (!showRich) return null;
            return (
              <div className="rounded-2xl bg-muted/30 p-3 flex gap-3">
                {m.thumbnail && (
                  <img
                    src={m.thumbnail}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-24 h-32 object-cover rounded-xl shrink-0"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  />
                )}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {author.avatar && (
                      <img src={author.avatar} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    )}
                    {author.profileUrl ? (
                      <a href={author.profileUrl} target="_blank" rel="noopener" className="font-semibold inline-flex items-center gap-1 hover:text-primary">
                        @{author.name || video.creator}
                        {author.verified && <BadgeCheck size={12} className="text-sky-500" />}
                      </a>
                    ) : (
                      <span className="font-semibold">@{author.name || video.creator}</span>
                    )}
                    {author.fans != null && <span className="text-muted-foreground">· {fmt(author.fans)} seguidores</span>}
                    {m.platform && <span className="text-muted-foreground capitalize">· {m.platform}</span>}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1"><Eye size={12} />{fmt(m.views)}</span>
                    <span className="inline-flex items-center gap-1"><Heart size={12} />{fmt(m.likes)}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle size={12} />{fmt(m.comments)}</span>
                    <span className="inline-flex items-center gap-1"><Share2 size={12} />{fmt(m.shares)}</span>
                    {dur && <span className="inline-flex items-center gap-1"><Clock size={12} />{dur}</span>}
                    {m.locationCreated && <span className="inline-flex items-center gap-1"><MapPin size={12} />{m.locationCreated}</span>}
                  </div>
                  {m.music?.name && (
                    <p className="text-xs text-muted-foreground inline-flex items-center gap-1 truncate">
                      <Music2 size={12} />{m.music.name}{m.music.author ? ` — ${m.music.author}` : ""}
                    </p>
                  )}
                  {hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {hashtags.map((h: string) => (
                        <span key={h} className="text-[10px] px-1.5 py-0.5 rounded bg-background text-muted-foreground inline-flex items-center gap-0.5">
                          <Hash size={9} />{h}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {video.creator && !video.metadata?.author?.name && (
            <p className="text-xs text-muted-foreground">Criador original: @{video.creator}</p>
          )}

          <div>
            <Label>Título</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl bg-muted/30 border-none mt-1"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label>Legenda</Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRegenerate}
                disabled={regen.isPending}
                className="rounded-lg gap-2 text-primary"
              >
                {regen.isPending ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                Regerar com IA
              </Button>
            </div>
            <Textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={6}
              className="rounded-xl bg-muted/30 border-none mt-1"
            />
          </div>

          <div>
            <Label>Portal</Label>
            <Select value={portalId} onValueChange={setPortalId}>
              <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1">
                <SelectValue placeholder="Selecione o portal" />
              </SelectTrigger>
              <SelectContent>
                {(portals || []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Canais destino</Label>
            <div className="flex gap-4 mt-2">
              {TARGETS.map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={targets.includes(t)}
                    onCheckedChange={() => toggleTarget(t)}
                  />
                  {t}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-border/50">
            <div>
              <Label className="flex items-center gap-1">
                <Calendar size={14} /> Agendar para (opcional)
              </Label>
              <Input
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
                className="rounded-xl bg-muted/30 border-none mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={handleSave}
                disabled={update.isPending}
                variant="outline"
                className="rounded-xl h-12 gap-2"
              >
                {update.isPending ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                Salvar
              </Button>
              <Button
                onClick={handlePostNow}
                disabled={postNow.isPending || update.isPending}
                className="rounded-xl h-12 gap-2"
              >
                {postNow.isPending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                Postar agora
              </Button>
            </div>

            <Button
              onClick={handleScheduleAt}
              disabled={!scheduleAt || schedule.isPending || update.isPending || video.status === "downloading"}
              className="w-full rounded-xl h-12 gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              {schedule.isPending ? <Loader2 size={18} className="animate-spin" /> : <Calendar size={18} />}
              Agendar horário
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}