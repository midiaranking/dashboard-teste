import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  MetricCard,
  ReachChartCard,
  TopNewsCard,
  CategoriesCard,
  PortalsCard,
  ActiveUsersCard,
  RegisteredPortalsCard,
} from "@/components/DashboardCards";
import { Globe, Newspaper, Users, Building2 } from "lucide-react";
import { useMetricsReal } from "@/hooks/useDatabase";
import { StaggerContainer, StaggerItem } from "@/components/motion";

export default function Index() {
  const { data: m, isLoading } = useMetricsReal();

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <StaggerContainer className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StaggerItem>
            <MetricCard
              title="Alcance Total"
              value={m?.totalReach || 0}
              isLoading={isLoading}
              format="compact"
              icon={Globe}
              chartType="area"
              description="Soma do alcance configurado em todos os portais cadastrados."
            />
          </StaggerItem>
          <StaggerItem>
            <MetricCard
              title="Notícias Publicadas"
              value={m?.newsPublished || 0}
              isLoading={isLoading}
              icon={Newspaper}
              chartType="bar"
              description="Total de notícias armazenadas na plataforma."
            />
          </StaggerItem>
          <StaggerItem>
            <MetricCard
              title="Usuários Ativos"
              value={m?.activeUsers || 0}
              isLoading={isLoading}
              icon={Users}
              chartType="area"
              description="Usuários com status ativo na plataforma."
            />
          </StaggerItem>
          <StaggerItem>
            <MetricCard
              title="Portais"
              value={m?.totalPortals || 0}
              isLoading={isLoading}
              icon={Building2}
              chartType="bar"
              description="Número de portais cadastrados na plataforma."
            />
          </StaggerItem>
          <StaggerItem className="col-span-1 lg:col-span-2">
            <ReachChartCard />
          </StaggerItem>
          <StaggerItem>
            <TopNewsCard />
          </StaggerItem>
          <StaggerItem>
            <CategoriesCard />
          </StaggerItem>
          <StaggerItem className="col-span-1 lg:col-span-2">
            <PortalsCard />
          </StaggerItem>
          <StaggerItem>
            <ActiveUsersCard activeUsers={m?.activeUsers} />
          </StaggerItem>
          <StaggerItem>
            <RegisteredPortalsCard totalPortals={m?.totalPortals} />
          </StaggerItem>
        </StaggerContainer>
        <Footer />
      </main>
    </div>
  );
}
