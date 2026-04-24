import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { usePortalsV2 } from "@/hooks/usePortals";
import { Loader2, Send, Calendar as CalIcon, Globe } from "lucide-react";

export interface PublishPayload {
  portal_id: string;
  category: string;
  post_status: "publish" | "draft";
  schedule: "now" | "later";
  scheduled_at?: string; // ISO
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: (p: PublishPayload) => void;
  loading?: boolean;
  defaultCategory?: string;
}

export default function PublishPortalDialog({ open, onOpenChange, onConfirm, loading, defaultCategory }: Props) {
  const { data: portals } = usePortalsV2();
  const wpPortals = (portals || []).filter((p: any) => p.wp_url && p.wp_user && p.wp_app_password);

  const [portalId, setPortalId] = useState<string>("");
  const [category, setCategory] = useState<string>(defaultCategory || "");
  const [postStatus, setPostStatus] = useState<"publish" | "draft">("publish");
  const [schedule, setSchedule] = useState<"now" | "later">("now");
  const [scheduledAt, setScheduledAt] = useState<string>("");

  useEffect(() => {
    if (open) {
      setCategory(defaultCategory || "");
      setSchedule("now");
      setPostStatus("publish");
      // default 1h adiante
      const d = new Date(Date.now() + 60 * 60 * 1000);
      const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setScheduledAt(local);
      if (wpPortals.length === 1) setPortalId(wpPortals[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultCategory]);

  const submit = () => {
    if (!portalId) return;
    onConfirm({
      portal_id: portalId,
      category: category.trim(),
      post_status: postStatus,
      schedule,
      scheduled_at: schedule === "later" ? new Date(scheduledAt).toISOString() : undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Send size={16} /> Publicar notícia</DialogTitle>
          <DialogDescription>Escolha portal, categoria e quando publicar.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><Globe size={12} /> Portal</Label>
            <Select value={portalId} onValueChange={setPortalId}>
              <SelectTrigger><SelectValue placeholder="Selecione um portal..." /></SelectTrigger>
              <SelectContent>
                {wpPortals.length === 0 ? (
                  <div className="px-2 py-3 text-xs text-muted-foreground">
                    Nenhum portal com WordPress configurado.
                  </div>
                ) : (
                  wpPortals.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Categoria</Label>
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ex: Esportes, Política…"
            />
            <p className="text-[11px] text-muted-foreground">Será criada no WordPress se não existir.</p>
          </div>

          <div className="space-y-1.5">
            <Label>Status do post</Label>
            <RadioGroup value={postStatus} onValueChange={(v) => setPostStatus(v as any)} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="publish" id="ps-pub" />
                <Label htmlFor="ps-pub" className="font-normal cursor-pointer">Publicado</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="draft" id="ps-draft" />
                <Label htmlFor="ps-draft" className="font-normal cursor-pointer">Rascunho</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><CalIcon size={12} /> Quando</Label>
            <RadioGroup value={schedule} onValueChange={(v) => setSchedule(v as any)} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="now" id="sc-now" />
                <Label htmlFor="sc-now" className="font-normal cursor-pointer">Publicar agora</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="later" id="sc-later" />
                <Label htmlFor="sc-later" className="font-normal cursor-pointer">Agendar</Label>
              </div>
            </RadioGroup>
            {schedule === "later" && (
              <Input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
              />
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancelar</Button>
          <Button onClick={submit} disabled={!portalId || loading} className="gap-2">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {schedule === "now" ? "Publicar agora" : "Agendar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
