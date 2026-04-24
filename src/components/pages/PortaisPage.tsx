import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePortals } from "@/hooks/useDatabase";
import { Globe, ExternalLink, TrendingUp } from "lucide-react";
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as ChartTooltip 
} from "recharts";

export default function PortaisPage() {
  const { data: portals, isLoading } = usePortals();

  if (isLoading) {
    return <div className="mt-8 flex items-center justify-center h-[60vh] text-muted-foreground">Carregando portais...</div>;
  }

  const chartData = portals?.map(p => ({ name: p.name, alcance: p.reach })) || [];

  return (
    <div className="mt-8 space-y-6">
      {/* Chart */}
      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Alcance por Portal</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical">
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={120} tick={{fontSize: 12, fontWeight: 500}} />
                <ChartTooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '12px', border: 'none' }} />
                <Bar dataKey="alcance" fill="hsl(51, 100%, 50%)" radius={[0, 10, 10, 0]} barSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Portal cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {portals?.map((portal) => (
          <Card key={portal.id} className="border-none shadow-sm bg-card rounded-[2rem] hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center">
                  <Globe size={24} className="text-accent-foreground" />
                </div>
                <Badge className={portal.status === 'active' ? 'bg-green-50 text-green-600 border-none' : 'bg-muted text-muted-foreground border-none'}>
                  {portal.status === 'active' ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
              <h3 className="text-lg font-bold">{portal.name}</h3>
              {portal.url && (
                <a href={portal.url} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground flex items-center gap-1 mt-1 hover:text-foreground transition-colors">
                  <ExternalLink size={12} /> {portal.url}
                </a>
              )}
              <div className="flex items-center gap-2 mt-4">
                <TrendingUp size={14} className="text-green-500" />
                <span className="text-2xl font-black">{(portal.reach || 0).toLocaleString()}</span>
                <span className="text-xs text-muted-foreground">alcance</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
