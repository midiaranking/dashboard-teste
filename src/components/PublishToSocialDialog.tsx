import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllSocialAccounts } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Send, Calendar as CalIcon, Facebook, Instagram, Linkedin, Twitter, Music2 } from "lucide-react";

const ICONS: Record<string, any> = { facebook: Facebook, instagram: Instagram, linkedin: Linkedin, x: Twitter, tiktok: Music2 };

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialCaption?: string;
  initialMedia?: string;
  initialLink?: string;
  newsId?: string;
  portalId?: string;
}

export default function PublishToSocialDialog({
  open, onOpenChange, initialCaption = "", initialMedia = "", initialLink = "", newsId, portalId,
}: Props) {
  const { data: accounts, isLoading } = useAllSocialAccounts();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [caption, setCaption] = useState(initialCaption);
  const [mediaUrl, setMediaUrl] = useState(initialMedia);
  const [link, setLink] = useState(initialLink);
  const [scheduleAt, setScheduleAt] = useState("");
  const [igType, setIgType] = useState("media");
  const [fbType, setFbType] = useState("default");
  const [submitting, setSubmitting] = useState(false);

  const filteredAccounts = useMemo(
    () => (accounts || []).filter((a: any) =>
      (!portalId || a.portal_id === portalId) && a.status === 1 && a.can_post,
    ),
    [accounts, portalId],
  );

  const toggle = (id: string) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelected(s);
  };

  const handleSubmit = async () => {
    if (selected.size === 0) return toast.error("Selecione pelo menos uma conta");
    if (!caption && !mediaUrl && !link) return toast.error("Preencha texto, mídia ou link");
    setSubmitting(true);
    try {
      const scheduledAt = scheduleAt ? new Date(scheduleAt).toISOString() : new Date().toISOString();
      const isImmediate = !scheduleAt || new Date(scheduleAt).getTime() <= Date.now();
      const rows: any[] = [];
      for (const accId of selected) {
        const acc = filteredAccounts.find((a: any) => a.id === accId);
        if (!acc) continue;
        rows.push({
          portal_id: acc.portal_id,
          account_id: acc.id,
          news_id: newsId || null,
          module: acc.module,
          social_network: acc.social_network,
          type: mediaUrl ? "media" : link ? "link" : "text",
          data: {
            caption,
            link: link || null,
            medias: mediaUrl ? [mediaUrl] : [],
            options: { ig_type: igType, fb_type: fbType },
          },
          status: isImmediate ? 1 : 0,
          scheduled_at: scheduledAt,
        });
      }
      const { data: inserted, error } = await supabase.from("social_posts").insert(rows).select("id");
      if (error) throw error;

      if (isImmediate && inserted) {
        // Fire publication immediately for each
        await Promise.all(
          inserted.map((r) =>
            supabase.functions.invoke("social-publish", { body: { post_id: r.id } }),
          ),
        );
        toast.success(`Publicando em ${inserted.length} conta(s)`);
      } else {
        toast.success(`Agendado em ${rows.length} conta(s) para ${new Date(scheduledAt).toLocaleString("pt-BR")}`);
      }
      onOpenChange(false);
      setSelected(new Set());
    } catch (e: any) {
      toast.error("Erro", { description: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const hasIg = Array.from(selected).some((id) => filteredAccounts.find((a: any) => a.id === id)?.social_network === "instagram");
  const hasFb = Array.from(selected).some((id) => filteredAccounts.find((a: any) => a.id === id)?.social_network === "facebook");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Publicar nas redes sociais</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Selecione as contas</Label>
            {isLoading ? (
              <Skeleton className="h-20 mt-2 rounded-xl" />
            ) : filteredAccounts.length === 0 ? (
              <div className="bg-muted/30 rounded-xl p-4 text-sm text-muted-foreground mt-2">
                Nenhuma conta ativa disponível. Conecte uma conta na página Portais.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 max-h-48 overflow-y-auto">
                {filteredAccounts.map((acc: any) => {
                  const Icon = ICONS[acc.social_network] || Facebook;
                  const isSel = selected.has(acc.id);
                  return (
                    <button
                      type="button"
                      key={acc.id}
                      onClick={() => toggle(acc.id)}
                      className={`flex items-center gap-2 p-2 rounded-xl border-2 transition ${isSel ? "border-primary bg-primary/10" : "border-transparent bg-muted/30"}`}
                    >
                      <Checkbox checked={isSel} className="pointer-events-none" />
                      {acc.avatar ? (
                        <img src={acc.avatar} className="w-7 h-7 rounded-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-accent flex items-center justify-center"><Icon size={14} /></div>
                      )}
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-xs font-bold truncate">{acc.name}</p>
                        <p className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                          <Icon size={10} /> {acc.portals?.name || ""}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <Label>Legenda (suporta spintax: {"{Olá|Oi}"})</Label>
            <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 min-h-[100px]" placeholder="Texto da publicação..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>URL da mídia (imagem ou vídeo)</Label>
              <Input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" placeholder="https://..." />
            </div>
            <div>
              <Label>Link do artigo</Label>
              <Input value={link} onChange={(e) => setLink(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" placeholder="https://..." />
            </div>
          </div>

          {hasFb && (
            <div>
              <Label>Tipo Facebook</Label>
              <Select value={fbType} onValueChange={setFbType}>
                <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="default">Padrão</SelectItem><SelectItem value="reels">Reels</SelectItem></SelectContent>
              </Select>
            </div>
          )}
          {hasIg && (
            <div>
              <Label>Tipo Instagram</Label>
              <Select value={igType} onValueChange={setIgType}>
                <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="media">Post (imagem/vídeo)</SelectItem>
                  <SelectItem value="reels">Reels</SelectItem>
                  <SelectItem value="stories">Stories</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <Label>Agendamento (deixe vazio para publicar agora)</Label>
            <Input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" />
          </div>

          <Button onClick={handleSubmit} disabled={submitting} className="w-full rounded-xl bg-secondary text-secondary-foreground h-12 gap-2">
            {scheduleAt ? <><CalIcon size={16} /> Agendar</> : <><Send size={16} /> Publicar agora</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
