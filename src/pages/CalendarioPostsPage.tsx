import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState, useMemo } from "react";
import { useSocialPosts, useSocialPostsCrud, usePortals } from "@/hooks/useDatabase";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Calendar as CalendarIcon, Facebook, Instagram, Linkedin, Twitter, Music2, Trash2, RefreshCw, ExternalLink, CheckCircle2, Clock, XCircle, Loader2, List, LayoutGrid } from "lucide-react";
import { Calendar, dateFnsLocalizer, Views, View } from "react-big-calendar";
import withDragAndDrop from "react-big-calendar/lib/addons/dragAndDrop";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";

const DnDCalendar: any = withDragAndDrop(Calendar as any);

const ICONS: Record<string, any> = { facebook: Facebook, instagram: Instagram, linkedin: Linkedin, x: Twitter, tiktok: Music2 };

// HSL semantic colors per network
const NETWORK_COLORS: Record<string, { bg: string; fg: string }> = {
  facebook: { bg: "hsl(221 83% 53%)", fg: "hsl(0 0% 100%)" },
  instagram: { bg: "hsl(330 81% 60%)", fg: "hsl(0 0% 100%)" },
  linkedin: { bg: "hsl(201 100% 35%)", fg: "hsl(0 0% 100%)" },
  x: { bg: "hsl(0 0% 9%)", fg: "hsl(0 0% 100%)" },
  tiktok: { bg: "hsl(348 83% 47%)", fg: "hsl(0 0% 100%)" },
};

const STATUS_LABEL: Record<number, { label: string; color: string; icon: any }> = {
  0: { label: "Agendado", color: "bg-blue-500/10 text-blue-600", icon: Clock },
  1: { label: "Processando", color: "bg-yellow-500/10 text-yellow-600", icon: Loader2 },
  4: { label: "Publicado", color: "bg-green-500/10 text-green-600", icon: CheckCircle2 },
  5: { label: "Falhou", color: "bg-destructive/10 text-destructive", icon: XCircle },
};

const locales = { "pt-BR": ptBR };
const localizer = dateFnsLocalizer({ format, parse, startOfWeek: () => startOfWeek(new Date(), { locale: ptBR }), getDay, locales });

const messages = {
  allDay: "Dia inteiro", previous: "Anterior", next: "Próximo", today: "Hoje",
  month: "Mês", week: "Semana", day: "Dia", agenda: "Agenda",
  date: "Data", time: "Hora", event: "Post", noEventsInRange: "Nenhum post neste período.",
  showMore: (n: number) => `+ ${n} mais`,
};

