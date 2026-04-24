import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useFeedsRssCrud, usePortals } from "@/hooks/useDatabase";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Globe, Loader2, Rss, Plus, Copy, ExternalLink, Search } from "lucide-react";
import { toast } from "sonner";

interface FeedItem {
  title: string;
  link: string;
  description: string;
  pub_date?: string;
  category?: string;
  author?: string;
}

interface ScrapeResult {
  site_title: string;
  site_description?: string;
  items: FeedItem[];
  rss_xml: string;
}

export default function LabFeedPage() {
  const [url, setUrl] = useState("");
  const [selector, setSelector] = useState("");
  const [maxItems, setMaxItems] = useState(10);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScrapeResult | null>(null);
  const [savingFeed, setSavingFeed] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState("");
  const { data: portals } = usePortals();
  const { create: createFeed } = useFeedsRssCrud();

  const handleScrape = async () => {
    if (!url) {
      toast.error("Informe uma URL");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("labfeed-scrape", {
        body: { url, selector: selector || undefined, max_items: maxItems },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setResult(data);
      toast.success(`${data.items?.length || 0} itens extraídos com sucesso!`);
    } catch (e: any) {
      toast.error(e.message || "Erro ao extrair feed");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAsFeed = async () => {
    if (!result) return;
    setSavingFeed(true);
    try {
      await createFeed.mutateAsync({
        name: result.site_title || "LabFeed - " + new URL(url).hostname,
        url: url,
        category: "labfeed",
        portal_id: selectedPortal || null,
        interval: "60min",
        mode: "labfeed",
        is_active: false,
        source_brand: new URL(url).hostname,
      } as any);
      toast.success("Feed salvo no Coletor RSS!");
    } catch (e: any) {
      toast.error("Erro ao salvar feed");
    } finally {
      setSavingFeed(false);
    }
  };

  const copyRssXml = () => {
    if (result?.rss_xml) {
      navigator.clipboard.writeText(result.rss_xml);
      toast.success("RSS XML copiado!");
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-28 mr-6 py-6 flex flex-col gap-6">
        <Header />

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <Label>URL do site</Label>
                <Input
                  placeholder="https://exemplo.com.br/noticias"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
              <div>
                <Label>Máx. itens</Label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={maxItems}
                  onChange={(e) => setMaxItems(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <Label>Seletor CSS (opcional)</Label>
              <Input
                placeholder="article.post, .news-item, #main-content a"
                value={selector}
                onChange={(e) => setSelector(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Informe seletores CSS para direcionar a extração. Se vazio, a IA detecta automaticamente.
              </p>
            </div>

            <Button onClick={handleScrape} disabled={loading || !url} className="w-full md:w-auto">
              {loading ? <Loader2 className="animate-spin mr-2" size={16} /> : <Search className="mr-2" size={16} />}
              {loading ? "Extraindo..." : "Extrair Feed"}
            </Button>
          </CardContent>
        </Card>

        {loading && (
          <Card>
            <CardContent className="p-6 space-y-3">
              <Skeleton className="h-6 w-1/3" />
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </CardContent>
          </Card>
        )}

        {result && (
          <>
            <Card>
              <CardHeader className="flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Rss size={20} className="text-primary" />
                    {result.site_title}
                  </CardTitle>
                  {result.site_description && (
                    <p className="text-sm text-muted-foreground mt-1">{result.site_description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={copyRssXml}>
                    <Copy size={14} className="mr-1" /> Copiar RSS XML
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <div className="flex gap-2 mb-4 flex-wrap items-end">
                  <div className="flex-1 min-w-[200px]">
                    <Label>Portal de destino</Label>
                    <Select value={selectedPortal} onValueChange={setSelectedPortal}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um portal" />
                      </SelectTrigger>
                      <SelectContent>
                        {portals?.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={handleSaveAsFeed} disabled={savingFeed}>
                    {savingFeed ? <Loader2 className="animate-spin mr-1" size={14} /> : <Plus className="mr-1" size={14} />}
                    Salvar como Feed RSS
                  </Button>
                </div>

                <Badge variant="secondary" className="mb-4">
                  {result.items.length} itens extraídos
                </Badge>

                <div className="space-y-3">
                  {result.items.map((item, i) => (
                    <div key={i} className="border border-border rounded-xl p-4 hover:bg-muted/50 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-sm leading-tight">{item.title}</h3>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                          <div className="flex gap-2 mt-2 flex-wrap">
                            {item.category && <Badge variant="outline" className="text-xs">{item.category}</Badge>}
                            {item.author && <span className="text-xs text-muted-foreground">Por {item.author}</span>}
                            {item.pub_date && (
                              <span className="text-xs text-muted-foreground">
                                {new Date(item.pub_date).toLocaleDateString("pt-BR")}
                              </span>
                            )}
                          </div>
                        </div>
                        <a href={item.link} target="_blank" rel="noopener noreferrer">
                          <Button variant="ghost" size="icon" className="shrink-0">
                            <ExternalLink size={14} />
                          </Button>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}

        <Footer />
      </main>
    </div>
  );
}
