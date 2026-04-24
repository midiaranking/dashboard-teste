import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { User, Mail, Shield, Video, Loader2 } from "lucide-react";
import UsersManager from "@/components/UsersManager";
import { useTheme } from "@/contexts/ThemeContext";
import { useSettings, useSaveSettings } from "@/hooks/useSettings";

export default function ConfiguracoesPage() {
  const { user, profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { data: settings } = useSettings();
  const saveSettings = useSaveSettings();
  const [video, setVideo] = useState({
    buffer_api_key: "",
    apify_token: "",
    apify_token_backup: "",
    apify_tiktok_actor: "",
    apify_instagram_actor: "",
  });

  useEffect(() => {
    if (settings) {
      setVideo({
        buffer_api_key: settings.buffer_api_key || "",
        apify_token: settings.apify_token || "",
        apify_token_backup: settings.apify_token_backup || "",
        apify_tiktok_actor: settings.apify_tiktok_actor || "",
        apify_instagram_actor: settings.apify_instagram_actor || "",
      });
    }
  }, [settings]);

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div><h2 className="text-2xl font-bold">Configurações</h2><p className="text-muted-foreground text-sm">Gerencie a plataforma e seu perfil</p></div>

          <Tabs defaultValue="perfil">
            <TabsList className="bg-card rounded-xl shadow-sm p-1 flex-wrap h-auto">
              <TabsTrigger value="perfil" className="rounded-lg">Perfil</TabsTrigger>
              <TabsTrigger value="usuarios" className="rounded-lg">Usuários</TabsTrigger>
              <TabsTrigger value="geral" className="rounded-lg">Geral</TabsTrigger>
              <TabsTrigger value="integracoes" className="rounded-lg">Integrações</TabsTrigger>
              <TabsTrigger value="api" className="rounded-lg">API & Mídia</TabsTrigger>
              <TabsTrigger value="videos" className="rounded-lg">Vídeos</TabsTrigger>
              <TabsTrigger value="notificacoes" className="rounded-lg">Notificações</TabsTrigger>
              <TabsTrigger value="aparencia" className="rounded-lg">Aparência</TabsTrigger>
            </TabsList>

            <TabsContent value="perfil" className="mt-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                  <CardContent className="p-8 flex flex-col items-center text-center">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-primary mb-4">
                      <img src={profile?.avatar_url || "https://picsum.photos/seed/bee-user/200/200"} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <h3 className="text-xl font-bold">{profile?.name || user?.email}</h3>
                    <p className="text-sm text-muted-foreground">{user?.email}</p>
                    <span className="mt-2 text-xs bg-primary/20 text-primary px-3 py-1 rounded-lg capitalize">{profile?.role || "viewer"}</span>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-sm bg-card rounded-[2rem] lg:col-span-2">
                  <CardHeader><CardTitle className="text-lg">Informações da conta</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3"><User size={18} className="text-muted-foreground" /><div className="flex-1"><Label>Nome</Label><Input defaultValue={profile?.name || ""} className="rounded-xl bg-muted/30 border-none mt-1" /></div></div>
                    <div className="flex items-center gap-3"><Mail size={18} className="text-muted-foreground" /><div className="flex-1"><Label>Email</Label><Input defaultValue={user?.email || ""} disabled className="rounded-xl bg-muted/30 border-none mt-1" /></div></div>
                    <div className="flex items-center gap-3"><Shield size={18} className="text-muted-foreground" /><div className="flex-1"><Label>Role</Label><Input defaultValue={profile?.role || "viewer"} disabled className="rounded-xl bg-muted/30 border-none mt-1" /></div></div>
                    <Button className="rounded-xl bg-secondary text-secondary-foreground">Salvar alterações</Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="usuarios" className="mt-6">
              <UsersManager showHeader={false} />
            </TabsContent>

            <TabsContent value="geral" className="mt-6">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-8 space-y-5">
                  <div><Label>Nome da plataforma</Label><Input defaultValue="Bee Content" className="rounded-xl bg-muted/30 border-none mt-1" /></div>
                  <div><Label>Timezone</Label><Input defaultValue="America/Sao_Paulo" className="rounded-xl bg-muted/30 border-none mt-1" /></div>
                  <div><Label>Idioma</Label><Input defaultValue="Português (BR)" className="rounded-xl bg-muted/30 border-none mt-1" /></div>
                  <Button className="rounded-xl bg-secondary text-secondary-foreground">Salvar</Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="integracoes" className="mt-6">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-6 space-y-3 text-sm">
                  <p className="text-muted-foreground">Para integrar redes sociais (Facebook, Instagram, etc.) por portal, vá em <strong>Portais → Editar → aba "Redes Sociais"</strong>.</p>
                  <p className="text-muted-foreground">Para integração WordPress, edite cada portal individualmente.</p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="api" className="mt-6">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-8 space-y-5">
                  {["Claude API Key", "Gemini API Key", "OpenAI API Key", "Serviço de Imagens API Key"].map(key => (
                    <div key={key}><Label>{key}</Label><Input type="password" placeholder="sk-..." className="rounded-xl bg-muted/30 border-none mt-1" /></div>
                  ))}
                  <Button className="rounded-xl bg-secondary text-secondary-foreground">Salvar chaves</Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="videos" className="mt-6">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2"><Video size={18} /> Automação de Vídeos</CardTitle>
                  <p className="text-xs text-muted-foreground">Credenciais para Buffer (publicação) e Apify (download de TikTok/Instagram)</p>
                </CardHeader>
                <CardContent className="p-8 pt-0 space-y-5">
                  <div>
                    <Label>Buffer API Key</Label>
                    <Input
                      type="password"
                      value={video.buffer_api_key}
                      onChange={e => setVideo(v => ({ ...v, buffer_api_key: e.target.value }))}
                      placeholder="1/abc123..."
                      className="rounded-xl bg-muted/30 border-none mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Obtenha em publish.buffer.com → Settings → Apps</p>
                  </div>
                  <div>
                    <Label>Apify API Token (principal)</Label>
                    <Input
                      type="password"
                      value={video.apify_token}
                      onChange={e => setVideo(v => ({ ...v, apify_token: e.target.value }))}
                      placeholder="apify_api_..."
                      className="rounded-xl bg-muted/30 border-none mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Console Apify → Settings → Integrations</p>
                  </div>
                  <div>
                    <Label>Apify API Token (reserva)</Label>
                    <Input
                      type="password"
                      value={video.apify_token_backup}
                      onChange={e => setVideo(v => ({ ...v, apify_token_backup: e.target.value }))}
                      placeholder="apify_api_... (opcional)"
                      className="rounded-xl bg-muted/30 border-none mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Usado automaticamente se o token principal falhar (quota esgotada, limite de uso, etc).</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Apify Actor — TikTok</Label>
                      <Input
                        value={video.apify_tiktok_actor}
                        onChange={e => setVideo(v => ({ ...v, apify_tiktok_actor: e.target.value }))}
                        placeholder="clockworks/tiktok-scraper"
                        className="rounded-xl bg-muted/30 border-none mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">Aceita nome do actor ou URL completa da API.</p>
                    </div>
                    <div>
                      <Label>Apify Actor — Instagram</Label>
                      <Input
                        value={video.apify_instagram_actor}
                        onChange={e => setVideo(v => ({ ...v, apify_instagram_actor: e.target.value }))}
                        placeholder="apify/instagram-scraper"
                        className="rounded-xl bg-muted/30 border-none mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">Aceita nome do actor ou URL completa da API.</p>
                    </div>
                  </div>
                  <Button
                    onClick={() => saveSettings.mutate(video)}
                    disabled={saveSettings.isPending}
                    className="rounded-xl bg-secondary text-secondary-foreground gap-2"
                  >
                    {saveSettings.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                    Salvar credenciais
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notificacoes" className="mt-6">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-8 space-y-5">
                  {["Notificações push no navegador", "Notificações por email", "Alertas de novos feeds", "Alertas de erro nas automações"].map(n => (
                    <div key={n} className="flex items-center justify-between">
                      <Label>{n}</Label>
                      <Switch defaultChecked />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="aparencia" className="mt-6">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <div><Label>Modo escuro</Label><p className="text-xs text-muted-foreground">Alternar entre modo claro e escuro</p></div>
                    <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
        <Footer />
      </main>
    </div>
  );
}
