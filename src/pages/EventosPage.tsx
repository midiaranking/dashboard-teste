import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useEvents, useEventsCrud } from "@/hooks/useDatabase";
import { Calendar, Plus, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const eventTypes = ["Lançamento Portal", "Cliente Novo", "Reunião", "Feedback", "Webinar", "Treinamento"];
const typeColors: Record<string, string> = {
  "Lançamento Portal": "bg-primary/20 text-primary-foreground",
  "Cliente Novo": "bg-green-50 text-green-600",
  "Reunião": "bg-blue-50 text-blue-600",
  "Feedback": "bg-purple-50 text-purple-600",
  "Webinar": "bg-orange-50 text-orange-600",
  "Treinamento": "bg-pink-50 text-pink-600",
};

export default function EventosPage() {
  const { data: events, isLoading } = useEvents();
  const { create, update, remove } = useEventsCrud();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", event_type: "Reunião", description: "", event_date: "", location: "" });

  const handleSave = () => {
    if (!form.title || !form.event_date) return;
    if (editItem) {
      update.mutate({ id: editItem.id, ...form } as any, { onSuccess: () => { setOpen(false); setEditItem(null); } });
    } else {
      create.mutate(form as any, { onSuccess: () => setOpen(false) });
    }
  };

  const openEdit = (item: any) => {
    setEditItem(item);
    setForm({ title: item.title, event_type: item.event_type || "Reunião", description: item.description || "", event_date: item.event_date?.slice(0, 16) || "", location: item.location || "" });
    setOpen(true);
  };

  const openNew = () => {
    setEditItem(null);
    setForm({ title: "", event_type: "Reunião", description: "", event_date: "", location: "" });
    setOpen(true);
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <div><h2 className="text-2xl font-bold">Eventos</h2><p className="text-muted-foreground text-sm">Gerencie eventos e reuniões</p></div>
            <Button onClick={openNew} className="bg-primary text-primary-foreground rounded-xl gap-2"><Plus size={18} /> Novo Evento</Button>
          </div>

          {isLoading ? (
            <div className="grid gap-4">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-[2rem]" />)}</div>
          ) : !events?.length ? (
            <Card className="border-none shadow-sm bg-card rounded-[2rem]"><CardContent className="flex flex-col items-center py-16"><Calendar size={48} className="text-muted-foreground mb-4" /><p className="text-muted-foreground">Nenhum evento cadastrado</p></CardContent></Card>
          ) : (
            <div className="grid gap-4">
              {events.map(ev => (
                <Card key={ev.id} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="w-14 h-14 bg-accent rounded-2xl flex flex-col items-center justify-center">
                        <span className="text-xs text-muted-foreground">{format(new Date(ev.event_date), "MMM", { locale: ptBR })}</span>
                        <span className="text-lg font-bold">{format(new Date(ev.event_date), "dd")}</span>
                      </div>
                      <div>
                        <p className="font-bold">{ev.title}</p>
                        <p className="text-xs text-muted-foreground">{ev.location || "Sem local"} · {format(new Date(ev.event_date), "HH:mm")}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-3 py-1 rounded-lg font-medium ${typeColors[ev.event_type || ""] || "bg-muted"}`}>{ev.event_type}</span>
                    <div className="flex gap-2 ml-4">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(ev)} className="rounded-xl"><Pencil size={16} /></Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(ev.id)} className="rounded-xl text-destructive"><Trash2 size={16} /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
        <Footer />
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-lg">
          <DialogHeader><DialogTitle>{editItem ? "Editar Evento" : "Novo Evento"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Título *</Label><Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>Tipo</Label><Select value={form.event_type} onValueChange={v => setForm({...form, event_type: v})}><SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl">{eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Data e hora *</Label><Input type="datetime-local" value={form.event_date} onChange={e => setForm({...form, event_date: e.target.value})} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>Local</Label><Input value={form.location} onChange={e => setForm({...form, location: e.target.value})} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>Descrição</Label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <Button onClick={handleSave} className="w-full rounded-xl bg-secondary text-secondary-foreground h-12">{editItem ? "Salvar" : "Criar evento"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-sm">
          <DialogHeader><DialogTitle>Confirmar exclusão</DialogTitle></DialogHeader>
          <p className="text-muted-foreground">Tem certeza que deseja excluir este evento?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1 rounded-xl">Cancelar</Button>
            <Button variant="destructive" onClick={() => { remove.mutate(deleteId!); setDeleteId(null); }} className="flex-1 rounded-xl">Excluir</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
