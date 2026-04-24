import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { usePortals } from "@/hooks/useDatabase";
import { PenTool, Link, Youtube, Loader2, CheckCircle, AlertCircle, ExternalLink, Share2 } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import PublishToSocialDialog from "@/components/PublishToSocialDialog";

type PublishResult = {
  portal_name: string;
  success: boolean;
  post_url?: string;
  error?: string;
};

export default function PublicarNoticiaPage() {
  const { data: portals } = usePortals();
  const [sourceType, setSourceType] = useState<"link" | "youtube">("link");
  const [sourceUrl, setSourceUrl] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("");
  const [selectedPortals, setSelectedPortals] = useState<string[]>([]);
  const [postStatus, setPostStatus] = useState<string>("draft");
  const [publishing, setPublishing] = useState(false);
  const [results, setResults] = useState<PublishResult[]>([]);

  const togglePortal = (id: string) => setSelectedPortals(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  const selectAll = () => setSelectedPortals(portals?.map(p => p.id) || []);

  const handlePublish = async (status: string) => {
    if (!title.trim() || !content.trim()) {
      toast.error("Título e conteúdo são obrigatórios.");
      return;
    }
    if (selectedPortals.length === 0) {
      toast.error("Selecione pelo menos um portal.");
      return;
    }

    setPublishing(true);
    setResults([]);
    const publishResults: PublishResult[] = [];

    for (const portalId of selectedPortals) {
      const portal = portals?.find(p => p.id === portalId);
      try {
        const { data, error } = await supabase.functions.invoke("publish-wp", {
          body: {
            portal_id: portalId,
            title,
            subtitle,
            content_html: content,
            category,
            post_status: status,
          },
        });

        if (error) throw error;
        if (data?.success) {
          publishResults.push({
            portal_name: data.portal_name || portal?.name || "Portal",
            success: true,
            post_url: data.post_url,
          });
        } else {
          publishResults.push({
            portal_name: portal?.name || "Portal",
            success: false,
            error: data?.error || "Erro desconhecido",
          });
        }
      } catch (err: any) {
        publishResults.push({
          portal_name: portal?.name || "Portal",
          success: false,
          error: err.message,
        });
      }
    }

    setResults(publishResults);
    setPublishing(false);

    const successCount = publishResults.filter(r => r.success).length;
    if (successCount === publishResults.length) {
      toast.success(`Publicado em ${successCount} portal(is)!`);
    } else if (successCount > 0) {
      toast.warning(`Publicado em ${successCount}/${publishResults.length} portal(is).`);
    } else {
      toast.error("Falha ao publicar em todos os portais.");
    }
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div><h2 className="text-2xl font-bold">Publicar Notícia</h2><p className="text-muted-foreground text-sm">Escreva a partir de uma fonte e publique no WordPress</p></div>

          <Card className="border-none shadow-sm bg-card rounded-[2rem]">
            <CardContent className="p-8 space-y-6">
              <div className="flex gap-3">
                <Button variant={sourceType === "link" ? "default" : "outline"} onClick={() => setSourceType("link")} className="rounded-xl gap-2"><Link size={16} /> Colar link de notícia</Button>
                <Button variant={sourceType === "youtube" ? "default" : "outline"} onClick={() => setSourceType("youtube")} className="rounded-xl gap-2"><Youtube size={16} /> Colar link do YouTube</Button>
              </div>
              <div><Label>URL da fonte *</Label><Input value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder={sourceType === "link" ? "https://portal.com/noticia..." : "https://youtube.com/watch?v=..."} className="rounded-xl bg-muted/30 border-none mt-1 h-12" /></div>
              <Button className="rounded-xl bg-primary text-primary-foreground gap-2"><PenTool size={16} /> Gerar notícia com IA</Button>

              <hr className="border-border" />

              <div><Label>Título *</Label><Input value={title} onChange={e => setTitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 h-12" /></div>
              <div><Label>Subtítulo</Label><Input value={subtitle} onChange={e => setSubtitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
              <div><Label>Categoria</Label><Input value={category} onChange={e => setCategory(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
              <div><Label>Conteúdo (HTML)</Label><Textarea value={content} onChange={e => setContent(e.target.value)} rows={10} className="rounded-xl bg-muted/30 border-none mt-1 font-mono text-sm" /></div>

              <div>
                <Label>Status da publicação</Label>
                <Select value={postStatus} onValueChange={setPostStatus}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1 w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Rascunho</SelectItem>
                    <SelectItem value="publish">Publicado</SelectItem>
                    <SelectItem value="pending">Pendente de revisão</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Portais destino</Label>
                  <Button variant="ghost" size="sm" onClick={selectAll} className="text-xs">Todos os portais</Button>
                </div>
                <div className="flex flex-wrap gap-3">
                  {portals?.map(p => (
                    <label key={p.id} className="flex items-center gap-2 text-sm bg-muted/30 px-3 py-2 rounded-xl cursor-pointer">
                      <Checkbox checked={selectedPortals.includes(p.id)} onCheckedChange={() => togglePortal(p.id)} />
                      {p.name}
                      {p.wp_url ? <span className="text-xs text-green-500">●</span> : <span className="text-xs text-muted-foreground">sem WP</span>}
                    </label>
                  ))}
                </div>
              </div>

              {results.length > 0 && (
                <div className="space-y-2 p-4 bg-muted/20 rounded-xl">
                  <Label className="text-sm font-semibold">Resultados da publicação:</Label>
                  {results.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      {r.success ? <CheckCircle size={16} className="text-green-500" /> : <AlertCircle size={16} className="text-destructive" />}
                      <span className="font-medium">{r.portal_name}:</span>
                      {r.success ? (
                        <a href={r.post_url} target="_blank" rel="noopener noreferrer" className="text-primary underline flex items-center gap-1">
                          Ver post <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-destructive">{r.error}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  onClick={() => handlePublish(postStatus)}
                  disabled={publishing}
                  className="rounded-xl bg-secondary text-secondary-foreground flex-1 h-12"
                >
                  {publishing ? <><Loader2 size={16} className="animate-spin mr-2" /> Publicando...</> : "Publicar"}
                </Button>
                <Button variant="outline" onClick={() => handlePublish("draft")} disabled={publishing} className="rounded-xl flex-1 h-12">
                  Salvar rascunho
                </Button>
                <Button variant="outline" onClick={() => handlePublish("pending")} disabled={publishing} className="rounded-xl flex-1 h-12">
                  Pendente
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </main>
    </div>
  );
}