export default function CalendarioPostsPage() {
  const [portalId, setPortalId] = useState<string>("all");
  const { data: portals } = usePortals();
  const { data: posts, isLoading, refetch } = useSocialPosts(portalId === "all" ? undefined : portalId);
  const { remove } = useSocialPostsCrud();
  const [filter, setFilter] = useState<"all" | "scheduled" | "published" | "failed">("all");
  const [view, setView] = useState<View>(Views.MONTH);
  const [date, setDate] = useState(new Date());
  const [mode, setMode] = useState<"calendar" | "list">("calendar");
  const [selected, setSelected] = useState<any>(null);

  const filtered = (posts || []).filter((p: any) => {
    if (filter === "scheduled") return p.status === 0 || p.status === 1;
    if (filter === "published") return p.status === 4;
    if (filter === "failed") return p.status === 5;
    return true;
  });

  const events = useMemo(() => filtered.map((p: any) => {
    const start = new Date(p.scheduled_at);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    return {
      id: p.id,
      title: p.data?.caption || "(sem legenda)",
      start, end,
      resource: p,
    };
  }), [filtered]);

  const eventStyleGetter = (event: any) => {
    const network = event.resource?.social_network || "facebook";
    const c = NETWORK_COLORS[network] || NETWORK_COLORS.facebook;
    const isFailed = event.resource?.status === 5;
    return {
      style: {
        backgroundColor: c.bg,
        color: c.fg,
        border: isFailed ? "2px solid hsl(var(--destructive))" : "none",
        borderRadius: "8px",
        padding: "2px 6px",
        fontSize: "12px",
        opacity: event.resource?.status === 4 ? 0.85 : 1,
      },
    };
  };

  const retry = async (id: string) => {
    try {
      await supabase.from("social_posts").update({ status: 1, result: null }).eq("id", id);
      const { error } = await supabase.functions.invoke("social-publish", { body: { post_id: id } });
      if (error) throw error;
      toast.success("Republicando...");
      refetch();
      setSelected(null);
    } catch (e: any) {
      toast.error("Erro", { description: e.message });
    }
  };

  const handleDelete = (id: string) => {
    if (confirm("Remover post?")) { remove.mutate(id); setSelected(null); }
  };

  const reschedule = async ({ event, start }: { event: any; start: Date }) => {
    const post = event.resource;
    if (post.status === 4) { toast.error("Post já publicado não pode ser reagendado"); return; }
    if (post.status === 1) { toast.error("Post em processamento"); return; }
    const { error } = await supabase.from("social_posts").update({ scheduled_at: new Date(start).toISOString() }).eq("id", post.id);
    if (error) { toast.error("Erro ao reagendar", { description: error.message }); return; }
    toast.success(`Reagendado para ${new Date(start).toLocaleString("pt-BR")}`);
    refetch();
  };

  const Icon = selected ? (ICONS[selected.social_network] || Facebook) : Facebook;
  const st = selected ? (STATUS_LABEL[selected.status] || STATUS_LABEL[0]) : null;
  const StIcon = st?.icon;

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-black">Redes Sociais</h1>
              <p className="text-muted-foreground">Posts agendados, publicados e falhos em todas as redes sociais</p>
            </div>
            <div className="flex gap-2 items-center">
              <select
                value={portalId}
                onChange={(e) => setPortalId(e.target.value)}
                className="bg-card border border-border rounded-xl px-3 py-1.5 text-sm h-9"
              >
                <option value="all">Todos os portais</option>
                {portals?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Button variant={mode === "calendar" ? "default" : "outline"} size="sm" className="rounded-xl" onClick={() => setMode("calendar")}>
                <LayoutGrid size={14} className="mr-1.5" /> Calendário
              </Button>
              <Button variant={mode === "list" ? "default" : "outline"} size="sm" className="rounded-xl" onClick={() => setMode("list")}>
                <List size={14} className="mr-1.5" /> Lista
              </Button>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap items-center justify-between">
            <div className="flex gap-2 flex-wrap">
              {[
                { v: "all", label: "Todos" },
                { v: "scheduled", label: "Agendados" },
                { v: "published", label: "Publicados" },
                { v: "failed", label: "Falhas" },
              ].map((f) => (
                <Button key={f.v} variant={filter === f.v ? "default" : "outline"} size="sm" className="rounded-xl" onClick={() => setFilter(f.v as any)}>
                  {f.label}
                </Button>
              ))}
            </div>
            <div className="flex gap-3 flex-wrap items-center text-xs">
              {Object.entries(NETWORK_COLORS).map(([net, c]) => {
                const NetIcon = ICONS[net];
                return (
                  <div key={net} className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full" style={{ background: c.bg }} />
                    <NetIcon size={12} className="text-muted-foreground" />
                    <span className="capitalize text-muted-foreground">{net}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
          ) : mode === "calendar" ? (
            <Card className="border-none shadow-sm bg-card rounded-[2rem] overflow-hidden">
              <CardContent className="p-4">
                <div className="rbc-wrapper" style={{ height: 700 }}>
                  <DnDCalendar
                    localizer={localizer}
                    events={events}
                    startAccessor="start"
                    endAccessor="end"
                    view={view}
                    onView={setView}
                    date={date}
                    onNavigate={setDate}
                    views={[Views.MONTH, Views.WEEK, Views.DAY, Views.AGENDA]}
                    messages={messages}
                    culture="pt-BR"
                    eventPropGetter={eventStyleGetter}
                    onSelectEvent={(e: any) => setSelected(e.resource)}
                    onEventDrop={reschedule}
                    onEventResize={reschedule}
                    resizable
                    draggableAccessor={(e: any) => e.resource?.status !== 4 && e.resource?.status !== 1}
                    popup
                  />
                </div>
              </CardContent>
            </Card>
          ) : !filtered.length ? (
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="flex flex-col items-center py-16">
                <CalendarIcon size={48} className="text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Nenhuma publicação encontrada</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {filtered.map((p: any) => {
                const I = ICONS[p.social_network] || Facebook;
                const s = STATUS_LABEL[p.status] || STATUS_LABEL[0];
                const SI = s.icon;
                const c = NETWORK_COLORS[p.social_network] || NETWORK_COLORS.facebook;
                return (
                  <Card key={p.id} className="border-none shadow-sm bg-card rounded-2xl">
                    <CardContent className="p-4 flex items-center gap-3">
                      <span className="w-1 h-10 rounded-full shrink-0" style={{ background: c.bg }} />
                      <div className="relative shrink-0">
                        {p.social_accounts?.avatar ? (
                          <img src={p.social_accounts.avatar} className="w-10 h-10 rounded-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center"><I size={18} /></div>
                        )}
                        <I size={14} className="absolute -bottom-1 -right-1 bg-card rounded-full p-0.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{p.data?.caption || "(sem legenda)"}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.social_accounts?.name} · {p.portals?.name} · {new Date(p.scheduled_at).toLocaleString("pt-BR")}
                        </p>
                      </div>
                      <Badge variant="secondary" className={`gap-1 ${s.color}`}>
                        <SI size={12} className={p.status === 1 ? "animate-spin" : ""} /> {s.label}
                      </Badge>
                      {p.status === 4 && p.result?.url && (
                        <Button variant="ghost" size="sm" asChild className="rounded-xl">
                          <a href={p.result.url} target="_blank" rel="noopener"><ExternalLink size={14} /></a>
                        </Button>
                      )}
                      {p.status === 5 && (
                        <Button variant="ghost" size="sm" onClick={() => retry(p.id)} className="rounded-xl">
                          <RefreshCw size={14} />
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(p.id)} className="rounded-xl text-destructive">
                        <Trash2 size={14} />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
          <DialogContent className="rounded-[2rem]">
            {selected && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Icon size={18} /> Detalhes da publicação
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    {selected.social_accounts?.avatar ? (
                      <img src={selected.social_accounts.avatar} className="w-12 h-12 rounded-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center"><Icon size={20} /></div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{selected.social_accounts?.name}</p>
                      <p className="text-xs text-muted-foreground">{selected.portals?.name}</p>
                    </div>
                    {st && StIcon && (
                      <Badge variant="secondary" className={`gap-1 ${st.color}`}>
                        <StIcon size={12} className={selected.status === 1 ? "animate-spin" : ""} /> {st.label}
                      </Badge>
                    )}
                  </div>
                  <div className="text-sm whitespace-pre-wrap bg-muted/40 rounded-2xl p-4">
                    {selected.data?.caption || "(sem legenda)"}
                  </div>
                  {selected.data?.medias?.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {selected.data.medias.slice(0, 4).map((m: string, i: number) => (
                        <img key={i} src={m} className="w-20 h-20 rounded-xl object-cover" />
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Agendado para: {new Date(selected.scheduled_at).toLocaleString("pt-BR")}
                  </p>
                  {selected.result?.message && (
                    <div className="text-xs bg-muted/40 rounded-xl p-3 break-words">{selected.result.message}</div>
                  )}
                  <div className="flex gap-2 justify-end">
                    {selected.status === 4 && selected.result?.url && (
                      <Button variant="outline" asChild className="rounded-xl">
                        <a href={selected.result.url} target="_blank" rel="noopener"><ExternalLink size={14} className="mr-1.5" />Abrir</a>
                      </Button>
                    )}
                    {selected.status === 5 && (
                      <Button variant="outline" onClick={() => retry(selected.id)} className="rounded-xl">
                        <RefreshCw size={14} className="mr-1.5" /> Republicar
                      </Button>
                    )}
                    <Button variant="destructive" onClick={() => handleDelete(selected.id)} className="rounded-xl">
                      <Trash2 size={14} className="mr-1.5" /> Remover
                    </Button>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        <Footer />
      </main>
    </div>
  );
}
