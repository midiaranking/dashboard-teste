import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FilterBar, { FilterState } from "@/components/FilterBar";
import { useFeedsRss, useFeedsRssCrud, usePortals } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Pencil, Trash2, Rss, Play, Loader2, Activity, FileText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import CronMonitorPanel from "@/components/CronMonitorPanel";
import CollectedNewsList from "@/components/CollectedNewsList";

export default function FeedsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const initialTab = tabParam === "cron" || tabParam === "collected" || tabParam === "generated" ? tabParam : "feeds";
  const [tab, setTab] = useState(initialTab);
  const { data: feeds, isLoading, refetch } = useFeedsRss();
  const { data: portals } = usePortals();
  const { create, update, remove } = useFeedsRssCrud();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>({ search: "", status: "all", category: "all", portal: "all" });
  const [form, setForm] = useState({
    name: "", url: "", category: "geral", portal_id: "", interval: "60min",
    mode: "manual", is_active: true, ai_provider: "gemini", ai_model: "gemini-2.5-flash-lite",
    post_status: "draft", keyword: "", idioma: "pt-BR", pais: "Brasil",
    items_per_run: 3, source_brand: "",
    rewrite_mode: "manual", auto_generate_image: false, auto_publish: false,
  });
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const [fetchResults, setFetchResults] = useState<any>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [brandFilter, setBrandFilter] = useState("all");

  // Get unique brands
  const brands = [...new Set(feeds?.map(f => (f as any).source_brand).filter(Boolean) || [])].sort();

  const filteredFeeds = feeds?.filter(f => {
    if (filters.search && !f.name.toLowerCase().includes(filters.search.toLowerCase()) && !f.url.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.status === "active" && !f.is_active) return false;
    if (filters.status === "inactive" && f.is_active) return false;
    if (filters.portal !== "all" && f.portal_id !== filters.portal) return false;
    if (brandFilter !== "all" && (f as any).source_brand !== brandFilter) return false;
    return true;
  });

  const activeCount = feeds?.filter(f => f.is_active).length || 0;
  const totalCount = feeds?.length || 0;

  const handleSave = () => {
    if (!form.name || !form.url) { toast.error("Preencha os campos obrigatórios"); return; }
    if (editItem) {
      update.mutate({ id: editItem.id, ...form } as any, { onSuccess: () => { setOpen(false); setEditItem(null); } });
    } else {
      create.mutate(form as any, { onSuccess: () => { setOpen(false); } });
    }
  };

  const openEdit = (item: any) => {
    setEditItem(item);
    setForm({
      name: item.name, url: item.url, category: item.category,
      portal_id: item.portal_id || "", interval: item.interval, mode: item.mode,
      is_active: item.is_active, ai_provider: item.ai_provider || "gemini",
      ai_model: item.ai_model || "gemini-2.5-flash-lite", post_status: item.post_status || "draft",
      keyword: item.keyword || "", idioma: item.idioma || "pt-BR", pais: item.pais || "Brasil",
      items_per_run: item.items_per_run || 3, source_brand: item.source_brand || "",
      rewrite_mode: item.rewrite_mode || "manual",
      auto_generate_image: !!item.auto_generate_image,
      auto_publish: !!item.auto_publish,
    });
    setOpen(true);
  };

  const openNew = () => {
    setEditItem(null);
    setForm({
      name: "", url: "", category: "geral", portal_id: "", interval: "60min",
      mode: "manual", is_active: true, ai_provider: "gemini", ai_model: "gemini-2.5-flash-lite",
      post_status: "draft", keyword: "", idioma: "pt-BR", pais: "Brasil",
      items_per_run: 3, source_brand: "",
      rewrite_mode: "manual", auto_generate_image: false, auto_publish: false,
    });
    setOpen(true);
  };

  const handleFetchNow = async (feed: any) => {
    setFetchingId(feed.id);
    try {
      const { data, error } = await supabase.functions.invoke("fetch-rss", {
        body: { feed_id: feed.id, feed_url: feed.url, max_items: feed.items_per_run || 3 },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setFetchResults({ feed, ...data });
      setResultsOpen(true);
      refetch();
      toast.success(`${data.new_items} novos itens encontrados de ${data.total_found} no feed`);
    } catch (err: any) {
      toast.error("Erro ao buscar feed", { description: err.message });
    } finally {
      setFetchingId(null);
    }
  };

  const handleToggleActive = (feed: any) => {
    update.mutate({ id: feed.id, is_active: !feed.is_active } as any);
  };

  const aiModels: Record<string, Array<{ value: string; label: string }>> = {
    gemini: [
      { value: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite" },
      { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
      { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
    ],
    openai: [
      { value: "gpt-5-mini", label: "GPT-5 Mini" },
      { value: "gpt-5", label: "GPT-5" },
      { value: "gpt-5-nano", label: "GPT-5 Nano" },
    ],
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Coletor RSS</h2>
              <p className="text-muted-foreground text-sm">Gerencie suas fontes de conteúdo — {activeCount} ativos de {totalCount} feeds</p>
            </div>
            {tab === "feeds" && (
              <Button onClick={openNew} className="bg-primary text-primary-foreground rounded-xl gap-2">
                <Plus size={18} /> Novo Feed
              </Button>
            )}
          </div>

          <Tabs value={tab} onValueChange={(v) => { setTab(v); setSearchParams(v === "feeds" ? {} : { tab: v }); }}>
            <TabsList className="rounded-2xl bg-card shadow-sm h-auto p-1.5">
              <TabsTrigger value="feeds" className="rounded-xl gap-2 data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground">
                <Rss size={14} /> Feeds RSS
              </TabsTrigger>
              <TabsTrigger value="collected" className="rounded-xl gap-2 data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground">
                <FileText size={14} /> Conteúdos Coletados
              </TabsTrigger>
              <TabsTrigger value="generated" className="rounded-xl gap-2 data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground">
                <Sparkles size={14} /> Conteúdos Gerados
              </TabsTrigger>
              <TabsTrigger value="cron" className="rounded-xl gap-2 data-[state=active]:bg-secondary data-[state=active]:text-secondary-foreground">
                <Activity size={14} /> Monitor Cron
              </TabsTrigger>
            </TabsList>

            <TabsContent value="feeds" className="space-y-6 mt-6">

          <FilterBar onFiltersChange={setFilters} showCategory={false} />

          {/* Brand filter */}
          {brands.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground font-medium">Fonte:</span>
              <Badge
                variant={brandFilter === "all" ? "default" : "secondary"}
                className="cursor-pointer rounded-xl"
                onClick={() => setBrandFilter("all")}
              >
                Todas
              </Badge>
              {brands.map(brand => (
                <Badge
                  key={brand}
                  variant={brandFilter === brand ? "default" : "secondary"}
                  className="cursor-pointer rounded-xl"
                  onClick={() => setBrandFilter(brand as string)}
                >
                  {brand as string}
                </Badge>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="grid gap-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-[2rem]" />)}</div>
          ) : !filteredFeeds?.length ? (
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Rss size={48} className="text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Nenhum feed RSS encontrado</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {filteredFeeds.map(feed => (
                <Card key={feed.id} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow">
                  <CardContent className="p-5 flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-10 h-10 bg-accent rounded-2xl flex items-center justify-center shrink-0">
                        <Rss size={18} className="text-accent-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm truncate">{feed.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{feed.url}</p>
                      </div>
                      {(feed as any).source_brand && (
                        <Badge variant="outline" className="rounded-xl text-[10px] shrink-0">{(feed as any).source_brand}</Badge>
                      )}
                      <span className="text-xs bg-muted px-2 py-0.5 rounded-lg shrink-0">{feed.category}</span>
                      <span className="text-xs bg-muted px-2 py-0.5 rounded-lg shrink-0">{feed.interval}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-lg font-medium shrink-0 ${feed.mode === "auto" ? "bg-primary/20 text-primary-foreground" : "bg-muted"}`}>
                        {feed.mode === "auto" ? "Auto" : "Manual"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 ml-3 shrink-0">
                      <Switch
                        checked={feed.is_active}
                        onCheckedChange={() => handleToggleActive(feed)}
                        className="scale-75"
                      />
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => handleFetchNow(feed)}
                        disabled={fetchingId === feed.id}
                        className="rounded-xl"
                        title="Executar agora"
                      >
                        {fetchingId === feed.id ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(feed)} className="rounded-xl"><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(feed.id)} className="rounded-xl text-destructive"><Trash2 size={14} /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
            </TabsContent>

            <TabsContent value="collected" className="mt-6">
              <CollectedNewsList mode="collected" />
            </TabsContent>

            <TabsContent value="generated" className="mt-6">
              <CollectedNewsList mode="generated" />
            </TabsContent>

            <TabsContent value="cron" className="mt-6">
              <CronMonitorPanel />
            </TabsContent>
          </Tabs>
        </div>
        <Footer />
      </main>

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editItem ? "Editar Feed" : "Novo Feed"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Nome *</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>URL do Feed *</Label><Input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://..." className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Categoria</Label><Input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
              <div><Label>Fonte/Marca</Label><Input value={form.source_brand} onChange={e => setForm({ ...form, source_brand: e.target.value })} placeholder="Ex: G1, Veja" className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            </div>
            <div>
              <Label>Portal destino</Label>
              <Select value={form.portal_id} onValueChange={v => setForm({ ...form, portal_id: v })}>
                <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent className="rounded-xl">{portals?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Intervalo</Label>
                <Select value={form.interval} onValueChange={v => setForm({ ...form, interval: v })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {["15min", "30min", "60min", "2h", "6h", "12h", "24h"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Modo</Label>
                <Select value={form.mode} onValueChange={v => setForm({ ...form, mode: v })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="auto">Auto Pilot</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* AI Config */}
            <div className="pt-2 border-t border-muted/50">
              <p className="text-xs font-bold text-muted-foreground uppercase mb-3">Configuração de IA</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Provider IA</Label>
                  <Select value={form.ai_provider} onValueChange={v => setForm({ ...form, ai_provider: v, ai_model: v === "gemini" ? "gemini-2.5-flash-lite" : "gpt-5-mini" })}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="gemini">Gemini</SelectItem>
                      <SelectItem value="openai">OpenAI</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Modelo</Label>
                  <Select value={form.ai_model} onValueChange={v => setForm({ ...form, ai_model: v })}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {aiModels[form.ai_provider]?.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Status do post</Label>
                <Select value={form.post_status} onValueChange={v => setForm({ ...form, post_status: v })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="draft">Rascunho</SelectItem>
                    <SelectItem value="publish">Publicado</SelectItem>
                    <SelectItem value="pending">Pendente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Itens por execução</Label>
                <Select value={String(form.items_per_run)} onValueChange={v => setForm({ ...form, items_per_run: parseInt(v) })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {[1, 2, 3, 4, 5].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div><Label>Palavra-chave SEO</Label><Input value={form.keyword} onChange={e => setForm({ ...form, keyword: e.target.value })} placeholder="Ex: inteligência artificial" className="rounded-xl bg-muted/30 border-none mt-1" /></div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Idioma</Label>
                <Select value={form.idioma} onValueChange={v => setForm({ ...form, idioma: v })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="pt-BR">Português (BR)</SelectItem>
                    <SelectItem value="en-US">English (US)</SelectItem>
                    <SelectItem value="es-ES">Español</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>País</Label>
                <Select value={form.pais} onValueChange={v => setForm({ ...form, pais: v })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="Brasil">Brasil</SelectItem>
                    <SelectItem value="Portugal">Portugal</SelectItem>
                    <SelectItem value="Estados Unidos">Estados Unidos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Pipeline (Módulo RSS) */}
            <div className="pt-2 border-t border-muted/50 space-y-3">
              <p className="text-xs font-bold text-muted-foreground uppercase">Pipeline pós-coleta</p>
              <div>
                <Label>Reescrita</Label>
                <Select value={form.rewrite_mode} onValueChange={v => setForm({ ...form, rewrite_mode: v })}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="manual">Manual (na fila)</SelectItem>
                    <SelectItem value="auto">Automática (logo após coleta)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={form.auto_generate_image} onCheckedChange={v => setForm({ ...form, auto_generate_image: v })} />
                <Label>Gerar imagem com IA automaticamente</Label>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={form.auto_publish} onCheckedChange={v => setForm({ ...form, auto_publish: v })} />
                <Label>Publicar no WordPress automaticamente</Label>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
              <Label>Feed ativo</Label>
            </div>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending} className="w-full rounded-xl bg-secondary text-secondary-foreground h-12">
              {editItem ? "Salvar alterações" : "Criar feed"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-sm">
          <DialogHeader><DialogTitle>Confirmar exclusão</DialogTitle></DialogHeader>
          <p className="text-muted-foreground">Tem certeza que deseja excluir este feed?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1 rounded-xl">Cancelar</Button>
            <Button variant="destructive" onClick={() => { remove.mutate(deleteId!); setDeleteId(null); }} className="flex-1 rounded-xl">Excluir</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Fetch Results Dialog */}
      <Dialog open={resultsOpen} onOpenChange={setResultsOpen}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Resultado da Coleta — {fetchResults?.feed?.name}</DialogTitle>
          </DialogHeader>
          {fetchResults && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <Card className="border-none bg-muted/30 rounded-2xl">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl font-bold">{fetchResults.total_found}</p>
                    <p className="text-xs text-muted-foreground">Total no feed</p>
                  </CardContent>
                </Card>
                <Card className="border-none bg-primary/10 rounded-2xl">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl font-bold">{fetchResults.new_items}</p>
                    <p className="text-xs text-muted-foreground">Novos</p>
                  </CardContent>
                </Card>
                <Card className="border-none bg-muted/30 rounded-2xl">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl font-bold">{fetchResults.duplicates_skipped}</p>
                    <p className="text-xs text-muted-foreground">Duplicados</p>
                  </CardContent>
                </Card>
              </div>
              {fetchResults.items?.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold">Itens encontrados:</p>
                  {fetchResults.items.map((item: any, i: number) => (
                    <Card key={i} className="border-none bg-muted/20 rounded-2xl">
                      <CardContent className="p-4">
                        <p className="font-bold text-sm">{item.title}</p>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                        <a href={item.link} target="_blank" rel="noopener" className="text-xs text-primary mt-1 block truncate">{item.link}</a>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm text-center py-4">Nenhum item novo encontrado</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
