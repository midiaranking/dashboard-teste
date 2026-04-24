import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Pencil, Trash2, Rss, Plus, Sparkles, Play, Loader2, ChevronDown, ChevronRight, Search, AlertCircle, X } from "lucide-react";
import { useFeeds, useToggleFeed, useDeleteFeed, useUpsertFeed, useToggleGroup } from "@/hooks/useFeeds";
import { useSettings } from "@/hooks/useSettings";
import { useCollector } from "@/hooks/useCollector";
import { extractDomain } from "@/lib/rss";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Feed } from "@/types/maa";

interface Props {
  selectedId?: string;
  onSelect: (f: Feed) => void;
  onAdd: () => void;
  onEdit: (f: Feed) => void;
}

const SAMPLES: Array<Partial<Feed>> = [
  { name: "G1 - Tecnologia", url: "https://g1.globo.com/rss/g1/tecnologia/", source_brand: "g1", category: "Tecnologia", topic: "Tecnologia", active: false },
  { name: "BBC Brasil", url: "https://feeds.bbci.co.uk/portuguese/rss.xml", source_brand: "BBC Brasil", category: "Geral", topic: "Geral", active: false },
];

interface ProgressState {
  label: string;
  total: number;
  done: number;
  collected: number;
  skipped: number;
  errors: Array<{ feed: string; message: string }>;
  current: string;
}

