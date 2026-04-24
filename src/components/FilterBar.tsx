import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X } from "lucide-react";
import { usePortals } from "@/hooks/useDatabase";

interface FilterBarProps {
  onFiltersChange: (filters: FilterState) => void;
  showStatus?: boolean;
  showCategory?: boolean;
  showPortal?: boolean;
  categories?: string[];
}

export interface FilterState {
  search: string;
  status: string;
  category: string;
  portal: string;
}

export default function FilterBar({ onFiltersChange, showStatus = true, showCategory = false, showPortal = true, categories = [] }: FilterBarProps) {
  const [filters, setFilters] = useState<FilterState>({ search: "", status: "all", category: "all", portal: "all" });
  const { data: portals } = usePortals();

  const debounceRef = useCallback(() => {
    const timer = setTimeout(() => onFiltersChange(filters), 300);
    return () => clearTimeout(timer);
  }, [filters, onFiltersChange]);

  useEffect(() => {
    const cleanup = debounceRef();
    return cleanup;
  }, [debounceRef]);

  const updateFilter = (key: keyof FilterState, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    const cleared = { search: "", status: "all", category: "all", portal: "all" };
    setFilters(cleared);
    onFiltersChange(cleared);
  };

  const hasActiveFilters = filters.search || filters.status !== "all" || filters.category !== "all" || filters.portal !== "all";

  return (
    <div className="bg-card rounded-[2rem] shadow-sm p-4 flex flex-wrap gap-3 items-center">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
        <Input
          placeholder="Buscar..."
          value={filters.search}
          onChange={(e) => updateFilter("search", e.target.value)}
          className="pl-9 bg-muted/30 border-none rounded-xl h-10"
        />
      </div>
      {showStatus && (
        <Select value={filters.status} onValueChange={(v) => updateFilter("status", v)}>
          <SelectTrigger className="w-[140px] rounded-xl border-none bg-muted/30 h-10">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="active">Ativo</SelectItem>
            <SelectItem value="inactive">Inativo</SelectItem>
          </SelectContent>
        </Select>
      )}
      {showCategory && categories.length > 0 && (
        <Select value={filters.category} onValueChange={(v) => updateFilter("category", v)}>
          <SelectTrigger className="w-[160px] rounded-xl border-none bg-muted/30 h-10">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">Todas</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      {showPortal && (
        <Select value={filters.portal} onValueChange={(v) => updateFilter("portal", v)}>
          <SelectTrigger className="w-[160px] rounded-xl border-none bg-muted/30 h-10">
            <SelectValue placeholder="Portal" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">Todos portais</SelectItem>
            {portals?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      {hasActiveFilters && (
        <Button variant="ghost" size="sm" onClick={clearFilters} className="rounded-xl text-muted-foreground hover:text-foreground">
          <X size={16} className="mr-1" /> Limpar
        </Button>
      )}
    </div>
  );
}
