import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useBlogs, useBlogsCrud } from "@/hooks/useDatabase";
import { Rocket, Plus, Globe } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react";

const templates = [
  { name: "Portal de Notícias", desc: "Template editorial com foco em notícias" },
  { name: "Blog Corporativo", desc: "Layout limpo para empresas" },
  { name: "Magazine Digital", desc: "Estilo revista com destaque visual" },
  { name: "Tech News", desc: "Focado em tecnologia e startups" },
  { name: "Esportes", desc: "Template esportivo dinâmico" },
  { name: "Economia", desc: "Sóbrio e profissional" },
  { name: "Entretenimento", desc: "Colorido e divertido" },
  { name: "Saúde", desc: "Clean e confiável" },
  { name: "Educação", desc: "Foco em conteúdo educativo" },
  { name: "Lifestyle", desc: "Moderno e atrativo" },
];

const statusColors: Record<string, string> = { active: "bg-green-50 text-green-600", building: "bg-yellow-50 text-yellow-600", paused: "bg-muted text-muted-foreground" };

export default function EmBrevePage() {
  const { data: blogs, isLoading } = useBlogs();
  const { create } = useBlogsCrud();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", subdomain: "", primary_color: "#FFD700", secondary_color: "#1a1a1a", template: "Portal de Notícias" });

  const handleCreate = () => {
    if (!form.name) return;
    create.mutate(form as any, { onSuccess: () => setOpen(false) });
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold">Em Breve / Blog IA</h2>
              <Badge className="bg-primary text-primary-foreground">EM BREVE</Badge>
            </div>
            <Button onClick={() => setOpen(true)} className="bg-primary text-primary-foreground rounded-xl gap-2"><Plus size={18} /> Novo Blog</Button>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Templates disponíveis</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {templates.map(t => (
                <Card key={t.name} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-4">
                    <div className="aspect-video bg-gradient-to-br from-primary/20 to-secondary/20 rounded-xl mb-3 flex items-center justify-center"><Globe size={24} className="text-muted-foreground" /></div>
                    <p className="font-bold text-sm">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold mb-4">Blogs lançados</h3>
            {isLoading ? (
              <div className="grid gap-4">{[1,2].map(i => <Skeleton key={i} className="h-20 rounded-[2rem]" />)}</div>
            ) : !blogs?.length ? (
              <Card className="border-none shadow-sm bg-card rounded-[2rem]"><CardContent className="flex flex-col items-center py-12"><Rocket size={48} className="text-muted-foreground mb-4" /><p className="text-muted-foreground">Nenhum blog lançado ainda</p></CardContent></Card>
            ) : (
              <div className="grid gap-4">
                {blogs.map(b => (
                  <Card key={b.id} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow">
                    <CardContent className="p-6 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: b.primary_color || "#FFD700" }}><Globe size={22} className="text-white" /></div>
                        <div><p className="font-bold">{b.name}</p><p className="text-xs text-muted-foreground">{b.subdomain}.beecontent.com.br</p></div>
                      </div>
                      <span className={`text-xs px-3 py-1 rounded-lg font-medium ${statusColors[b.status] || "bg-muted"}`}>{b.status === "active" ? "Ativo" : b.status === "building" ? "Em construção" : "Pausado"}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
        <Footer />
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-lg">
          <DialogHeader><DialogTitle>Novo Blog</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Nome *</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="rounded-xl bg-muted/30 border-none mt-1" /></div>
            <div><Label>Subdomínio</Label><div className="flex items-center gap-2 mt-1"><Input value={form.subdomain} onChange={e => setForm({...form, subdomain: e.target.value})} className="rounded-xl bg-muted/30 border-none" /><span className="text-xs text-muted-foreground whitespace-nowrap">.beecontent.com.br</span></div></div>
            <div className="flex gap-4">
              <div className="flex-1"><Label>Cor primária</Label><div className="flex items-center gap-2 mt-1"><input type="color" value={form.primary_color} onChange={e => setForm({...form, primary_color: e.target.value})} className="w-10 h-10 rounded-lg" /><Input value={form.primary_color} onChange={e => setForm({...form, primary_color: e.target.value})} className="rounded-xl bg-muted/30 border-none" /></div></div>
              <div className="flex-1"><Label>Cor secundária</Label><div className="flex items-center gap-2 mt-1"><input type="color" value={form.secondary_color} onChange={e => setForm({...form, secondary_color: e.target.value})} className="w-10 h-10 rounded-lg" /><Input value={form.secondary_color} onChange={e => setForm({...form, secondary_color: e.target.value})} className="rounded-xl bg-muted/30 border-none" /></div></div>
            </div>
            <Button onClick={handleCreate} className="w-full rounded-xl bg-secondary text-secondary-foreground h-12 gap-2"><Rocket size={18} /> Lançar Blog</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
