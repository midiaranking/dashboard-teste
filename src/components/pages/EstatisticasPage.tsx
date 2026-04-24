import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMetrics, useCategories } from "@/hooks/useDatabase";
import { Progress } from "@/components/ui/progress";
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip as ChartTooltip, BarChart, Bar, PieChart, Pie, Cell
} from "recharts";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";

const COLORS = ["hsl(51, 100%, 50%)", "hsl(0, 0%, 0%)", "hsl(220, 13%, 91%)", "hsl(54, 100%, 88%)", "hsl(220, 9%, 46%)", "hsl(0, 84%, 60%)"];

export default function EstatisticasPage() {
  const { data: metrics, isLoading: metricsLoading } = useMetrics();
  const { data: categories, isLoading: catLoading } = useCategories();

  const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const reachChartData = metrics?.map(m => ({
    name: dayNames[new Date(m.date).getDay()],
    alcance: m.total_reach || 0,
    noticias: m.news_published || 0,
    usuarios: m.active_users || 0,
  })) || [];

  const latestMetric = metrics?.[metrics.length - 1];
  const previousMetric = metrics?.[metrics.length - 2];
  
  const calcTrend = (current: number | null, previous: number | null) => {
    if (!current || !previous || previous === 0) return 0;
    return ((current - previous) / previous * 100);
  };

  const pieData = categories?.map(c => ({ name: c.name, value: c.read_percent || 0 })) || [];

  if (metricsLoading || catLoading) {
    return <div className="mt-8 flex items-center justify-center h-[60vh] text-muted-foreground">Carregando estatísticas...</div>;
  }

  return (
    <div className="mt-8 space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "Alcance Médio Diário", value: metrics ? Math.round((metrics.reduce((a, m) => a + (m.total_reach || 0), 0)) / metrics.length).toLocaleString() : "0", trend: calcTrend(latestMetric?.total_reach, previousMetric?.total_reach) },
          { label: "Média de Notícias/Dia", value: metrics ? Math.round((metrics.reduce((a, m) => a + (m.news_published || 0), 0)) / metrics.length).toString() : "0", trend: calcTrend(latestMetric?.news_published, previousMetric?.news_published) },
          { label: "Pico de Usuários", value: metrics ? Math.max(...metrics.map(m => m.active_users || 0)).toLocaleString() : "0", trend: calcTrend(latestMetric?.active_users, previousMetric?.active_users) },
        ].map((item, i) => (
          <Card key={i} className="border-none shadow-sm bg-card rounded-[2rem]">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground">{item.label}</p>
              <div className="flex items-center gap-3 mt-2">
                <p className="text-3xl font-black">{item.value}</p>
                <span className={`text-xs font-bold flex items-center gap-1 px-2 py-1 rounded-lg ${item.trend >= 0 ? 'text-green-500 bg-green-50' : 'text-red-500 bg-red-50'}`}>
                  {item.trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {item.trend >= 0 ? '+' : ''}{item.trend.toFixed(1)}%
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardHeader><CardTitle className="text-xl font-bold">Alcance ao Longo do Tempo</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={reachChartData}>
                  <defs>
                    <linearGradient id="colorAlcance" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(51, 100%, 50%)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(51, 100%, 50%)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220, 13%, 91%)" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                  <YAxis hide />
                  <ChartTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                  <Area type="monotone" dataKey="alcance" stroke="hsl(51, 100%, 50%)" strokeWidth={3} fillOpacity={1} fill="url(#colorAlcance)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardHeader><CardTitle className="text-xl font-bold">Notícias Publicadas por Dia</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reachChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220, 13%, 91%)" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                  <YAxis hide />
                  <ChartTooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                  <Bar dataKey="noticias" fill="hsl(51, 100%, 50%)" radius={[10, 10, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardHeader><CardTitle className="text-xl font-bold">Distribuição por Categoria</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <ChartTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardHeader><CardTitle className="text-xl font-bold">Usuários Ativos por Dia</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={reachChartData}>
                  <defs>
                    <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(0, 0%, 0%)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="hsl(0, 0%, 0%)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(220, 13%, 91%)" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                  <YAxis hide />
                  <ChartTooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                  <Area type="monotone" dataKey="usuarios" stroke="hsl(0, 0%, 0%)" strokeWidth={3} fillOpacity={1} fill="url(#colorUsers)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
