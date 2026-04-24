import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Loader2, Settings2, Download, Sparkles, Send } from "lucide-react";
import type { Feed } from "@/types/maa";
import { useUpsertFeed } from "@/hooks/useFeeds";
import { usePortals } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  feed?: Feed | null;
}

const GEMINI_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-pro"];
const OPENAI_MODELS = ["gpt-5-mini", "gpt-5", "gpt-5-nano"];
const STYLES = [
  { v: "conteudo_viral_padrao", l: "Viral Padrão" },
  { v: "jornalistico_formal", l: "Jornalístico Formal" },
  { v: "simples_direto", l: "Simples e Direto" },
];

const defaultForm: Partial<Feed> & { portal_ids?: string[]; source_type?: string } = {
  name: "",
  url: "",
  source_type: "rss",
  topic: "",
  source_brand: "",
  category: "Geral",
  items_per_run: 3,
  active: true,
  interval_minutes: 60,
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
  portal_ids: [],
  auto_publish: false,
};

export default function FeedFormModalV2({ open, onOpenChange, feed }: Props) {
  const upsert = useUpsertFeed();
  const { data: portals } = usePortals();
  const [tab, setTab] = useState("basico");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { ok: boolean; msg: string }>(null);
  const [form, setForm] = useState<any>(defaultForm);

  useEffect(() => {
    setTestResult(null);
    setTab("basico");
    setForm(feed ? { ...defaultForm, ...feed, portal_ids: (feed as any).portal_ids || [] } : defaultForm);
  }, [feed, open]);

  const set = (k: string, v: any) => {
    setForm((p: any) => ({ ...p, [k]: v }));
    if (k === "url" || k === "source_type") setTestResult(null);
  };

  const togglePortal = (id: string) => {
    const cur: string[] = form.portal_ids || [];
    set("portal_ids", cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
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
      const { data, error } = await supabase.functions.invoke("fetch-rss", {
        body: { mode: form.source_type || "rss", url: form.url, max_items: 5 },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const count = data?.items?.length || 0;
      if (!count) {
        setTestResult({ ok: false, msg: "Acessível mas sem itens encontrados" });
      } else {
        const sample = data.items[0]?.title?.slice(0, 60) || "(sem título)";
        setTestResult({ ok: true, msg: `Válido — ${count} itens. Último: "${sample}..."` });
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
      setTab("basico");
      return;
    }
    const isNew = !feed?.id;
    const urlChanged = feed?.url !== form.url;
    if ((isNew || urlChanged) && !testResult?.ok) {
      toast.error("Teste a URL antes de salvar");
      setTab("basico");
      return;
    }
    await upsert.mutateAsync(form);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{feed ? "Editar Feed" : "Novo Feed"}</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="basico" className="gap-2"><Settings2 size={14} /> Básico</TabsTrigger>
            <TabsTrigger value="coleta" className="gap-2"><Download size={14} /> Coleta</TabsTrigger>
            <TabsTrigger value="ia" className="gap-2"><Sparkles size={14} /> Reescrita IA</TabsTrigger>
            <TabsTrigger value="publicacao" className="gap-2"><Send size={14} /> Publicação</TabsTrigger>
          </TabsList>

          {/* TAB 1 — BÁSICO */}
          <TabsContent value="basico" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Nome do Feed *</Label>
                <Input value={form.name || ""} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: BBC Brasil — Tecnologia" />
              </div>
              <div>
                <Label>Marca / Veículo</Label>
                <Input value={form.source_brand || ""} onChange={(e) => set("source_brand", e.target.value)} placeholder="Ex.: BBC, G1, Veja" />
              </div>
            </div>

            <div>
              <Label>Tipo de Fonte</Label>
              <RadioGroup value={form.source_type || "rss"} onValueChange={(v) => set("source_type", v)} className="flex gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-sm"><RadioGroupItem value="rss" /> RSS / Atom</label>
                <label className="flex items-center gap-2 cursor-pointer text-sm"><RadioGroupItem value="scrape" /> Scrape (HTML)</label>
                <label className="flex items-center gap-2 cursor-pointer text-sm"><RadioGroupItem value="trends" /> Trends</label>
              </RadioGroup>
            </div>

            <div>
              <Label>URL *</Label>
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tópico/Assunto</Label>
                <Input value={form.topic || ""} onChange={(e) => set("topic", e.target.value)} placeholder="Tecnologia" />
              </div>
              <div>
                <Label>Categoria</Label>
                <Input value={form.category || ""} onChange={(e) => set("category", e.target.value)} placeholder="Geral, Política..." />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div>
                <Label>Feed Ativo</Label>
                <p className="text-xs text-muted-foreground">Coleta automática habilitada</p>
              </div>
              <Switch checked={!!form.active} onCheckedChange={(v) => set("active", v)} />
            </div>
          </TabsContent>

          {/* TAB 2 — COLETA */}
          <TabsContent value="coleta" className="space-y-4 pt-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Intervalo</Label>
                <Select value={String(form.interval_minutes)} onValueChange={(v) => set("interval_minutes", Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[15, 30, 60, 120, 240, 360, 720, 1440].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n >= 60 ? `${n / 60}h` : `${n} min`}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Itens por execução</Label>
                <Input type="number" min={1} max={20} value={form.items_per_run ?? 3} onChange={(e) => set("items_per_run", Number(e.target.value))} />
              </div>
              <div>
                <Label>Idade máx. da notícia</Label>
                <Select value={String(form.max_age_hours)} onValueChange={(v) => set("max_age_hours", Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[6, 12, 24, 48, 72, 168].map((n) => <SelectItem key={n} value={String(n)}>{n}h</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Janela ativa — De</Label>
                <Input type="time" value={form.active_from || "06:00"} onChange={(e) => set("active_from", e.target.value)} />
              </div>
              <div>
                <Label>Janela ativa — Até</Label>
                <Input type="time" value={form.active_to || "23:59"} onChange={(e) => set("active_to", e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Idioma</Label>
                <Select value={form.lang} onValueChange={(v) => set("lang", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pt-BR">Português (BR)</SelectItem>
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
          </TabsContent>

          {/* TAB 3 — REESCRITA IA */}
          <TabsContent value="ia" className="space-y-4 pt-4">
            <div>
              <Label>Modo de publicação</Label>
              <RadioGroup value={form.pub_mode} onValueChange={(v) => set("pub_mode", v)} className="flex gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-sm"><RadioGroupItem value="ai" /> 🤖 Reescrever com IA</label>
                <label className="flex items-center gap-2 cursor-pointer text-sm"><RadioGroupItem value="source" /> 📋 Publicar Original</label>
              </RadioGroup>
            </div>

            {form.pub_mode === "ai" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Provider IA</Label>
                    <Select
                      value={form.ai_provider}
                      onValueChange={(v) => {
                        set("ai_provider", v);
                        set("ai_model", v === "gemini" ? GEMINI_MODELS[0] : OPENAI_MODELS[0]);
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gemini">Google Gemini</SelectItem>
                        <SelectItem value="openai">OpenAI GPT</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Modelo</Label>
                    <Select value={form.ai_model} onValueChange={(v) => set("ai_model", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(form.ai_provider === "gemini" ? GEMINI_MODELS : OPENAI_MODELS).map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Estilo de redação</Label>
                  <Select value={form.style} onValueChange={(v) => set("style", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STYLES.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <Label>Prompt customizado</Label>
                    <p className="text-xs text-muted-foreground">Sobrescrever o prompt padrão para este feed</p>
                  </div>
                  <Switch checked={!!form.use_custom_prompt} onCheckedChange={(v) => set("use_custom_prompt", v)} />
                </div>
                {form.use_custom_prompt && (
                  <Textarea
                    rows={6}
                    value={form.custom_prompt || ""}
                    onChange={(e) => set("custom_prompt", e.target.value)}
                    placeholder="Use {{pauta}}, {{fonte_conteudo1}}, {{idioma}}, {{pais}}, {{estilo}}..."
                  />
                )}
              </>
            )}
          </TabsContent>

          {/* TAB 4 — PUBLICAÇÃO */}
          <TabsContent value="publicacao" className="space-y-4 pt-4">
            <div>
              <Label className="mb-2 block">Portais de destino</Label>
              {!portals?.length ? (
                <p className="text-xs text-muted-foreground">Nenhum portal cadastrado. Crie portais em <Badge variant="outline">Portais</Badge>.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded-lg p-3">
                  {portals.map((p: any) => {
                    const checked = (form.portal_ids || []).includes(p.id);
                    return (
                      <label key={p.id} className="flex items-center gap-2 cursor-pointer text-sm hover:bg-muted/40 rounded p-1.5">
                        <Checkbox checked={checked} onCheckedChange={() => togglePortal(p.id)} />
                        <span className="truncate">{p.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground mt-1">
                {(form.portal_ids || []).length} portal(is) selecionado(s) — cada um recebe uma reescrita única
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Status do post</Label>
                <Select value={form.post_status} onValueChange={(v) => set("post_status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="published">Publicado</SelectItem>
                    <SelectItem value="draft">Rascunho</SelectItem>
                    <SelectItem value="pending">Pendente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Imagem de capa</Label>
                <Select value={form.img_mode} onValueChange={(v) => set("img_mode", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="source">Da fonte</SelectItem>
                    <SelectItem value="ai">Gerar com IA</SelectItem>
                    <SelectItem value="none">Sem imagem</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-primary/30 bg-primary/5">
              <div>
                <Label>Publicação Automática no WordPress</Label>
                <p className="text-xs text-muted-foreground">
                  Envia a notícia automaticamente para os portais selecionados após a coleta + reescrita.
                  Se desligado, fica salva como rascunho para revisão manual.
                </p>
              </div>
              <Switch checked={!!form.auto_publish} onCheckedChange={(v) => set("auto_publish", v)} />
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="pt-4 border-t mt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={submit} disabled={upsert.isPending}>
            {upsert.isPending ? <Loader2 className="animate-spin" size={14} /> : null}
            {upsert.isPending ? "Salvando..." : "Salvar Feed"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
