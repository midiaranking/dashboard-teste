import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useImagensGeradas } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Wand2, Loader2, Download, RefreshCw } from "lucide-react";
import { useState } from "react";

export default function GeradorImagensPage() {
  const { data: images, isLoading } = useImagensGeradas();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState("1080x1080");
  const [style, setStyle] = useState("realistic");
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt) return;
    setIsGenerating(true);
    setPreviewUrl(null);

    try {
      const { data, error } = await supabase.functions.invoke("generate-image", {
        body: { prompt, style, format },
      });

      if (error) throw error;
      if (data?.error) {
        toast({ title: "Erro", description: data.error, variant: "destructive" });
        return;
      }

      setPreviewUrl(data.image_url);
      queryClient.invalidateQueries({ queryKey: ["imagens_geradas"] });
      toast({ title: "Imagem gerada!", description: "Sua imagem foi criada com sucesso." });
    } catch (err: any) {
      toast({ title: "Erro na geração", description: err.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div><h2 className="text-2xl font-bold">Gerador de Imagens</h2><p className="text-muted-foreground text-sm">Crie imagens com inteligência artificial</p></div>

          <Card className="border-none shadow-sm bg-card rounded-[2rem]">
            <CardContent className="p-8 space-y-4">
              <div><Label>Prompt *</Label><Input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Descreva a imagem que deseja gerar..." className="rounded-xl bg-muted/30 border-none mt-1 h-12" /></div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Label>Formato</Label>
                  <Select value={format} onValueChange={setFormat}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="1080x1080">1080×1080 (Feed)</SelectItem>
                      <SelectItem value="1080x1350">1080×1350 (Portrait)</SelectItem>
                      <SelectItem value="1920x1080">1920×1080 (Banner)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label>Estilo</Label>
                  <Select value={style} onValueChange={setStyle}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="realistic">Realista</SelectItem>
                      <SelectItem value="editorial">Editorial</SelectItem>
                      <SelectItem value="artistic">Artístico</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={handleGenerate} disabled={!prompt || isGenerating} className="rounded-xl bg-primary text-primary-foreground gap-2 h-12">
                {isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
                {isGenerating ? "Gerando imagem..." : "Gerar Imagem"}
              </Button>
            </CardContent>
          </Card>

          {/* Preview */}
          {(previewUrl || isGenerating) && (
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-8">
                <h3 className="text-lg font-bold mb-4">Preview</h3>
                {isGenerating ? (
                  <div className="flex flex-col items-center py-16 gap-4">
                    <Loader2 size={48} className="animate-spin text-primary" />
                    <p className="text-muted-foreground text-sm">Gerando sua imagem com IA...</p>
                  </div>
                ) : previewUrl && (
                  <div className="space-y-4">
                    <div className="rounded-2xl overflow-hidden bg-muted flex items-center justify-center">
                      <img src={previewUrl} alt={prompt} className="max-w-full max-h-[500px] object-contain" />
                    </div>
                    <div className="flex gap-3">
                      <Button onClick={handleGenerate} disabled={isGenerating} className="rounded-xl bg-secondary text-secondary-foreground gap-2">
                        <RefreshCw size={16} /> Regenerar
                      </Button>
                      <a href={previewUrl} download target="_blank" rel="noopener noreferrer">
                        <Button className="rounded-xl bg-primary text-primary-foreground gap-2">
                          <Download size={16} /> Baixar Imagem
                        </Button>
                      </a>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <div>
            <h3 className="text-lg font-bold mb-4">Galeria de imagens geradas</h3>
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{[1,2,3,4].map(i => <Skeleton key={i} className="aspect-square rounded-[2rem]" />)}</div>
            ) : !images?.length ? (
              <Card className="border-none shadow-sm bg-card rounded-[2rem]">
                <CardContent className="flex flex-col items-center py-16"><ImagePlus size={48} className="text-muted-foreground mb-4" /><p className="text-muted-foreground">Nenhuma imagem gerada ainda</p></CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {images.map(img => (
                  <Card key={img.id} className="border-none shadow-sm bg-card rounded-[2rem] overflow-hidden hover:shadow-md transition-shadow">
                    {img.image_url ? (
                      <img src={img.image_url} alt={img.prompt} className="aspect-square object-cover w-full" />
                    ) : (
                      <div className="aspect-square bg-muted flex items-center justify-center"><ImagePlus size={32} className="text-muted-foreground" /></div>
                    )}
                    <CardContent className="p-3"><p className="text-xs text-muted-foreground truncate">{img.prompt}</p></CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}
