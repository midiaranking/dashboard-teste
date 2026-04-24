import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Send, Loader2, FileText } from "lucide-react";
import { useState, useEffect } from "react";
import { useNews, usePortals } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import PublishToSocialDialog from "@/components/PublishToSocialDialog";
import NewsCardComposer from "@/components/maa/NewsCardComposer";

const templates = ["Degradê Base", "Bloco Sólido", "Cartão Moderno", "Topo Clássico"];
const formats = [
  { label: "Feed 4:5", value: "4:5", aspect: "aspect-[4/5]" },
  { label: "Stories 9:16", value: "9:16", aspect: "aspect-[9/16]" },
  { label: "Post 1:1", value: "1:1", aspect: "aspect-square" },
  { label: "Banner 16:9", value: "16:9", aspect: "aspect-video" },
];

export default function EstudioPage() {
  const [format, setFormat] = useState("1:1");
  const [template, setTemplate] = useState("Degradê Base");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [gradStart, setGradStart] = useState("#FFD700");
  const [gradEnd, setGradEnd] = useState("#1a1a1a");
  const [portalId, setPortalId] = useState<string>("all");
  const [selectedNewsId, setSelectedNewsId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishData, setPublishData] = useState<{ caption: string; mediaUrl?: string; portalId?: string; newsId?: string } | null>(null);

  const { data: portals } = usePortals();
  const { data: news } = useNews(portalId === "all" ? undefined : portalId);
  const selectedNews = news?.find((n: any) => n.id === selectedNewsId);

  useEffect(() => {
    if (selectedNews) {
      setTitle(selectedNews.title || "");
      setCategory(selectedNews.category || "");
    }
  }, [selectedNews]);

  const formatCfg = formats.find(f => f.value === format) || formats[2];

  const handleSave = async () => {
    if (!title) { toast.error("Adicione um título"); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from("imagens_geradas").insert({
        prompt: `${template} | ${title} | ${category}`,
        format: format,
        style: template,
        status: "design",
        news_id: selectedNewsId || null,
      } as any);
      if (error) throw error;
      toast.success("Design salvo!");
    } catch (e: any) {
      toast.error("Erro ao salvar", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = () => {
    if (!title) { toast.error("Adicione um título"); return; }
    setPublishData({
      caption: title,
      mediaUrl: selectedNews?.image_url || undefined,
      portalId: selectedNews?.portal_id || (portalId !== "all" ? portalId : undefined),
      newsId: selectedNewsId || undefined,
    });
    setPublishOpen(true);
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div>
            <h1 className="text-3xl font-black">Estúdio Criativo</h1>
            <p className="text-muted-foreground">Editor de máscara para redes sociais — escolha uma notícia para começar</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-8 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Portal</Label>
                    <Select value={portalId} onValueChange={(v) => { setPortalId(v); setSelectedNewsId(""); }}>
                      <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="all">Todos</SelectItem>
                        {portals?.filter((p: any) => p?.id).map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Notícia base</Label>
                    <Select value={selectedNewsId} onValueChange={setSelectedNewsId}>
                      <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue placeholder="Escolha uma notícia" /></SelectTrigger>
                      <SelectContent className="rounded-xl max-h-[300px]">
                        {!news?.length && <div className="px-3 py-2 text-xs text-muted-foreground">Nenhuma notícia</div>}
                        {news?.slice(0, 50).filter((n: any) => n?.id).map((n: any) => <SelectItem key={n.id} value={n.id}>{(n.title || "Sem título").substring(0, 50)}…</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Formato</Label>
                  <div className="flex gap-2 mt-2 flex-wrap">{formats.map(f => (
                    <Button key={f.value} variant={format === f.value ? "default" : "outline"} size="sm" onClick={() => setFormat(f.value)} className="rounded-xl text-xs">{f.label}</Button>
                  ))}</div>
                </div>
                <div>
                  <Label>Template</Label>
                  <Select value={template} onValueChange={setTemplate}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl">{templates.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex gap-4">
                  <div className="flex-1"><Label>Cor início</Label><div className="flex items-center gap-2 mt-1"><input type="color" value={gradStart} onChange={e => setGradStart(e.target.value)} className="w-10 h-10 rounded-lg cursor-pointer" /><Input value={gradStart} onChange={e => setGradStart(e.target.value)} className="rounded-xl bg-muted/30 border-none" /></div></div>
                  <div className="flex-1"><Label>Cor fim</Label><div className="flex items-center gap-2 mt-1"><input type="color" value={gradEnd} onChange={e => setGradEnd(e.target.value)} className="w-10 h-10 rounded-lg cursor-pointer" /><Input value={gradEnd} onChange={e => setGradEnd(e.target.value)} className="rounded-xl bg-muted/30 border-none" /></div></div>
                </div>
                <div><Label>Título</Label><Input value={title} onChange={e => setTitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
                <div><Label>Categoria</Label><Input value={category} onChange={e => setCategory(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
                <div className="flex gap-3 pt-2">
                  <Button onClick={handleSave} disabled={saving} className="rounded-xl bg-secondary text-secondary-foreground flex-1 gap-2">
                    {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salvar Design
                  </Button>
                  <Button onClick={handlePublish} className="rounded-xl bg-primary text-primary-foreground flex-1 gap-2">
                    <Send size={16} /> Publicar nas Redes
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-card rounded-[2rem] overflow-hidden">
              <CardContent className="p-0">
                <div className={`${formatCfg.aspect} flex items-center justify-center relative overflow-hidden`} style={{ background: `linear-gradient(135deg, ${gradStart}, ${gradEnd})` }}>
                  {selectedNews?.image_url && (
                    <img src={selectedNews.image_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30" referrerPolicy="no-referrer" />
                  )}
                  <div className="text-center p-8 relative z-10">
                    {category && <span className="text-xs font-bold px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-white uppercase tracking-wider">{category}</span>}
                    <h3 className="text-2xl font-bold text-white mt-4 leading-tight drop-shadow-lg">{title || "Selecione uma notícia"}</h3>
                    <div className="mt-6 w-16 h-1 bg-white/50 mx-auto rounded-full" />
                    {selectedNews && <p className="text-xs text-white/70 mt-4 flex items-center justify-center gap-1.5"><FileText size={11} /> {(selectedNews as any).portals?.name}</p>}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-none shadow-sm bg-card rounded-[2rem] mt-6">
            <CardContent className="p-8 space-y-4">
              <div>
                <h2 className="text-xl font-bold">Máscara de Notícia (Card Social)</h2>
                <p className="text-sm text-muted-foreground">Gere um card pronto para postar com logo do portal, tag e título sobre a imagem</p>
              </div>
              <NewsCardComposer
                defaultTitle={selectedNews?.title || title}
                defaultImageUrl={(selectedNews as any)?.image_url || ""}
                defaultCategory={category}
                defaultPortalId={portalId !== "all" ? portalId : ""}
              />
            </CardContent>
          </Card>
        </div>
        <Footer />

        {publishOpen && publishData && (
          <PublishToSocialDialog
            open={publishOpen}
            onOpenChange={setPublishOpen}
            initialCaption={publishData.caption}
            initialMedia={publishData.mediaUrl}
            portalId={publishData.portalId}
            newsId={publishData.newsId}
          />
        )}
      </main>
    </div>
  );
}
