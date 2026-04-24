import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link2, Youtube, Sparkles, Send, Save, Loader2, Tag, FolderOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

interface ExtractedNews {
  title: string;
  subtitle: string;
  content: string;
  category: string;
  tags: string[];
}

export default function NoticiaLinkPage() {
  const [linkUrl, setLinkUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [extracted, setExtracted] = useState<ExtractedNews | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const handleExtract = async (type: "link" | "youtube") => {
    const url = type === "link" ? linkUrl : youtubeUrl;
    if (!url) return;

    setIsExtracting(true);
    setExtracted(null);

    try {
      const { data, error } = await supabase.functions.invoke("extract-content", {
        body: { url, type },
      });

      if (error) throw error;

      if (data?.error) {
        toast({ title: "Erro", description: data.error, variant: "destructive" });
        return;
      }

      setTitle(data.title || "");
      setSubtitle(data.subtitle || "");
      setContent(data.content || "");
      setCategory(data.category || "");
      setTags(data.tags || []);
      setExtracted(data);

      toast({ title: "Sucesso!", description: "Notícia gerada com IA a partir do conteúdo." });
    } catch (err: any) {
      console.error("Extraction error:", err);
      toast({
        title: "Erro na extração",
        description: err.message || "Não foi possível extrair o conteúdo. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSave = async (publish: boolean) => {
    if (!title || !content) {
      toast({ title: "Campos obrigatórios", description: "Preencha título e conteúdo.", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.from("news").insert({
        title,
        subtitle,
        content,
        category: category || "Geral",
        tags: tags,
        source_url: linkUrl || youtubeUrl,
        rewrite_status: publish ? "published" : "draft",
        published_at: new Date().toISOString(),
      });

      if (error) throw error;

      toast({
        title: publish ? "Publicada!" : "Rascunho salvo!",
        description: publish ? "Notícia publicada com sucesso." : "Rascunho salvo com sucesso.",
      });

      // Reset form
      setTitle("");
      setSubtitle("");
      setContent("");
      setCategory("");
      setTags([]);
      setExtracted(null);
      setLinkUrl("");
      setYoutubeUrl("");
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div>
            <h2 className="text-2xl font-bold">Notícia via Link / YouTube</h2>
            <p className="text-muted-foreground text-sm">Extraia conteúdo de links ou vídeos e transforme em notícia com IA</p>
          </div>

          <Tabs defaultValue="link" className="space-y-6">
            <TabsList className="bg-card rounded-2xl p-1 h-auto">
              <TabsTrigger value="link" className="rounded-xl gap-2 data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground px-6 py-2.5">
                <Link2 size={16} /> Link de Notícia
              </TabsTrigger>
              <TabsTrigger value="youtube" className="rounded-xl gap-2 data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground px-6 py-2.5">
                <Youtube size={16} /> YouTube
              </TabsTrigger>
            </TabsList>

            <TabsContent value="link">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-8 space-y-4">
                  <div>
                    <Label>URL da Notícia *</Label>
                    <Input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://g1.globo.com/..." className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                  </div>
                  <Button onClick={() => handleExtract("link")} disabled={!linkUrl || isExtracting} className="rounded-xl bg-primary text-primary-foreground gap-2 h-12">
                    {isExtracting ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                    {isExtracting ? "Extraindo com IA..." : "Extrair e Gerar Notícia"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="youtube">
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="p-8 space-y-4">
                  <div>
                    <Label>URL do YouTube *</Label>
                    <Input value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                  </div>
                  <Button onClick={() => handleExtract("youtube")} disabled={!youtubeUrl || isExtracting} className="rounded-xl bg-primary text-primary-foreground gap-2 h-12">
                    {isExtracting ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                    {isExtracting ? "Extraindo com IA..." : "Extrair e Gerar Notícia"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {extracted && (
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-8 space-y-4">
                <h3 className="text-lg font-bold">Notícia Gerada por IA</h3>

                <div>
                  <Label>Título *</Label>
                  <Input value={title} onChange={e => setTitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                </div>

                <div>
                  <Label>Subtítulo</Label>
                  <Input value={subtitle} onChange={e => setSubtitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                </div>

                <div>
                  <Label>Conteúdo *</Label>
                  <Textarea value={content} onChange={e => setContent(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 min-h-[200px]" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="flex items-center gap-1"><FolderOpen size={14} /> Categoria</Label>
                    <Input value={category} onChange={e => setCategory(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1"><Tag size={14} /> Tags</Label>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {tags.map((tag, i) => (
                        <Badge key={i} variant="secondary" className="rounded-xl">{tag}</Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={() => handleSave(false)}
                    disabled={isSaving}
                    className="rounded-xl bg-secondary text-secondary-foreground flex-1 gap-2"
                  >
                    <Save size={16} /> Salvar Rascunho
                  </Button>
                  <Button
                    onClick={() => handleSave(true)}
                    disabled={isSaving}
                    className="rounded-xl bg-primary text-primary-foreground flex-1 gap-2"
                  >
                    {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    Publicar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
        <Footer />
      </main>
    </div>
  );
}
