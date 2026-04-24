import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Loader2, Globe, Wand2 } from "lucide-react";
import { PortalV2, useSavePortal, testWpConnection } from "@/hooks/usePortals";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
  portal?: PortalV2 | null;
}

const empty: Partial<PortalV2> = {
  name: "",
  url: "",
  description: "",
  type: "wordpress",
  category: "",
  active: true,
  primary_color: "#FFD700",
  secondary_color: "#1a1a1a",
  wp_url: "",
  wp_user: "",
  wp_app_password: "",
};

export function PortalFormModal({ open, onClose, portal }: Props) {
  const [form, setForm] = useState<Partial<PortalV2>>(empty);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<null | { ok: boolean; msg: string }>(null);
  const save = useSavePortal();

  useEffect(() => {
    if (portal) setForm({ ...portal });
    else setForm(empty);
    setTestResult(null);
  }, [portal, open]);

  const upd = (k: keyof PortalV2, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const onTest = async () => {
    if (!form.wp_url || !form.wp_user || !form.wp_app_password) {
      toast.error("Preencha URL WP, usuário e App Password");
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testWpConnection(form.wp_url, form.wp_user, form.wp_app_password);
      if (res.success) {
        setTestResult({ ok: true, msg: res.message || "Conexão bem-sucedida" });
        if (res.site_name && !form.name) upd("name", res.site_name);
        if (res.site_description && !form.description) upd("description", res.site_description);
      } else {
        setTestResult({ ok: false, msg: res.error || "Falha" });
      }
    } catch (e: any) {
      setTestResult({ ok: false, msg: e.message });
    } finally {
      setTesting(false);
    }
  };

  const onSave = async () => {
    if (!form.name || !form.url) {
      toast.error("Nome e URL são obrigatórios");
      return;
    }
    await save.mutateAsync({
      ...form,
      integration_status: testResult?.ok
        ? { wp: { connected: true, tested_at: new Date().toISOString() } }
        : form.integration_status,
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{portal?.id ? "Editar Portal" : "Novo Portal"}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="basic">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic">Básico</TabsTrigger>
            <TabsTrigger value="wp">WordPress</TabsTrigger>
            <TabsTrigger value="buffer">Buffer</TabsTrigger>
            <TabsTrigger value="brand">Marca</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Nome *</Label>
                <Input value={form.name || ""} onChange={(e) => upd("name", e.target.value)} placeholder="Meu Portal" />
              </div>
              <div>
                <Label>Categoria</Label>
                <Input value={form.category || ""} onChange={(e) => upd("category", e.target.value)} placeholder="Notícias" />
              </div>
            </div>
            <div>
              <Label>URL Pública *</Label>
              <Input value={form.url || ""} onChange={(e) => upd("url", e.target.value)} placeholder="https://meuportal.com.br" />
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={form.description || ""} onChange={(e) => upd("description", e.target.value)} rows={3} />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="font-medium text-sm">Portal ativo</p>
                <p className="text-xs text-muted-foreground">Disponível para coleta e publicação</p>
              </div>
              <Switch checked={!!form.active} onCheckedChange={(v) => upd("active", v)} />
            </div>
          </TabsContent>

          <TabsContent value="wp" className="space-y-4 pt-4">
            <div>
              <Label>URL do WordPress</Label>
              <Input
                value={form.wp_url || ""}
                onChange={(e) => upd("wp_url", e.target.value)}
                placeholder="https://meuportal.com.br"
              />
              <p className="text-xs text-muted-foreground mt-1">URL base. /wp-json é adicionado automaticamente.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Usuário</Label>
                <Input value={form.wp_user || ""} onChange={(e) => upd("wp_user", e.target.value)} placeholder="admin" />
              </div>
              <div>
                <Label>Application Password</Label>
                <Input
                  type="password"
                  value={form.wp_app_password || ""}
                  onChange={(e) => upd("wp_app_password", e.target.value)}
                  placeholder="xxxx xxxx xxxx xxxx"
                />
              </div>
            </div>
            <Button type="button" variant="outline" onClick={onTest} disabled={testing} className="w-full">
              {testing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wand2 className="w-4 h-4 mr-2" />}
              Testar conexão
            </Button>
            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                  testResult.ok ? "border-green-500/30 bg-green-500/5" : "border-destructive/30 bg-destructive/5"
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                )}
                <span>{testResult.msg}</span>
              </div>
            )}
          </TabsContent>

          <TabsContent value="buffer" className="space-y-4 pt-4">
            <p className="text-xs text-muted-foreground">
              Credenciais opcionais por portal (sobrescrevem as globais de Configurações → Vídeos).
              Os IDs dos canais são encontrados na URL ao abrir cada canal em publish.buffer.com.
            </p>
            <div>
              <Label>Buffer API Key</Label>
              <Input
                type="password"
                value={form.buffer_api_key || ""}
                onChange={(e) => upd("buffer_api_key" as any, e.target.value)}
                placeholder="1/abc123..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Channel ID — Instagram</Label>
                <Input
                  value={form.buffer_channel_instagram || ""}
                  onChange={(e) => upd("buffer_channel_instagram" as any, e.target.value)}
                  placeholder="5f1c..."
                />
              </div>
              <div>
                <Label>Channel ID — TikTok</Label>
                <Input
                  value={form.buffer_channel_tiktok || ""}
                  onChange={(e) => upd("buffer_channel_tiktok" as any, e.target.value)}
                  placeholder="62a3..."
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="brand" className="space-y-4 pt-4">
            <div>
              <Label>Logo URL</Label>
              <Input value={form.logo_url || ""} onChange={(e) => upd("logo_url", e.target.value)} placeholder="https://..." />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Cor primária</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={form.primary_color || "#FFD700"}
                    onChange={(e) => upd("primary_color", e.target.value)}
                    className="w-16 h-10 p-1"
                  />
                  <Input
                    value={form.primary_color || ""}
                    onChange={(e) => upd("primary_color", e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label>Cor secundária</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={form.secondary_color || "#1a1a1a"}
                    onChange={(e) => upd("secondary_color", e.target.value)}
                    className="w-16 h-10 p-1"
                  />
                  <Input
                    value={form.secondary_color || ""}
                    onChange={(e) => upd("secondary_color", e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="rounded-lg border p-4 flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: form.primary_color || "#FFD700", color: form.secondary_color || "#1a1a1a" }}
              >
                <Globe className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold">{form.name || "Preview do Portal"}</p>
                <Badge variant="outline" className="mt-1">{form.category || "Sem categoria"}</Badge>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={onSave} disabled={save.isPending}>
            {save.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
