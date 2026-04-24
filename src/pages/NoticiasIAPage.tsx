import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import FilterBar, { FilterState } from "@/components/FilterBar";
import { useNews, useNewsCrud } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Eye, Clock, Loader2, ArrowLeftRight, Save, Send } from "lucide-react";

export default function NoticiasIAPage() {
  const { data: news, isLoading } = useNews();
  const { update } = useNewsCrud();
  const { toast } = useToast();
  const [filters, setFilters] = useState<FilterState>({ search: "", status: "all", category: "all", portal: "all" });

  const [selectedNews, setSelectedNews] = useState<any>(null);
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewritten, setRewritten] = useState<{ title: string; subtitle: string; content: string; tags: string[] } | null>(null);
  const [style, setStyle] = useState("conteudo_viral_padrao");
  const [keyword, setKeyword] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  // Editable rewritten fields
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const filteredNews = news?.filter(n => {
    if (filters.search && !n.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.status !== "all") {
      const status = (n as any).rewrite_status || "pending";
      if (filters.status === "active" && status !== "published") return false;
      if (filters.status === "inactive" && status === "published") return false;
    }
    if (filters.category !== "all" && n.category !== filters.category) return false;
    return true;
  });

  const handleRewrite = async () => {
    if (!selectedNews) return;
    setIsRewriting(true);
    setRewritten(null);

    try {
      const { data, error } = await supabase.functions.invoke("rewrite-news", {
        body: {
          title: selectedNews.title,
          content: selectedNews.content || selectedNews.title,
          style,
          keyword,
          fonte_conteudo1: selectedNews.content || selectedNews.title,
        },
      });

      if (error) throw error;
      if (data?.error) {
        toast({ title: "Erro", description: data.error, variant: "destructive" });
        return;
      }

      setRewritten(data);
      setEditTitle(data.title);
      setEditSubtitle(data.subtitle);
      setEditContent(data.content);
      toast({ title: "Reescrita concluída!", description: "Revise o resultado e publique." });
    } catch (err: any) {
      toast({ title: "Erro na reescrita", description: err.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setIsRewriting(false);
    }
  };

  const handleSave = (publish: boolean) => {
    if (!selectedNews) return;
    update.mutate(
      {
        id: selectedNews.id,
        title: editTitle,
        subtitle: editSubtitle,
        content: editContent,
        original_content: selectedNews.content,
        tags: rewritten?.tags || [],
        rewrite_status: publish ? "published" : "draft",
      },
      {
        onSuccess: () => {
          toast({ title: publish ? "Publicada!" : "Rascunho salvo!" });
          setDialogOpen(false);
          setRewritten(null);
          setSelectedNews(null);
        },
      }
    );
  };

  const openRewriteDialog = (item: any) => {
    setSelectedNews(item);
    setRewritten(null);
    setEditTitle("");
    setEditSubtitle("");
    setEditContent("");
    setDialogOpen(true);
  };

  const pendingCount = news?.filter(n => !n.rewrite_status || n.rewrite_status === "pending").length || 0;
  const publishedCount = news?.filter(n => n.rewrite_status === "published").length || 0;

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div>
            <h2 className="text-2xl font-bold">Notícias IA</h2>
            <p className="text-muted-foreground text-sm">Central de reescrita com inteligência artificial</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center mx-auto mb-3"><Clock size={22} /></div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-xs text-muted-foreground mt-1">Pendentes</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-primary/20 rounded-2xl flex items-center justify-center mx-auto mb-3"><Sparkles size={22} className="text-primary-foreground" /></div>
                <p className="text-2xl font-bold">{publishedCount}</p>
                <p className="text-xs text-muted-foreground mt-1">Publicadas</p>
              </CardContent>
            </Card>
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 bg-secondary rounded-2xl flex items-center justify-center mx-auto mb-3"><Eye size={22} className="text-secondary-foreground" /></div>
                <p className="text-2xl font-bold">{news?.length || 0}</p>
                <p className="text-xs text-muted-foreground mt-1">Total de notícias</p>
              </CardContent>
            </Card>
          </div>

          <FilterBar onFiltersChange={setFilters} showCategory={true} categories={["Política", "Economia", "Esportes", "Tecnologia"]} />

          {isLoading ? (
            <div className="grid gap-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-[2rem]" />)}</div>
          ) : (
            <div className="grid gap-4">
              {filteredNews?.map(item => (
                <Card key={item.id} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center shrink-0">
                        <Sparkles size={22} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold truncate">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.category} · {((item.views || 0) / 1000).toFixed(1)}k views</p>
                      </div>
                    </div>
                    <span className={`text-xs px-3 py-1 rounded-lg font-medium ${
                      item.rewrite_status === "published" ? "bg-green-50 text-green-600" :
                      item.rewrite_status === "draft" ? "bg-primary/20" : "bg-muted"
                    }`}>
                      {item.rewrite_status === "published" ? "Publicado" : item.rewrite_status === "draft" ? "Rascunho" : "Pendente"}
                    </span>
                    <Button size="sm" className="ml-4 rounded-xl bg-secondary text-secondary-foreground" onClick={() => openRewriteDialog(item)}>
                      Reescrever
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
        <Footer />
      </main>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-card rounded-[2rem] border-none shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Reescrever com IA</DialogTitle>
          </DialogHeader>

          {selectedNews && (
            <div className="space-y-5">
              {/* Config */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Estilo de escrita</Label>
                  <Select value={style} onValueChange={setStyle}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1 h-10"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="conteudo_viral_padrao">Viral Padrão</SelectItem>
                      <SelectItem value="jornalistico">Jornalístico</SelectItem>
                      <SelectItem value="artigo_blog">Artigo de Blog</SelectItem>
                      <SelectItem value="noticia_curta">Notícia Curta</SelectItem>
                      <SelectItem value="review">Review</SelectItem>
                      <SelectItem value="nota">Nota</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Palavra-chave SEO</Label>
                  <Input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="Ex: inteligência artificial" className="rounded-xl bg-muted/30 border-none mt-1 h-10" />
                </div>
              </div>

              <Button onClick={handleRewrite} disabled={isRewriting} className="w-full rounded-xl bg-primary text-primary-foreground gap-2 h-12">
                {isRewriting ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                {isRewriting ? "Reescrevendo com IA..." : "Reescrever Agora"}
              </Button>

              {/* Side by side comparison */}
              {rewritten && (
                <>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <ArrowLeftRight size={16} /> Comparação: Original vs Reescrita
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="border-none bg-muted/30 rounded-2xl">
                      <CardContent className="p-4 space-y-2">
                        <p className="text-xs font-bold uppercase text-muted-foreground">Original</p>
                        <p className="font-bold text-sm">{selectedNews.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-6">{selectedNews.content || "Sem conteúdo"}</p>
                      </CardContent>
                    </Card>
                    <Card className="border-none bg-primary/10 rounded-2xl">
                      <CardContent className="p-4 space-y-2">
                        <p className="text-xs font-bold uppercase text-muted-foreground">Reescrita IA</p>
                        <p className="font-bold text-sm">{rewritten.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-6">{rewritten.content}</p>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label>Título *</Label>
                      <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                    </div>
                    <div>
                      <Label>Subtítulo</Label>
                      <Input value={editSubtitle} onChange={e => setEditSubtitle(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 h-12" />
                    </div>
                    <div>
                      <Label>Conteúdo *</Label>
                      <Textarea value={editContent} onChange={e => setEditContent(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1 min-h-[160px]" />
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button onClick={() => handleSave(false)} disabled={update.isPending} className="rounded-xl bg-secondary text-secondary-foreground flex-1 gap-2">
                      <Save size={16} /> Salvar Rascunho
                    </Button>
                    <Button onClick={() => handleSave(true)} disabled={update.isPending} className="rounded-xl bg-primary text-primary-foreground flex-1 gap-2">
                      {update.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                      Publicar
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
