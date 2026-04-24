import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import FilterBar, { FilterState } from "@/components/FilterBar";
import { usePlatformUsers, usePlatformUsersCrud, usePortals } from "@/hooks/useDatabase";
import { Users, Plus, Pencil, Trash2 } from "lucide-react";

interface UsersManagerProps {
  showHeader?: boolean;
  title?: string;
  subtitle?: string;
}

export default function UsersManager({ showHeader = true, title = "Usuários", subtitle = "Gerencie os usuários da plataforma" }: UsersManagerProps) {
  const { data: users, isLoading } = usePlatformUsers();
  const { data: portals } = usePortals();
  const { create, update, remove } = usePlatformUsersCrud();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>({ search: "", status: "all", category: "all", portal: "all" });
  const [form, setForm] = useState({ name: "", email: "", role: "editor", portal_id: "", is_active: true });

  const filtered = users?.filter((u) => {
    if (filters.search && !u.name.toLowerCase().includes(filters.search.toLowerCase()) && !u.email.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.status === "active" && !u.is_active) return false;
    if (filters.status === "inactive" && u.is_active) return false;
    if (filters.portal !== "all" && u.portal_id !== filters.portal) return false;
    return true;
  });

  const handleSave = () => {
    if (!form.name || !form.email) return;
    if (editItem) {
      update.mutate({ id: editItem.id, ...form } as any, { onSuccess: () => { setOpen(false); setEditItem(null); } });
    } else {
      create.mutate(form as any, { onSuccess: () => setOpen(false) });
    }
  };

  const openEdit = (item: any) => {
    setEditItem(item);
    setForm({ name: item.name, email: item.email, role: item.role || "editor", portal_id: item.portal_id || "", is_active: item.is_active });
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        {showHeader ? (
          <div>
            <h2 className="text-2xl font-bold">{title}</h2>
            <p className="text-muted-foreground text-sm">{subtitle}</p>
          </div>
        ) : <div />}
        <Button onClick={() => { setEditItem(null); setForm({ name: "", email: "", role: "editor", portal_id: "", is_active: true }); setOpen(true); }} className="bg-primary text-primary-foreground rounded-xl gap-2"><Plus size={18} /> Novo Usuário</Button>
      </div>

      <FilterBar onFiltersChange={setFilters} />

      {isLoading ? (
        <div className="grid gap-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-[2rem]" />)}</div>
      ) : !filtered?.length ? (
        <Card className="border-none shadow-sm bg-card rounded-[2rem]"><CardContent className="flex flex-col items-center py-16"><Users size={48} className="text-muted-foreground mb-4" /><p className="text-muted-foreground">Nenhum usuário cadastrado</p></CardContent></Card>
      ) : (
        <div className="grid gap-4">
          {filtered.map((u) => (
            <Card key={u.id} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow">
              <CardContent className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-accent">
                      {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center font-bold text-accent-foreground">{u.name.charAt(0)}</div>}
                    </div>
                    <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-card ${u.is_active ? "bg-green-500" : "bg-muted-foreground"}`} />
                  </div>
                  <div>
                    <p className="font-bold">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </div>
                <span className="text-xs bg-muted px-3 py-1 rounded-lg capitalize">{u.role}</span>
                <span className="text-xs text-muted-foreground ml-4">{(u as any).portals?.name || "—"}</span>
                <div className="flex gap-2 ml-4">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(u)} className="rounded-xl"><Pencil size={16} /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleteId(u.id)} className="rounded-xl text-destructive"><Trash2 size={16} /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-lg">
          <DialogHeader><DialogTitle>{editItem ? "Editar Usuário" : "Novo Usuário"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Nome *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>Email *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>Role</Label><Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}><SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="master">Master</SelectItem><SelectItem value="admin">Admin</SelectItem><SelectItem value="editor">Editor</SelectItem><SelectItem value="viewer">Viewer</SelectItem></SelectContent></Select></div>
            <div><Label>Portal vinculado</Label><Select value={form.portal_id} onValueChange={(v) => setForm({ ...form, portal_id: v })}><SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent className="rounded-xl">{portals?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
            <Button onClick={handleSave} className="w-full rounded-xl bg-secondary text-secondary-foreground h-12">{editItem ? "Salvar" : "Criar usuário"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-sm">
          <DialogHeader><DialogTitle>Confirmar exclusão</DialogTitle></DialogHeader>
          <p className="text-muted-foreground">Tem certeza que deseja excluir este usuário?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1 rounded-xl">Cancelar</Button>
            <Button variant="destructive" onClick={() => { remove.mutate(deleteId!); setDeleteId(null); }} className="flex-1 rounded-xl">Excluir</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
