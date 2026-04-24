import { useMemo, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Pencil, Trash2, Play, Loader2, Search, Rss, Globe, TrendingUp, Plus,
} from "lucide-react";
import { useFeeds, useToggleFeed, useDeleteFeed } from "@/hooks/useFeeds";
import { useSettings } from "@/hooks/useSettings";
import { useCollector } from "@/hooks/useCollector";
import { usePortals } from "@/hooks/useDatabase";
import type { Feed } from "@/types/maa";
import { extractDomain } from "@/lib/rss";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  onAdd: () => void;
  onEdit: (f: Feed) => void;
}

const TYPE_ICON = {
  rss: Rss,
  scrape: Globe,
  trends: TrendingUp,
} as const;

const TYPE_LABEL: Record<string, string> = {
  rss: "RSS",
  scrape: "Scrape",
  trends: "Trends",
};

export default function FeedsTableV2({ onAdd, onEdit }: Props) {
  const { data: feeds, isLoading } = useFeeds();
  const { data: portals } = usePortals();
  const { data: settings } = useSettings();
  const { collectFeed } = useCollector();
  const toggle = useToggleFeed();
  const del = useDeleteFeed();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [busy, setBusy] = useState<string | null>(null);

  const portalsById = useMemo(() => {
    const m = new Map<string, any>();
    (portals || []).forEach((p: any) => m.set(p.id, p));
    return m;
  }, [portals]);

  const filtered = useMemo(() => {
    return (feeds || []).filter((f: any) => {
      if (statusFilter === "active" && !f.active) return false;
      if (statusFilter === "inactive" && f.active) return false;
      if (typeFilter !== "all" && (f.source_type || "rss") !== typeFilter) return false;
      if (search && !`${f.name} ${f.url} ${f.topic} ${f.source_brand}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [feeds, search, statusFilter, typeFilter]);

  const collectOne = async (f: Feed) => {
    if (!settings) {
      toast.error("Configurações não carregadas");
      return;
    }
    setBusy(f.id);
    try {
      const r = await collectFeed(f, settings, { ignoreWindow: true });
      toast.success(`${f.name}: ${r.collected} novas, ${r.skipped} duplicadas`);
    } catch (e: any) {
      toast.error(e.message || "Falha na coleta");
    } finally {
      setBusy(null);
    }
  };

  const formatInterval = (min: number) => (min >= 60 ? `${(min / 60).toFixed(min % 60 === 0 ? 0 : 1)}h` : `${min}min`);

  const formatLastRun = (iso: string | null) => {
    if (!iso) return <span className="text-muted-foreground/60">—</span>;
    try {
      return <span title={new Date(iso).toLocaleString("pt-BR")}>{formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ptBR })}</span>;
    } catch {
      return "—";
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, URL, tópico..."
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="active">Ativos</SelectItem>
            <SelectItem value="inactive">Inativos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos tipos</SelectItem>
            <SelectItem value="rss">RSS</SelectItem>
            <SelectItem value="scrape">Scrape</SelectItem>
            <SelectItem value="trends">Trends</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={onAdd} className="gap-2">
          <Plus size={16} /> Novo Feed
        </Button>
      </div>

      {/* Tabela */}
      <div className="border rounded-2xl bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[80px]">Status</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead className="w-[110px]">Tipo</TableHead>
              <TableHead className="max-w-[260px]">URL</TableHead>
              <TableHead>Tópico</TableHead>
              <TableHead className="w-[110px]">Portais</TableHead>
              <TableHead className="w-[100px]">Intervalo</TableHead>
              <TableHead className="w-[140px]">Última Coleta</TableHead>
              <TableHead className="w-[140px] text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={9} className="text-center py-12 text-muted-foreground">Carregando...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-16">
                  <Rss className="mx-auto mb-3 text-muted-foreground/40" size={40} />
                  <p className="text-sm text-muted-foreground mb-3">Nenhum feed encontrado</p>
                  <Button size="sm" onClick={onAdd}><Plus size={14} className="mr-1" /> Adicionar primeiro feed</Button>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((f: any) => {
                const Icon = TYPE_ICON[(f.source_type as keyof typeof TYPE_ICON) || "rss"] || Rss;
                const portalCount = (f.portal_ids || []).length;
                return (
                  <TableRow key={f.id} className="group">
                    <TableCell>
                      <Switch
                        checked={f.active}
                        onCheckedChange={(v) => toggle.mutate({ id: f.id, active: v })}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-sm leading-tight">{f.name}</span>
                        {f.source_brand && (
                          <span className="text-[11px] text-muted-foreground">{f.source_brand}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1 font-normal">
                        <Icon size={11} />
                        {TYPE_LABEL[f.source_type || "rss"]}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-muted-foreground hover:text-primary truncate block"
                        title={f.url}
                      >
                        {extractDomain(f.url)}
                      </a>
                    </TableCell>
                    <TableCell>
                      {f.topic ? (
                        <Badge variant="secondary" className="font-normal">{f.topic}</Badge>
                      ) : (
                        <span className="text-muted-foreground/60 text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {portalCount === 0 ? (
                        <span className="text-xs text-destructive/70">Nenhum</span>
                      ) : portalCount === 1 ? (
                        <span className="text-xs truncate block max-w-[100px]" title={portalsById.get(f.portal_ids[0])?.name}>
                          {portalsById.get(f.portal_ids[0])?.name || "?"}
                        </span>
                      ) : (
                        <Badge variant="outline" className="font-normal">{portalCount} portais</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{formatInterval(f.interval_minutes)}</TableCell>
                    <TableCell className="text-xs">{formatLastRun(f.last_run_at)}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-0.5 opacity-60 group-hover:opacity-100 transition">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => collectOne(f)}
                          disabled={busy !== null}
                          title="Coletar agora"
                        >
                          {busy === f.id ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => onEdit(f)}
                          title="Editar"
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => {
                            if (confirm(`Excluir feed "${f.name}"?`)) del.mutate(f.id);
                          }}
                          title="Excluir"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        {filtered.length} de {feeds?.length || 0} feed(s)
      </p>
    </div>
  );
}
