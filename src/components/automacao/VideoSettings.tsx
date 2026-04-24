import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Clock, FileText, Loader2, PlayCircle, Save, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import VideoLogsList from "./VideoLogsList";

const INTERVAL_OPTIONS = [
  { value: "5", label: "A cada 5 minutos" },
  { value: "10", label: "A cada 10 minutos" },
  { value: "15", label: "A cada 15 minutos" },
  { value: "30", label: "A cada 30 minutos" },
  { value: "60", label: "A cada 1 hora" },
  { value: "120", label: "A cada 2 horas" },
  { value: "240", label: "A cada 4 horas" },
  { value: "360", label: "A cada 6 horas" },
  { value: "720", label: "A cada 12 horas" },
  { value: "1440", label: "1 vez por dia" },
];

const SETTING_KEYS = [
  "video_collect_cron_minutes",
  "video_cron_enabled",
  "video_cron_batch_size",
  "video_cron_history_max",
] as const;

type Form = {
  video_collect_cron_minutes: string;
  video_cron_enabled: string;
  video_cron_batch_size: string;
  video_cron_history_max: string;
};

const DEFAULTS: Form = {
  video_collect_cron_minutes: "5",
  video_cron_enabled: "true",
  video_cron_batch_size: "10",
  video_cron_history_max: "500",
};

export default function VideoSettings() {
  return (
    <Tabs defaultValue="cron">
      <TabsList className="grid w-full max-w-md grid-cols-2">
        <TabsTrigger value="cron"><Clock className="w-4 h-4 mr-2" /> Cron</TabsTrigger>
        <TabsTrigger value="logs"><FileText className="w-4 h-4 mr-2" /> Logs</TabsTrigger>
      </TabsList>

      <TabsContent value="cron" className="space-y-4 mt-4">
        <CronSection />
      </TabsContent>

      <TabsContent value="logs" className="mt-4">
        <VideoLogsList />
      </TabsContent>
    </Tabs>
  );
}

function CronSection() {
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [initial, setInitial] = useState<Form>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("settings")
        .select("key,value")
        .in("key", SETTING_KEYS as unknown as string[]);
      const map = { ...DEFAULTS };
      (data || []).forEach((row: any) => {
        if (row.key in map) (map as any)[row.key] = String(row.value ?? "");
      });
      setForm(map);
      setInitial(map);
      setLoading(false);
    })();
  }, []);

  const set = (k: keyof Form, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const dirty =
    form.video_cron_enabled !== initial.video_cron_enabled ||
    form.video_cron_batch_size !== initial.video_cron_batch_size ||
    form.video_cron_history_max !== initial.video_cron_history_max ||
    form.video_collect_cron_minutes !== initial.video_collect_cron_minutes;

  const save = async () => {
    setSaving(true);
    try {
      // Salva flags simples
      const rows = [
        { key: "video_cron_enabled", value: form.video_cron_enabled },
        { key: "video_cron_batch_size", value: String(Math.max(1, Number(form.video_cron_batch_size) || 10)) },
        { key: "video_cron_history_max", value: String(Math.max(50, Number(form.video_cron_history_max) || 500)) },
      ];
      const { error: upErr } = await supabase.from("settings").upsert(rows, { onConflict: "key" });
      if (upErr) throw upErr;

      // Atualiza o intervalo do pg_cron via RPC, se mudou
      if (form.video_collect_cron_minutes !== initial.video_collect_cron_minutes) {
        const { error: rpcErr } = await (supabase as any).rpc("set_video_collect_cron_interval", {
          p_minutes: Number(form.video_collect_cron_minutes),
        });
        if (rpcErr) throw rpcErr;
      }

      setInitial(form);
      toast.success("Configurações de cron salvas");
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const runNow = async () => {
    setRunning(true);
    try {
      const { error } = await supabase.functions.invoke("video-collect-cron", { body: { manual: true } });
      if (error) throw error;
      toast.success("Coleta disparada");
    } catch (e: any) {
      toast.error(e.message || "Falha ao executar cron");
    } finally {
      setRunning(false);
    }
  };

  const currentLabel =
    INTERVAL_OPTIONS.find((o) => o.value === initial.video_collect_cron_minutes)?.label ||
    `${initial.video_collect_cron_minutes}min`;
  const enabled = form.video_cron_enabled !== "false";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2 flex-wrap">
          Agendamento global
          <Badge variant="outline" className="text-green-600 border-green-500/30 font-normal">
            <CheckCircle2 className="w-3 h-3 mr-1" /> pg_cron ativo · {currentLabel.toLowerCase()}
          </Badge>
        </CardTitle>
        <CardDescription>
          Job <code className="text-xs bg-muted px-1 rounded">video-collect-cron</code> dispara a função
          <code className="text-xs bg-muted px-1 rounded ml-1">video-collect-cron</code> respeitando a flag abaixo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border p-3">
          <div>
            <p className="font-medium text-sm">Cron habilitado</p>
            <p className="text-xs text-muted-foreground">
              Quando desativado, a função pula a execução (verifica settings.video_cron_enabled)
            </p>
          </div>
          <Switch
            checked={enabled}
            disabled={loading}
            onCheckedChange={(v) => set("video_cron_enabled", v ? "true" : "false")}
          />
        </div>

        <div>
          <Label>Intervalo do cron</Label>
          <Select
            value={form.video_collect_cron_minutes}
            onValueChange={(v) => set("video_collect_cron_minutes", v)}
            disabled={loading || saving}
          >
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {INTERVAL_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-1">
            Frequência com que o pg_cron dispara o coletor (cada fonte ainda respeita seu próprio intervalo)
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Limite de feeds por execução</Label>
            <Input
              type="number"
              min="1"
              value={form.video_cron_batch_size}
              onChange={(e) => set("video_cron_batch_size", e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">Máx. fontes processadas por ciclo</p>
          </div>
          <div>
            <Label>Máximo de itens no histórico</Label>
            <Input
              type="number"
              min="50"
              value={form.video_cron_history_max}
              onChange={(e) => set("video_cron_history_max", e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">Logs mais antigos serão limpos</p>
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <Button onClick={save} disabled={saving || loading || !dirty} className="rounded-xl">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Salvar Cron
          </Button>
          <Button variant="outline" onClick={runNow} disabled={running} className="rounded-xl">
            {running ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <PlayCircle className="w-4 h-4 mr-2" />}
            Executar agora
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
