import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  Users,
  Building2,
  Info,
  Calendar as CalendarIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip as ChartTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Download, FileText } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  useReachData,
  useNews,
  usePortals,
  useTopCategories,
  useActivePlatformUsers,
  useWpReachByPortal,
} from "@/hooks/useDatabase";
import { useWpAggregated } from "@/hooks/useWpAggregated";
import { CountUp, GlowCard } from "@/components/motion";

const miniChartData = [
  { value: 40 }, { value: 60 }, { value: 45 }, { value: 70 }, { value: 50 },
];

const formatK = (n: number) => {
  if (!n) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toString();
};

interface MetricCardProps {
  title: string;
  value: number | string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  chartType?: "area" | "bar";
  description?: string;
  isLoading?: boolean;
  format?: "compact" | "number";
}

export function MetricCard({ title, value, icon: Icon, chartType, description, isLoading, format = "number" }: MetricCardProps) {
  const numericValue = typeof value === "number" ? value : 0;
  const isNumeric = typeof value === "number";

  return (
    <GlowCard className="rounded-[2rem] h-full">
      <Card className="border-none shadow-sm bg-card rounded-[2rem] overflow-hidden transition-shadow group h-full">
        <CardContent className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center text-accent-foreground transition-transform duration-300 group-hover:scale-105">
              <Icon size={24} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-sm text-muted-foreground font-medium">{title}</p>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info size={14} className="text-muted-foreground/50 cursor-help hover:text-primary transition-colors" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-secondary text-secondary-foreground border-none rounded-xl p-3 max-w-[200px]">
                      <p className="text-xs">{description}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <h3 className="text-2xl font-bold mt-1 tabular-nums">
                {isLoading ? (
                  <span className="text-muted-foreground/40">...</span>
                ) : isNumeric ? (
                  <CountUp value={numericValue} format={format === "compact" ? formatK : undefined} />
                ) : (
                  value
                )}
              </h3>
            </div>
          </div>
          <div className="w-20 h-12 hidden sm:block">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === "bar" ? (
                <BarChart data={miniChartData}>
                  <Bar dataKey="value" fill="hsl(51, 100%, 50%)" radius={[2, 2, 0, 0]} animationDuration={900} animationBegin={200} />
                </BarChart>
              ) : (
                <AreaChart data={miniChartData}>
                  <Area type="monotone" dataKey="value" stroke="hsl(51, 100%, 50%)" fill="hsl(54, 100%, 88%)" strokeWidth={2} animationDuration={900} animationBegin={200} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </GlowCard>
  );
}

export function ReachChartCard() {
  const [portalId, setPortalId] = useState("all");
  const { data: wp, isLoading } = useWpAggregated(portalId, 7);
  const { data: reachData } = useReachData(portalId === "all" ? undefined : portalId);

  // Prefer dados reais do WP; fallback para reach_data local
  const chartData =
    wp?.series && wp.series.length > 0
      ? wp.series.map((s) => ({ name: s.day_name, value: s.count }))
      : (reachData || []).map((r) => ({ name: r.day_name, value: r.reach_value }));

  const total = chartData.reduce((s, p) => s + (p.value || 0), 0);

  return (
    <GlowCard className="rounded-[2rem] h-full">
      <Card className="border-none shadow-sm bg-card rounded-[2rem] h-full">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="text-xl font-bold flex items-center gap-2">
              Alcance Total{" "}
              <span className="text-xs font-normal text-green-500 bg-green-50 px-2 py-0.5 rounded-full">
                {isLoading ? "Carregando…" : `${total} posts/7d`}
              </span>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Posts publicados por dia (REST API WordPress) — últimos 7 dias
            </p>
          </div>
          <PortalScopeSelect value={portalId} onChange={setPortalId} />
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} key={portalId}>
                <defs>
                  <linearGradient id="colorReach" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(51, 100%, 50%)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(51, 100%, 50%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220, 13%, 91%)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "hsl(220, 9%, 46%)" }} dy={10} />
                <YAxis hide />
                <ChartTooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }} />
                <Area type="monotone" dataKey="value" stroke="hsl(51, 100%, 50%)" strokeWidth={4} fillOpacity={1} fill="url(#colorReach)" animationDuration={900} animationEasing="ease-out" isAnimationActive />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </GlowCard>
  );
}

function PortalScopeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data: portals } = usePortals();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-7 text-xs rounded-lg border-none bg-muted/40 w-[140px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-xl">
        <SelectItem value="all">Geral</SelectItem>
        {portals?.map((p) => (
          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TopNewsCard() {
  const [portalId, setPortalId] = useState("all");
  const { data: wp, isLoading } = useWpAggregated(portalId, 30);
  const { data: newsData } = useNews(portalId === "all" ? undefined : portalId);

  // Prefer WP recent_posts; fallback para tabela news
  const wpItems = (wp?.recentPosts || []).slice(0, 4).map((p, i) => ({
    id: String(p.id),
    title: p.title,
    views: p.views,
    trend: 0,
    portal: p.portal,
    link: p.link,
    fromWp: true,
  }));
  const fallbackItems = (newsData || []).slice(0, 4).map((n) => ({
    id: n.id,
    title: n.title,
    views: n.views || 0,
    trend: Number(n.trend || 0),
    portal: (n as any).portals?.name,
    link: n.source_url,
    fromWp: false,
  }));
  const topNews = wpItems.length > 0 ? wpItems : fallbackItems;

  return (
    <GlowCard className="rounded-[2rem] h-full">
      <Card className="border-none shadow-sm bg-card rounded-[2rem] h-full">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-xl font-bold">Notícias mais lidas</CardTitle>
          <PortalScopeSelect value={portalId} onChange={setPortalId} />
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-5">
            {isLoading && <p className="text-xs text-muted-foreground">Carregando…</p>}
            {!isLoading && topNews.length === 0 && <p className="text-xs text-muted-foreground">Sem notícias.</p>}
            {topNews.map((item, i) => (
              <a
                key={item.id}
                href={item.link || "#"}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between group cursor-pointer animate-fade-up"
                style={{ animationDelay: `${i * 55}ms` }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center text-xs font-bold text-accent-foreground group-hover:bg-primary transition-colors group-hover:scale-105 transition-transform duration-200">
                    0{i + 1}
                  </div>
                  <div className="max-w-[150px]">
                    <p className="text-sm font-bold truncate underline-grow">{item.title}</p>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {item.fromWp ? item.portal : `${(item.views / 1000).toFixed(1)}k visualizações`}
                    </p>
                  </div>
                </div>
                {!item.fromWp && (
                  <span className={cn("text-[10px] font-bold px-2 py-1 rounded-lg", item.trend >= 0 ? "text-green-500 bg-green-50" : "text-red-500 bg-red-50")}>
                    {item.trend >= 0 ? "+" : ""}
                    {item.trend.toFixed(0)}%
                  </span>
                )}
              </a>
            ))}
          </div>
        </CardContent>
      </Card>
    </GlowCard>
  );
}

export function CategoriesCard() {
  const [portalId, setPortalId] = useState("all");
  const { data: wp, isLoading } = useWpAggregated(portalId, 30);
  const { data: localCategories } = useTopCategories(portalId);

  // Prefer WP categorias; fallback para tabela news
  let categories: { name: string; percent: number }[] = [];
  if (wp?.categories && wp.categories.length > 0) {
    const total = wp.categories.reduce((s, c) => s + c.count, 0) || 1;
    categories = wp.categories.slice(0, 5).map((c) => ({
      name: c.name,
      percent: Math.round((c.count / total) * 100),
    }));
  } else if (localCategories) {
    categories = localCategories.slice(0, 5).map((c) => ({ name: c.name, percent: c.percent }));
  }

  return (
    <GlowCard className="rounded-[2rem] h-full">
      <Card className="border-none shadow-sm bg-card rounded-[2rem] h-full">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-xl font-bold">Categorias mais lidas</CardTitle>
          <PortalScopeSelect value={portalId} onChange={setPortalId} />
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {isLoading && <p className="text-xs text-muted-foreground">Carregando…</p>}
          {!isLoading && categories.length === 0 && <p className="text-xs text-muted-foreground">Sem categorias.</p>}
          {categories.map((cat, i) => (
            <div
              key={cat.name}
              className="space-y-2 animate-fade-up"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="flex justify-between text-xs font-medium">
                <span>{cat.name}</span>
                <span className="text-muted-foreground tabular-nums"><CountUp value={cat.percent} duration={900} />%</span>
              </div>
              <Progress value={cat.percent} className="h-2 bg-muted transition-all duration-300 hover:h-2.5" />
            </div>
          ))}
        </CardContent>
      </Card>
    </GlowCard>
  );
}

export function PortalsCard() {
  const { data: wpReach } = useWpReachByPortal();
  const { data: portals } = usePortals();

  // Prefer dados reais do WordPress; fallback para portals.reach
  const source =
    wpReach && wpReach.length > 0
      ? wpReach
      : (portals || []).map((p) => ({ id: p.id, name: p.name, reach: p.reach || 0 }));

  const sorted = source.slice().sort((a, b) => (b.reach || 0) - (a.reach || 0)).slice(0, 6);
  const total = sorted.reduce((s, p) => s + (p.reach || 0), 0) || 1;
  const chartData = sorted.map((p) => ({
    name: p.name,
    reach: p.reach || 0,
    percent: Math.round(((p.reach || 0) / total) * 100),
  }));

  const colors = [
    "hsl(51, 100%, 50%)",
    "hsl(45, 100%, 55%)",
    "hsl(38, 95%, 55%)",
    "hsl(30, 90%, 55%)",
    "hsl(54, 100%, 70%)",
    "hsl(48, 90%, 60%)",
  ];

  return (
    <GlowCard className="rounded-[2rem] h-full">
      <Card className="border-none shadow-sm bg-card rounded-[2rem] h-full">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Alcance por portal</CardTitle>
          <p className="text-xs text-muted-foreground">Top {chartData.length} portais ordenados por alcance real</p>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={110} tick={{ fontSize: 12, fontWeight: 500 }} />
                <ChartTooltip
                  cursor={{ fill: "transparent" }}
                  contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                  formatter={(value: any, _n: any, p: any) => [`${formatK(value)} (${p.payload.percent}%)`, "Alcance"]}
                />
                <Bar
                  dataKey="reach"
                  radius={[0, 12, 12, 0]}
                  barSize={26}
                  animationDuration={900}
                  animationEasing="ease-out"
                  isAnimationActive
                >
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={colors[i % colors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </GlowCard>
  );
}

function formatUserDate(d?: string) {
  return d ? new Date(d).toLocaleString("pt-BR") : "—";
}

function exportUsersCSV(users: any[]) {
  const header = ["Nome", "Email", "Portal", "Função", "Último acesso"];
  const rows = users.map((u) => [
    u.name || "",
    u.email || "",
    u.portals?.name || "",
    u.role || "",
    formatUserDate(u.last_active_at),
  ]);
  const csv = [header, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `usuarios-ativos-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportUsersPDF(users: any[]) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("Relatório de Usuários Ativos", 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(120);
  doc.text(`Gerado em ${format(new Date(), "dd/MM/yyyy HH:mm")} · ${users.length} usuários`, 14, 25);
  autoTable(doc, {
    startY: 32,
    head: [["Nome", "Email", "Portal", "Função", "Último acesso"]],
    body: users.map((u) => [
      u.name || "",
      u.email || "",
      u.portals?.name || "",
      u.role || "",
      formatUserDate(u.last_active_at),
    ]),
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [255, 215, 0], textColor: 0 },
    alternateRowStyles: { fillColor: [248, 248, 248] },
  });
  doc.save(`usuarios-ativos-${format(new Date(), "yyyy-MM-dd")}.pdf`);
}

export function ActiveUsersCard({ activeUsers }: { activeUsers?: number }) {
  const [open, setOpen] = useState(false);
  const { data: users } = useActivePlatformUsers();
  const count = activeUsers ?? users?.length ?? 0;

  return (
    <>
      <GlowCard className="rounded-[2rem] h-full">
        <Card className="border-none shadow-sm bg-card rounded-[2rem] flex flex-col items-center justify-center p-8 text-center h-full">
          <div className="w-16 h-16 bg-accent rounded-full flex items-center justify-center mb-4 transition-transform duration-300 group-hover/glow:scale-105">
            <Users size={32} className="text-accent-foreground" />
          </div>
          <h3 className="text-xl font-bold">Usuários Ativos</h3>
          <p className="text-4xl font-black mt-2 tabular-nums">
            <CountUp value={count} />
          </p>
          <div className="flex items-center gap-1 text-green-500 text-xs font-bold mt-2">
            <TrendingUp size={14} />
            <span>em tempo real</span>
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse-soft ml-1" />
          </div>
          <Button onClick={() => setOpen(true)} className="mt-8 bg-secondary hover:bg-secondary/90 text-secondary-foreground rounded-xl w-full py-6 h-auto">
            Ver Relatório Detalhado
          </Button>
        </Card>
      </GlowCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card rounded-[2rem] border-none shadow-xl max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-6">
              <DialogTitle>Usuários Ativos ({users?.length || 0})</DialogTitle>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="rounded-xl h-8" onClick={() => exportUsersCSV(users || [])} disabled={!users?.length}>
                  <Download size={14} className="mr-1" /> CSV
                </Button>
                <Button size="sm" variant="outline" className="rounded-xl h-8" onClick={() => exportUsersPDF(users || [])} disabled={!users?.length}>
                  <FileText size={14} className="mr-1" /> PDF
                </Button>
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-2">
            {(!users || users.length === 0) && <p className="text-sm text-muted-foreground">Nenhum usuário ativo.</p>}
            {users?.map((u: any) => (
              <div key={u.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/30">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={u.avatar_url} />
                  <AvatarFallback>{u.name?.[0] || "?"}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{u.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium">{u.portals?.name || "—"}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {u.last_active_at ? new Date(u.last_active_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RegisteredPortalsCard({ totalPortals }: { totalPortals?: number }) {
  const navigate = useNavigate();
  const { data: portals } = usePortals();
  const count = totalPortals ?? portals?.length ?? 0;

  return (
    <GlowCard className="rounded-[2rem] h-full">
      <Card className="border-none shadow-sm bg-card rounded-[2rem] flex flex-col items-center justify-center p-8 text-center h-full">
        <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mb-4 transition-transform duration-300 group-hover/glow:scale-105">
          <Building2 size={32} className="text-secondary-foreground" />
        </div>
        <h3 className="text-xl font-bold">Portais Cadastrados</h3>
        <p className="text-4xl font-black mt-2 tabular-nums">
          <CountUp value={count} />
        </p>
        <p className="text-xs text-muted-foreground mt-2">Total de portais integrados</p>
        <Button onClick={() => navigate("/portais")} variant="outline" className="mt-8 border-2 border-secondary text-secondary hover:bg-secondary hover:text-secondary-foreground rounded-xl w-full py-6 h-auto transition-all">
          Gerenciar Portais
        </Button>
      </Card>
    </GlowCard>
  );
}
