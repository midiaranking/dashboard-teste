import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ColetorNav from "@/components/maa/ColetorNav";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSettings, useSaveSettings } from "@/hooks/useSettings";
import { useLogs } from "@/hooks/useLogs";
import { supabase } from "@/integrations/supabase/client";
import { testProvider } from "@/lib/aiProviders";
import { DEFAULT_PROMPT, DEFAULT_IMAGE_PROMPT, DEFAULT_IMAGE_PROMPT_NO_REF } from "@/types/maa";
import {
  Eye, EyeOff, Loader2, Settings2, Sparkles, Clock, FileText,
  CheckCircle2, AlertCircle, RefreshCw, PlayCircle, Save, Download,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function ConfiguracoesMaaPage() {
  const { data: settings } = useSettings();
  const save = useSaveSettings();
  const [form, setForm] = useState<any>({});
  const [showG, setShowG] = useState(false);
  const [showO, setShowO] = useState(false);
  const [showD, setShowD] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  useEffect(() => { if (settings) setForm(settings); }, [settings]);
  const set = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));

  const test = async (p: "gemini" | "openai") => {
    const key = p === "gemini" ? form.gemini_api_key : form.openai_api_key;
    if (!key) return toast.error("Informe a chave primeiro");
    setTesting(p);
    const ok = await testProvider(p, key);
    setTesting(null);
    ok ? toast.success(`${p}: conexão OK`) : toast.error(`${p}: falhou`);
  };

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <main className="flex-1 ml-32 p-10 overflow-x-hidden">
        <Header />
        <div className="mt-6">
          <h1 className="text-3xl font-black">Configurações</h1>
          <p className="text-muted-foreground">Parâmetros do coletor MAA News</p>
        </div>

        <ColetorNav />

        <div className="mt-6 max-w-5xl">

          <Tabs defaultValue="geral">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="geral"><Settings2 className="w-4 h-4 mr-2" /> Geral</TabsTrigger>
              <TabsTrigger value="ia"><Sparkles className="w-4 h-4 mr-2" /> IA Padrão</TabsTrigger>
              <TabsTrigger value="cron"><Clock className="w-4 h-4 mr-2" /> Cron</TabsTrigger>
              <TabsTrigger value="logs"><FileText className="w-4 h-4 mr-2" /> Logs</TabsTrigger>
            </TabsList>

            {/* GERAL */}
            <TabsContent value="geral" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Chaves de API</CardTitle>
                  <CardDescription>Credenciais usadas pelos provedores IA</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <KeyField label="Gemini API Key" hint="Obtenha em aistudio.google.com" value={form.gemini_api_key} onChange={(v: string) => set("gemini_api_key", v)} show={showG} onToggle={() => setShowG((v) => !v)} onTest={() => test("gemini")} testing={testing === "gemini"} />
                  <KeyField label="OpenAI API Key" hint="Obtenha em platform.openai.com" value={form.openai_api_key} onChange={(v: string) => set("openai_api_key", v)} show={showO} onToggle={() => setShowO((v) => !v)} onTest={() => test("openai")} testing={testing === "openai"} />
                  <KeyField label="Diffbot Token" hint="Opcional — extração avançada de conteúdo" value={form.diffbot_token} onChange={(v: string) => set("diffbot_token", v)} show={showD} onToggle={() => setShowD((v) => !v)} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Localização</CardTitle>
                  <CardDescription>Padrões regionais aplicados a novos feeds</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Idioma padrão</Label>
                    <Select value={form.default_lang || "pt-BR"} onValueChange={(v) => set("default_lang", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pt-BR">Português BR</SelectItem>
                        <SelectItem value="en">Inglês</SelectItem>
                        <SelectItem value="es">Espanhol</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>País padrão</Label>
                    <Input value={form.default_country || ""} onChange={(e) => set("default_country", e.target.value)} placeholder="Brasil" />
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
                  {save.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Salvar Geral
                </Button>
              </div>
            </TabsContent>

            {/* IA PADRÃO */}
            <TabsContent value="ia" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Provedor IA padrão</CardTitle>
                  <CardDescription>Usado quando o feed não especifica</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <RadioGroup value={form.default_ai_provider || "gemini"} onValueChange={(v) => set("default_ai_provider", v)}>
                    <div className="flex gap-6">
                      <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="gemini" /> Gemini</label>
                      <label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="openai" /> OpenAI</label>
                    </div>
                  </RadioGroup>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Modelo Gemini padrão</Label>
                      <Select value={form.default_gemini_model || "gemini-2.5-flash-lite"} onValueChange={(v) => set("default_gemini_model", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-pro"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Modelo OpenAI padrão</Label>
                      <Select value={form.default_openai_model || "gpt-4o-mini"} onValueChange={(v) => set("default_openai_model", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Estilo padrão</Label>
                      <Select value={form.default_style || "conteudo_viral_padrao"} onValueChange={(v) => set("default_style", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="conteudo_viral_padrao">Viral Padrão</SelectItem>
                          <SelectItem value="jornalistico_formal">Jornalístico Formal</SelectItem>
                          <SelectItem value="simples_direto">Simples e Direto</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Modo de imagem padrão</Label>
                      <Select value={form.default_img_mode || "source"} onValueChange={(v) => set("default_img_mode", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="source">Da fonte</SelectItem>
                          <SelectItem value="ai">Gerada por IA</SelectItem>
                          <SelectItem value="none">Sem imagem</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Prompt de Reescrita</CardTitle>
                  <CardDescription>Variáveis: {"{{pauta}}"}, {"{{fonte_conteudo1}}"}, {"{{idioma}}"}, {"{{pais}}"}, {"{{estilo}}"}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    rows={14}
                    className="font-mono text-xs"
                    value={form.prompt_template || ""}
                    onChange={(e) => set("prompt_template", e.target.value)}
                  />
                  <Button variant="outline" size="sm" onClick={() => set("prompt_template", DEFAULT_PROMPT)}>
                    Restaurar padrão
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Prompt de Geração de Imagem (com referência)</CardTitle>
                  <CardDescription>
                    Usado quando a notícia tem foto original. Variáveis: {"{{prompt}}"}, {"{{style}}"}, {"{{format}}"}, {"{{angle_hint}}"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    rows={12}
                    className="font-mono text-xs"
                    value={form.image_prompt_template ?? DEFAULT_IMAGE_PROMPT}
                    onChange={(e) => set("image_prompt_template", e.target.value)}
                  />
                  <Button variant="outline" size="sm" onClick={() => set("image_prompt_template", DEFAULT_IMAGE_PROMPT)}>
                    Restaurar padrão
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Prompt de Geração de Imagem (sem referência)</CardTitle>
                  <CardDescription>
                    Usado quando não há foto original. Variáveis: {"{{prompt}}"}, {"{{style}}"}, {"{{format}}"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    rows={6}
                    className="font-mono text-xs"
                    value={form.image_prompt_template_no_ref ?? DEFAULT_IMAGE_PROMPT_NO_REF}
                    onChange={(e) => set("image_prompt_template_no_ref", e.target.value)}
                  />
                  <Button variant="outline" size="sm" onClick={() => set("image_prompt_template_no_ref", DEFAULT_IMAGE_PROMPT_NO_REF)}>
                    Restaurar padrão
                  </Button>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
                  {save.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Salvar IA
                </Button>
              </div>
            </TabsContent>

            {/* CRON */}
            <TabsContent value="cron" className="space-y-4 mt-4">
              <CronSection form={form} set={set} onSave={() => save.mutate(form)} saving={save.isPending} />
            </TabsContent>

            {/* LOGS */}
            <TabsContent value="logs" className="mt-4">
              <LogsSection />
            </TabsContent>
          </Tabs>
        </div>

        <Footer />
      </main>
    </div>
  );
}

function KeyField({ label, hint, value, onChange, show, onToggle, onTest, testing }: any) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input type={show ? "text" : "password"} value={value || ""} onChange={(e) => onChange(e.target.value)} />
          <button type="button" onClick={onToggle} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {onTest && (
          <Button variant="outline" onClick={onTest} disabled={testing}>
            {testing ? <Loader2 className="animate-spin" size={14} /> : "Testar"}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-1">{hint}</p>
    </div>
  );
}

function CronSection({ form, set, onSave, saving }: any) {
  const [running, setRunning] = useState(false);

  const runNow = async () => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("cron-collector", { body: { manual: true } });
      if (error) throw error;
      toast.success(`Cron executado: ${data?.feeds_processed || 0} feeds processados`);
    } catch (e: any) {
      toast.error(e.message || "Falha ao executar cron");
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            Agendamento global
            <Badge variant="outline" className="text-green-600 border-green-500/30 font-normal">
              <CheckCircle2 className="w-3 h-3 mr-1" /> pg_cron ativo · a cada 5min
            </Badge>
          </CardTitle>
          <CardDescription>
            Job <code className="text-xs bg-muted px-1 rounded">maa-cron-collector-5min</code> dispara
            <code className="text-xs bg-muted px-1 rounded ml-1">cron-collector</code> respeitando a flag abaixo
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="font-medium text-sm">Cron habilitado</p>
              <p className="text-xs text-muted-foreground">Quando desativado, pg_cron pula a chamada (verifica settings.cron_enabled)</p>
            </div>
            <Switch
              checked={form.cron_enabled !== "false"}
              onCheckedChange={(v) => set("cron_enabled", v ? "true" : "false")}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Intervalo mínimo (minutos)</Label>
              <Input
                type="number"
                min="1"
                value={form.cron_min_interval || "5"}
                onChange={(e) => set("cron_min_interval", e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">Tempo mínimo entre execuções</p>
            </div>
            <div>
              <Label>Limite de feeds por execução</Label>
              <Input
                type="number"
                min="1"
                value={form.cron_batch_size || "10"}
                onChange={(e) => set("cron_batch_size", e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">Máx. feeds processados por ciclo</p>
            </div>
          </div>

          <div>
            <Label>Máximo de itens no histórico</Label>
            <Input
              type="number"
              value={form.history_max || "1000"}
              onChange={(e) => set("history_max", e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">Logs e artigos mais antigos serão limpos</p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={onSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Salvar Cron
            </Button>
            <Button variant="outline" onClick={runNow} disabled={running}>
              {running ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <PlayCircle className="w-4 h-4 mr-2" />}
              Executar agora
            </Button>
          </div>
        </CardContent>
      </Card>

      <CronHistoryCard />
    </>
  );
}

function CronHistoryCard() {
  const { data: logs, isLoading, refetch } = useQuery({
    queryKey: ["cron_logs_recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cron_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    refetchInterval: 15000,
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-lg">Últimas execuções do cron</CardTitle>
          <CardDescription>10 ciclos mais recentes</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4" />
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : !logs || logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma execução ainda</p>
        ) : (
          <div className="space-y-2">
            {logs.map((l: any) => (
              <div key={l.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div className="flex items-center gap-3">
                  {l.status === "success" ? (
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-destructive" />
                  )}
                  <div>
                    <div className="font-medium">
                      {l.feeds_processed} feeds · {l.articles_generated} artigos · {l.errors} erros
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(l.created_at), { addSuffix: true, locale: ptBR })}
                      {l.duration_ms ? ` · ${(l.duration_ms / 1000).toFixed(1)}s` : ""}
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className={l.status === "success" ? "text-green-600 border-green-500/30" : "text-destructive border-destructive/30"}>
                  {l.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LogsSection() {
  const [eventFilter, setEventFilter] = useState<string>("all");
  const { data: logs, isLoading, refetch } = useLogs(undefined, 500);

  const eventColor = (e: string) => {
    if (e === "success") return "text-green-600 border-green-500/30";
    if (e === "error") return "text-destructive border-destructive/30";
    if (e === "duplicate") return "text-amber-600 border-amber-500/30";
    if (e === "no_news") return "text-blue-600 border-blue-500/30";
    return "text-muted-foreground";
  };

  const filtered = (logs || []).filter((l: any) =>
    eventFilter === "all" ? true : l.event === eventFilter
  );

  const exportCsv = () => {
    if (!filtered.length) {
      toast.error("Nada para exportar");
      return;
    }
    const escape = (v: any) => {
      const s = String(v ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = [
      ["created_at", "event", "feed_name", "feed_id", "article_id", "message"].join(","),
      ...filtered.map((l: any) =>
        [l.created_at, l.event, l.feed_name || "", l.feed_id || "", l.article_id || "", l.message || ""]
          .map(escape).join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coleta-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filtered.length} logs exportados`);
  };

  const counts = {
    all: logs?.length || 0,
    success: logs?.filter((l: any) => l.event === "success").length || 0,
    error: logs?.filter((l: any) => l.event === "error").length || 0,
    duplicate: logs?.filter((l: any) => l.event === "duplicate").length || 0,
    no_news: logs?.filter((l: any) => l.event === "no_news").length || 0,
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-lg">Logs de coleta</CardTitle>
          <CardDescription>Últimas 500 entradas — filtre por tipo</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="w-4 h-4 mr-2" /> CSV
          </Button>
          <Button variant="ghost" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2 mb-4">
          {(["all", "success", "error", "duplicate", "no_news"] as const).map((k) => (
            <Button
              key={k}
              size="sm"
              variant={eventFilter === k ? "default" : "outline"}
              onClick={() => setEventFilter(k)}
              className="h-8"
            >
              {k === "all" ? "Todos" : k} <Badge variant="secondary" className="ml-2">{counts[k]}</Badge>
            </Button>
          ))}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground py-10 text-center">Nenhum log com este filtro</p>
        ) : (
          <ScrollArea className="h-[500px] pr-3">
            <div className="space-y-1.5">
              {filtered.map((l: any) => (
                <div key={l.id} className="flex items-start gap-3 rounded-lg border p-2.5 text-sm">
                  <Badge variant="outline" className={`${eventColor(l.event)} shrink-0 text-xs uppercase`}>
                    {l.event}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-xs truncate">{l.feed_name || "—"}</div>
                    <div className="text-xs text-muted-foreground truncate">{l.message || "(sem mensagem)"}</div>
                  </div>
                  <div className="text-[10px] text-muted-foreground shrink-0 whitespace-nowrap">
                    {formatDistanceToNow(new Date(l.created_at), { addSuffix: true, locale: ptBR })}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>

  );
}
