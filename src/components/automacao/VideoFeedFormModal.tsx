import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Loader2 } from "lucide-react";
import { useSaveVideoFeed, VideoFeed } from "@/hooks/useVideoFeeds";
import { usePortalsV2 as usePortals } from "@/hooks/usePortals";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  feed?: VideoFeed | null;
};

const TARGETS = ["Instagram", "TikTok"];

const empty: Partial<VideoFeed> = {
  name: "",
  platform: "tiktok",
  source_type: "profile",
  source_value: "",
  active: true,
  active_from: "06:00",
  active_to: "23:59",
  interval_minutes: 60,
  max_age_hours: 24,
  items_per_run: 3,
  portal_ids: [],
  targets: ["Instagram", "TikTok"],
  auto_publish: false,
  filter_min_views: null,
  filter_min_likes: null,
  filter_top_n: null,
  caption_prompt: "",
  caption_credits: "",
  caption_cta: "",
  caption_hashtags: "",
};

export default function VideoFeedFormModal({ open, onOpenChange, feed }: Props) {
  const [form, setForm] = useState<Partial<VideoFeed>>(empty);
  const save = useSaveVideoFeed();
  const { data: portals } = usePortals();

  useEffect(() => {
    if (open) {
      setForm(feed ? { ...feed, active_from: feed.active_from?.slice(0, 5), active_to: feed.active_to?.slice(0, 5) } : empty);
    }
  }, [open, feed]);

  const set = <K extends keyof VideoFeed>(k: K, v: any) => setForm((p) => ({ ...p, [k]: v }));

  const togglePortal = (id: string) => {
    const cur = form.portal_ids || [];
    set("portal_ids", cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const allPortalIds = (portals || []).map((p) => p.id);
  const allSelected = allPortalIds.length > 0 && (form.portal_ids?.length || 0) === allPortalIds.length;
  const portalsLabel = !form.portal_ids?.length
    ? "Selecione"
    : allSelected
      ? "Todos os portais"
      : form.portal_ids.length === 1
        ? portals?.find((p) => p.id === form.portal_ids![0])?.name || "1 portal"
        : `${form.portal_ids.length} portais`;

  const toggleTarget = (t: string) => {
    const cur = form.targets || [];
    set("targets", cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]);
  };

  const trendingDisabled = form.platform === "instagram";
  const categoryDisabled = form.platform === "instagram";

  const handleSave = async () => {
    if (!form.name?.trim()) return;
    if (form.platform === "instagram" && (form.source_type === "trending" || form.source_type === "category")) {
      set("source_type", "profile");
    }
    await save.mutateAsync({
      ...form,
      filter_min_views: form.filter_min_views || null,
      filter_min_likes: form.filter_min_likes || null,
      filter_top_n: form.filter_top_n || null,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{feed ? "Editar fonte" : "Nova fonte de vídeo"}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label>Nome</Label>
            <Input value={form.name || ""} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: TikTok @gauchaesporte" />
          </div>

          <div>
            <Label>Plataforma</Label>
            <Select value={form.platform} onValueChange={(v) => set("platform", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tiktok">TikTok</SelectItem>
                <SelectItem value="instagram">Instagram</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Tipo de fonte</Label>
            <Select value={form.source_type} onValueChange={(v) => set("source_type", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="profile">Perfil</SelectItem>
                <SelectItem value="hashtag">Hashtag</SelectItem>
                <SelectItem value="category" disabled={categoryDisabled}>
                  Categoria {categoryDisabled && "(só TikTok)"}
                </SelectItem>
                <SelectItem value="trending" disabled={trendingDisabled}>
                  Trending {trendingDisabled && "(só TikTok)"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Label>
              Valor {
                form.source_type === "trending" ? "(país, ex.: BR)" :
                form.source_type === "hashtag" ? "(ex.: #futebol)" :
                form.source_type === "category" ? "(termo de busca, ex.: futebol, receitas)" :
                "(URL ou @usuario)"
              }
            </Label>
            <Input
              value={form.source_value || ""}
              onChange={(e) => set("source_value", e.target.value)}
              placeholder={
                form.source_type === "trending"
                  ? "BR"
                  : form.source_type === "hashtag"
                    ? "#futebol"
                    : form.source_type === "category"
                      ? "futebol"
                      : "@usuario ou https://..."
              }
            />
          </div>

          <div>
            <Label>Janela ativa - de</Label>
            <Input type="time" value={form.active_from || "06:00"} onChange={(e) => set("active_from", e.target.value)} />
          </div>
          <div>
            <Label>Janela ativa - até</Label>
            <Input type="time" value={form.active_to || "23:59"} onChange={(e) => set("active_to", e.target.value)} />
          </div>

          <div>
            <Label>Intervalo (min)</Label>
            <Input type="number" min={5} value={form.interval_minutes || 60} onChange={(e) => set("interval_minutes", Number(e.target.value))} />
          </div>
          <div>
            <Label>Idade máxima (horas)</Label>
            <Input type="number" min={1} value={form.max_age_hours || 24} onChange={(e) => set("max_age_hours", Number(e.target.value))} />
          </div>
          <div>
            <Label>Itens por execução</Label>
            <Input type="number" min={1} max={20} value={form.items_per_run || 3} onChange={(e) => set("items_per_run", Number(e.target.value))} />
          </div>

          <div>
            <Label>Portais</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start font-normal">{portalsLabel}</Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-2">
                <label className="flex items-center gap-2 px-2 py-1.5 text-sm font-medium rounded-md hover:bg-accent cursor-pointer">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={() => set("portal_ids", allSelected ? [] : allPortalIds)}
                  />
                  Todos os portais
                </label>
                <div className="h-px bg-border my-1" />
                <div className="max-h-60 overflow-y-auto">
                  {(portals || []).map((p) => (
                    <label key={p.id} className="flex items-center gap-2 px-2 py-1.5 text-sm rounded-md hover:bg-accent cursor-pointer">
                      <Checkbox checked={form.portal_ids?.includes(p.id)} onCheckedChange={() => togglePortal(p.id)} />
                      <span className="truncate">{p.name}</span>
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div>
            <Label>Destinos</Label>
            <div className="flex gap-3 mt-2">
              {TARGETS.map((t) => (
                <label key={t} className="flex items-center gap-1.5 text-sm">
                  <Checkbox checked={form.targets?.includes(t)} onCheckedChange={() => toggleTarget(t)} />
                  {t}
                </label>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 flex items-center justify-between p-3 rounded-lg bg-muted/30">
            <div>
              <Label className="text-sm">Auto-publicar</Label>
              <p className="text-xs text-muted-foreground">Vídeos coletados vão direto para a fila de download/agendamento</p>
            </div>
            <Switch checked={!!form.auto_publish} onCheckedChange={(v) => set("auto_publish", v)} />
          </div>

          {form.auto_publish && (
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-lg border">
              <div>
                <Label className="text-xs">Mín. views (opcional)</Label>
                <Input type="number" min={0} value={form.filter_min_views ?? ""} onChange={(e) => set("filter_min_views", e.target.value ? Number(e.target.value) : null)} placeholder="ex.: 100000" />
              </div>
              <div>
                <Label className="text-xs">Mín. likes (opcional)</Label>
                <Input type="number" min={0} value={form.filter_min_likes ?? ""} onChange={(e) => set("filter_min_likes", e.target.value ? Number(e.target.value) : null)} placeholder="ex.: 5000" />
              </div>
              <div>
                <Label className="text-xs">Top N por engajamento (opcional)</Label>
                <Input type="number" min={1} value={form.filter_top_n ?? ""} onChange={(e) => set("filter_top_n", e.target.value ? Number(e.target.value) : null)} placeholder="ex.: 3" />
              </div>
              <p className="md:col-span-3 text-xs text-muted-foreground">
                Vídeos que não passarem nos filtros ficam como pendentes para revisão manual.
              </p>
            </div>
          )}

          <div className="md:col-span-2">
            <Label className="text-xs">Legenda padrão (opcional)</Label>
            <Textarea value={form.caption_prompt || ""} onChange={(e) => set("caption_prompt", e.target.value)} rows={2} placeholder="Texto principal aplicado no início da legenda" />
          </div>
          <div>
            <Label className="text-xs">Créditos</Label>
            <Input value={form.caption_credits || ""} onChange={(e) => set("caption_credits", e.target.value)} placeholder="@usuario_original" />
          </div>
          <div>
            <Label className="text-xs">CTA</Label>
            <Input value={form.caption_cta || ""} onChange={(e) => set("caption_cta", e.target.value)} placeholder="Comenta aí 👇" />
          </div>
          <div className="md:col-span-2">
            <Label className="text-xs">Hashtags fixas</Label>
            <Input value={form.caption_hashtags || ""} onChange={(e) => set("caption_hashtags", e.target.value)} placeholder="#futebol #viral" />
          </div>

          <div className="md:col-span-2 flex items-center justify-between p-3 rounded-lg bg-muted/30">
            <Label>Ativo</Label>
            <Switch checked={!!form.active} onCheckedChange={(v) => set("active", v)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={save.isPending || !form.name}>
            {save.isPending && <Loader2 size={14} className="animate-spin mr-2" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