export default function FeedList({ selectedId, onSelect, onAdd, onEdit }: Props) {
  const { data: feeds, isLoading } = useFeeds();
  const { data: settings } = useSettings();
  const { collectFeed } = useCollector();
  const toggle = useToggleFeed();
  const toggleGroup = useToggleGroup();
  const del = useDeleteFeed();
  const upsert = useUpsertFeed();

  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState<"brand" | "category" | "none">("brand");
  const [filterBrand, setFilterBrand] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressState | null>(null);

  const brands = useMemo(() => Array.from(new Set((feeds || []).map((f) => f.source_brand).filter(Boolean))).sort(), [feeds]);
  const categories = useMemo(() => Array.from(new Set((feeds || []).map((f) => f.category).filter(Boolean))).sort(), [feeds]);

  const filtered = useMemo(() => {
    return (feeds || []).filter((f) => {
      if (filterBrand !== "all" && f.source_brand !== filterBrand) return false;
      if (filterCategory !== "all" && f.category !== filterCategory) return false;
      if (search && !`${f.name} ${f.url} ${f.source_brand} ${f.category}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [feeds, filterBrand, filterCategory, search]);

  const groups = useMemo(() => {
    if (groupBy === "none") return [{ key: "Todos", items: filtered }];
    const map = new Map<string, Feed[]>();
    for (const f of filtered) {
      const key = (groupBy === "brand" ? f.source_brand : f.category) || "—";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(f);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([key, items]) => ({ key, items }));
  }, [filtered, groupBy]);

  const loadSamples = async () => {
    try {
      for (const s of SAMPLES) await upsert.mutateAsync(s as any);
      toast.success("Feeds de exemplo adicionados");
    } catch (e: any) {
      toast.error(e.message || "Falha");
    }
  };

  const collectBatch = async (label: string, list: Feed[], concurrency = 5) => {
    if (!settings) return toast.error("Configurações não carregadas");
    setBusy(label);
    setProgress({ label, total: list.length, done: 0, collected: 0, skipped: 0, errors: [], current: "" });
    let collected = 0;
    let skipped = 0;
    let done = 0;
    const errors: Array<{ feed: string; message: string }> = [];
    const inFlight = new Set<string>();

    let cursor = 0;
    const worker = async () => {
      while (cursor < list.length) {
        const idx = cursor++;
        const f = list[idx];
        if (!f) break;
        inFlight.add(f.name);
        setProgress((p) => p ? { ...p, current: Array.from(inFlight).slice(-1)[0] || "" } : null);
        try {
          const r = await collectFeed(f, settings, { ignoreWindow: true });
          collected += r.collected;
          skipped += r.skipped;
        } catch (e: any) {
          errors.push({ feed: f.name, message: e?.message || "erro" });
        }
        inFlight.delete(f.name);
        done++;
        setProgress((p) => p ? { ...p, done, collected, skipped, errors: [...errors] } : null);
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, () => worker()));

    setBusy(null);
    toast.success(`${label}: ${collected} novas, ${skipped} duplicadas${errors.length ? `, ${errors.length} erros` : ""}`);
    if (errors.length === 0) setTimeout(() => setProgress(null), 2000);
  };

  const collectAll = () => collectBatch("Coleta geral", filtered);
  const collectGroup = (key: string, items: Feed[]) => collectBatch(`Grupo ${key}`, items);
  const collectOne = async (f: Feed) => {
    if (!settings) return;
    setBusy(f.id);
    const r = await collectFeed(f, settings, { ignoreWindow: true });
    setBusy(null);
    toast.success(`${f.name}: ${r.collected} novas, ${r.skipped} duplicadas`);
  };

  const toggleExpanded = (k: string) => {
    const s = new Set(expanded);
    s.has(k) ? s.delete(k) : s.add(k);
    setExpanded(s);
  };

  const groupAllActive = (items: Feed[]) => items.length > 0 && items.every((i) => i.active);

  return (
    <div className="bg-card border rounded-2xl p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold flex items-center gap-2"><Rss size={18} /> Feeds RSS <span className="text-xs text-muted-foreground">({filtered.length}/{feeds?.length || 0})</span></h2>
        <div className="flex gap-1">
          <Button size="sm" variant="default" onClick={collectAll} disabled={busy !== null || !filtered.length}>
            {busy === "Coleta geral" ? <Loader2 size={14} className="animate-spin mr-1" /> : <Play size={14} className="mr-1" />}
            Coletar Geral
          </Button>
          <Button size="sm" onClick={onAdd}><Plus size={14} className="mr-1" /> Adicionar</Button>
        </div>
      </div>

      {progress && (
        <div className="mb-3 border rounded-xl p-3 bg-muted/30 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium truncate">{progress.label}</span>
            <button onClick={() => setProgress(null)} className="text-muted-foreground hover:text-foreground"><X size={12} /></button>
          </div>
          <Progress value={(progress.done / Math.max(1, progress.total)) * 100} className="h-2" />
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>{progress.done}/{progress.total} feeds</span>
            <span>✅ {progress.collected} · 🔁 {progress.skipped} · ❌ {progress.errors.length}</span>
          </div>
          {busy && progress.current && (
            <p className="text-[11px] text-muted-foreground truncate">📡 {progress.current}</p>
          )}
          {progress.errors.length > 0 && (
            <div className="max-h-24 overflow-y-auto border-t pt-2 space-y-0.5">
              {progress.errors.slice(-10).map((e, idx) => (
                <div key={idx} className="flex items-start gap-1 text-[10px] text-destructive">
                  <AlertCircle size={10} className="mt-0.5 shrink-0" />
                  <span className="truncate"><b>{e.feed}:</b> {e.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2 mb-3">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar feed..." className="pl-8 h-8 text-xs" />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <Select value={groupBy} onValueChange={(v: any) => setGroupBy(v)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="brand">Por Marca</SelectItem>
              <SelectItem value="category">Por Categoria</SelectItem>
              <SelectItem value="none">Lista plana</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterBrand} onValueChange={setFilterBrand}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Marca" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">Todas marcas</SelectItem>
              {brands.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Categoria" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">Todas categorias</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2 overflow-y-auto flex-1 pr-1">
        {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {!isLoading && feeds?.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Rss className="mx-auto mb-3 opacity-40" size={40} />
            <p className="text-sm mb-3">Nenhum feed cadastrado</p>
            <div className="flex flex-col gap-2 items-center">
              <Button size="sm" onClick={onAdd}><Plus size={14} className="mr-1" /> Adicionar primeiro feed</Button>
              <Button size="sm" variant="outline" onClick={loadSamples} disabled={upsert.isPending}>
                <Sparkles size={14} className="mr-1" /> Carregar exemplos
              </Button>
            </div>
          </div>
        )}

        {groups.map(({ key, items }) => {
          const isOpen = groupBy === "none" || expanded.has(key);
          const allActive = groupAllActive(items);
          const field = groupBy === "brand" ? "source_brand" : "category";
          return (
            <div key={key} className="border rounded-xl overflow-hidden">
              {groupBy !== "none" && (
                <div className="flex items-center justify-between px-3 py-2 bg-muted/30 gap-2">
                  <button onClick={() => toggleExpanded(key)} className="flex items-center gap-2 text-sm font-medium flex-1 min-w-0">
                    {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <span className="truncate">{key}</span>
                    <span className="text-xs text-muted-foreground">({items.length})</span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Switch
                      checked={allActive}
                      onCheckedChange={(v) => toggleGroup.mutate({ field, value: key, active: v })}
                      title={allActive ? `Desativar todos da marca ${key}` : `Ativar todos da marca ${key}`}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs px-2"
                      onClick={() => collectGroup(key, items)}
                      disabled={busy !== null}
                      title={`Coletar todos: ${key}`}
                    >
                      {busy === `Grupo ${key}` ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                    </Button>
                  </div>
                </div>
              )}
              {isOpen && (
                <div className="divide-y">
                  {items.map((f) => (
                    <div
                      key={f.id}
                      onClick={() => onSelect(f)}
                      className={cn(
                        "p-3 cursor-pointer transition",
                        selectedId === f.id ? "bg-primary/10" : "hover:bg-muted/40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-sm truncate">{f.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{extractDomain(f.url)}</p>
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", f.active ? "bg-green-500/15 text-green-600" : "bg-muted text-muted-foreground")}>
                              {f.active ? "🟢" : "⚫"}
                            </span>
                            <span className="text-[10px] text-muted-foreground">{f.interval_minutes}min · {f.items_per_run || 3} itens</span>
                          </div>
                        </div>
                        <Switch
                          checked={f.active}
                          onCheckedChange={(v) => toggle.mutate({ id: f.id, active: v })}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className="flex justify-end gap-1 mt-1">
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); collectOne(f); }} disabled={busy !== null} title="Coletar agora">
                          {busy === f.id ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
                        </Button>
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onEdit(f); }} title="Editar">
                          <Pencil size={11} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 text-destructive"
                          onClick={(e) => { e.stopPropagation(); if (confirm(`Excluir ${f.name}?`)) del.mutate(f.id); }}
                          title="Excluir"
                        >
                          <Trash2 size={11} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
