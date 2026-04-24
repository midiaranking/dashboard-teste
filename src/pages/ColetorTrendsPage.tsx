import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, Search, RefreshCw, ExternalLink, Flame } from "lucide-react";

const mockTrends = [
  { id: "1", topic: "Inteligência Artificial no Brasil", volume: "125K", change: "+340%", source: "Google Trends", category: "Tecnologia" },
  { id: "2", topic: "Reforma Tributária 2026", volume: "98K", change: "+120%", source: "Google Trends", category: "Política" },
  { id: "3", topic: "Copa do Mundo Feminina", volume: "87K", change: "+250%", source: "Twitter/X", category: "Esportes" },
  { id: "4", topic: "Novo iPhone 18", volume: "76K", change: "+180%", source: "Google Trends", category: "Tecnologia" },
  { id: "5", topic: "Eleições Municipais", volume: "65K", change: "+90%", source: "Twitter/X", category: "Política" },
  { id: "6", topic: "Black Friday Antecipada", volume: "54K", change: "+200%", source: "Google Trends", category: "Economia" },
];

export default function ColetorTrendsPage() {
  const [region, setRegion] = useState("BR");
  const [category, setCategory] = useState("all");
  const [isLoading, setIsLoading] = useState(false);

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Coletor de Trends</h2>
              <p className="text-muted-foreground text-sm">Monitore os assuntos mais populares em tempo real</p>
            </div>
            <Button className="rounded-xl bg-primary text-primary-foreground gap-2">
              <RefreshCw size={16} /> Atualizar Trends
            </Button>
          </div>

          <Card className="border-none shadow-sm bg-card rounded-[2rem]">
            <CardContent className="p-6 flex gap-4 items-end">
              <div className="flex-1">
                <Label>Região</Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="BR">Brasil</SelectItem>
                    <SelectItem value="US">Estados Unidos</SelectItem>
                    <SelectItem value="PT">Portugal</SelectItem>
                    <SelectItem value="GLOBAL">Global</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label>Categoria</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="rounded-xl bg-muted/30 border-none mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="tecnologia">Tecnologia</SelectItem>
                    <SelectItem value="politica">Política</SelectItem>
                    <SelectItem value="esportes">Esportes</SelectItem>
                    <SelectItem value="economia">Economia</SelectItem>
                    <SelectItem value="entretenimento">Entretenimento</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label>Buscar tópico</Label>
                <Input placeholder="Pesquisar trends..." className="rounded-xl bg-muted/30 border-none mt-1" />
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mockTrends
              .filter(t => category === "all" || t.category.toLowerCase() === category)
              .map((trend, i) => (
              <Card key={trend.id} className="border-none shadow-sm bg-card rounded-[2rem] overflow-hidden hover:shadow-md transition-shadow">
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Flame size={16} className="text-primary" />
                      </div>
                      <span className="text-xs text-muted-foreground font-medium">#{i + 1}</span>
                    </div>
                    <span className="text-xs font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded-full">{trend.change}</span>
                  </div>
                  <h3 className="font-bold text-sm leading-tight">{trend.topic}</h3>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{trend.volume} buscas</span>
                    <span className="bg-muted px-2 py-0.5 rounded-full">{trend.category}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Fonte: {trend.source}</span>
                    <Button variant="ghost" size="sm" className="h-7 rounded-lg gap-1 text-xs">
                      <ExternalLink size={12} /> Criar notícia
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}
