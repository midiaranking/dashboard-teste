import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import type { Feed } from "@/types/maa";
import { useUpsertFeed } from "@/hooks/useFeeds";
import { fetchRss } from "@/lib/rss";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  feed?: Feed | null;
}

const GEMINI_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.5-flash-preview"];
const OPENAI_MODELS = ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"];
const STYLES = [
  { v: "conteudo_viral_padrao", l: "Viral Padrão" },
  { v: "jornalistico_formal", l: "Jornalístico Formal" },
  { v: "simples_direto", l: "Simples e Direto" },
];

export default function FeedFormModal({ open, onOpenChange, feed }: Props) {
  const upsert = useUpsertFeed();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { ok: boolean; msg: string }>(null);
  const [form, setForm] = useState<Partial<Feed>>({
    name: "",
    url: "",
    topic: "",
    source_brand: "",
    category: "Geral",
    items_per_run: 3,
    active: true,
    interval_minutes: 30,
    active_from: "06:00",
    active_to: "23:59",
    max_age_hours: 24,
    pub_mode: "ai",
    ai_provider: "gemini",
    ai_model: "gemini-2.5-flash-lite",
    style: "conteudo_viral_padrao",
    lang: "pt-BR",
    country: "Brasil",
    post_status: "published",
    img_mode: "source",
  });

  useEffect(() => {
    setTestResult(null);
    if (feed) setForm(feed);
    else
      setForm({
        name: "",
        url: "",
        topic: "",
        source_brand: "",
        category: "Geral",
        items_per_run: 3,
        active: true,
        interval_minutes: 30,
        active_from: "06:00",
        active_to: "23:59",
        max_age_hours: 24,
        pub_mode: "ai",
        ai_provider: "gemini",
        ai_model: "gemini-2.5-flash-lite",
        style: "conteudo_viral_padrao",
        lang: "pt-BR",
        country: "Brasil",
        post_status: "published",
        img_mode: "source",
      });
  }, [feed, open]);

  const set = (k: keyof Feed, v: any) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (k === "url") setTestResult(null);
  };

  const testUrl = async () => {
    if (!form.url) {
      setTestResult({ ok: false, msg: "Informe uma URL primeiro" });
      return;
    }
    try {
      new URL(form.url);
    } catch {
      setTestResult({ ok: false, msg: "URL inválida" });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const items = await fetchRss(form.url, 5);
      if (!items.length) {
        setTestResult({ ok: false, msg: "Feed acessível mas sem itens" });
      } else {
        setTestResult({ ok: true, msg: `Válido — ${items.length} itens. Último: "${items[0].title.slice(0, 60)}..."` });
      }
    } catch (e: any) {
      setTestResult({ ok: false, msg: e.message || "Falha ao buscar feed" });
    } finally {
      setTesting(false);
    }
  };

  const submit = async () => {
    if (!form.name || !form.url) {
      toast.error("Nome e URL são obrigatórios");
      return;
    }
    // Só exige teste para URL nova (sem id) ou se URL foi alterada
    const isNew = !feed?.id;
    const urlChanged = feed?.url !== form.url;
    if ((isNew || urlChanged) && !testResult?.ok) {
      toast.error("Teste a URL do RSS antes de salvar");
      return;
    }
    await upsert.mutateAsync(form as any);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{feed ? "Editar Feed" : "Adicionar Feed"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nome do Feed</Label>
              <Input value={form.name || ""} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: BBC Brasil" />
            </div>
            <div>
              <Label>Marca / Veículo</Label>
              <Input value={form.source_brand || ""} onChange={(e) => set("source_brand" as any, e.target.value)} placeholder="Ex.: BBC, G1, Veja" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Categoria</Label>
              <Input value={form.category || ""} onChange={(e) => set("category" as any, e.target.value)} placeholder="Política, Esporte..." />
            </div>
            <div>
              <Label>Tópico/Assunto</Label>
              <Input value={form.topic || ""} onChange={(e) => set("topic", e.target.value)} placeholder="Tecnologia" />
            </div>
            <div>
              <Label>Itens por execução</Label>
              <Input type="number" min={1} max={20} value={form.items_per_run ?? 3} onChange={(e) => set("items_per_run" as any, Number(e.target.value))} />
            </div>
          </div>

          <div>
            <Label>URL do RSS/Atom</Label>
            <div className="flex gap-2">
              <Input value={form.url || ""} onChange={(e) => set("url", e.target.value)} placeholder="https://..." />
              <Button type="button" variant="outline" onClick={testUrl} disabled={testing}>
                {testing ? <Loader2 className="animate-spin" size={14} /> : "Testar"}
              </Button>
            </div>
            {testResult && (
              <div className={`mt-2 text-xs flex items-start gap-1.5 ${testResult.ok ? "text-green-600" : "text-destructive"}`}>
                {testResult.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
                <span>{testResult.msg}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div>
              <Label>Ativo</Label>
              <p className="text-xs text-muted-foreground">Ativar coleta automática</p>
            </div>
            <Switch checked={!!form.active} onCheckedChange={(v) => set("active", v)} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Intervalo (min)</Label>
              <Select value={String(form.interval_minutes)} onValueChange={(v) => set("interval_minutes", Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[5, 10, 15, 30, 60, 120, 240].map((n) => <SelectItem key={n} value={String(n)}>{n} min</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ativo De</Label>
              <Input type="time" value={form.active_from || "06:00"} onChange={(e) => set("active_from", e.target.value)} />
            </div>
            <div>
              <Label>Ativo Até</Label>
              <Input type="time" value={form.active_to || "23:59"} onChange={(e) => set("active_to", e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Idade Máxima da Notícia</Label>
            <Select value={String(form.max_age_hours)} onValueChange={(v) => set("max_age_hours", Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {[6, 12, 24, 48, 72].map((n) => <SelectItem key={n} value={String(n)}>{n}h</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <Separator />
          <div className="text-sm font-semibold">Publicação</div>

          <RadioGroup value={form.pub_mode} onValueChange={(v) => set("pub_mode", v)}>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="ai" /> 🤖 Reescrever com IA</label>
              <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="source" /> 📋 Publicar Original</label>
            </div>
          </RadioGroup>

          {form.pub_mode === "ai" && (
            <>
              <div>
                <Label>Provider IA</Label>
                <RadioGroup value={form.ai_provider} onValueChange={(v) => set("ai_provider", v)}>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="gemini" /> Gemini</label>
                    <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="openai" /> OpenAI</label>
                  </div>
                </RadioGroup>
              </div>
              <div>
                <Label>Modelo IA</Label>
                <Select value={form.ai_model} onValueChange={(v) => set("ai_model", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(form.ai_provider === "gemini" ? GEMINI_MODELS : OPENAI_MODELS).map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Estilo</Label>
              <Select value={form.style} onValueChange={(v) => set("style", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STYLES.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Idioma</Label>
              <Select value={form.lang} onValueChange={(v) => set("lang", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pt-BR">Português BR</SelectItem>
                  <SelectItem value="en">Inglês</SelectItem>
                  <SelectItem value="es">Espanhol</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>País</Label>
              <Input value={form.country || ""} onChange={(e) => set("country", e.target.value)} />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Status de Publicação</Label>
              <Select value={form.post_status} onValueChange={(v) => set("post_status", v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="published">Publicado</SelectItem>
                  <SelectItem value="draft">Rascunho</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Imagem de Capa</Label>
              <RadioGroup value={form.img_mode} onValueChange={(v) => set("img_mode", v)}>
                <div className="flex gap-4 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="source" /> Da fonte</label>
                  <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="none" /> Sem imagem</label>
                </div>
              </RadioGroup>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={submit} disabled={upsert.isPending}>{upsert.isPending ? "Salvando..." : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
