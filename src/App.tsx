import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { WhatsAppButton } from "@/components/Footer";
import { PageTransition } from "@/components/motion";
import { useCollectorScheduler } from "@/hooks/useCollectorScheduler";
import Index from "./pages/Index";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import PerfilPage from "./pages/PerfilPage";
import FeedsPage from "./pages/FeedsPage";
import NoticiasIAPage from "./pages/NoticiasIAPage";
import GeradorImagensPage from "./pages/GeradorImagensPage";
import AutomacaoSocialPage from "./pages/AutomacaoSocialPage";
import PublicarNoticiaPage from "./pages/PublicarNoticiaPage";
import EstudioPage from "./pages/EstudioPage";
import ColetorTrendsPage from "./pages/ColetorTrendsPage";
import NoticiaLinkPage from "./pages/NoticiaLinkPage";
import EventosPage from "./pages/EventosPage";
import MetricasPage from "./pages/MetricasPage";
import PortaisPage from "./pages/PortaisPage";
import UsuariosPage from "./pages/UsuariosPage";
import EmBrevePage from "./pages/EmBrevePage";
import ConfiguracoesPage from "./pages/ConfiguracoesPage";

import LabFeedPage from "./pages/LabFeedPage";
import CalendarioPostsPage from "./pages/CalendarioPostsPage";
import ModuloRssPage from "./pages/ModuloRssPage";
import GroupHubPage from "./pages/GroupHubPage";
import MaaDashboardPage from "./pages/MaaDashboardPage";
import ColetorMaaPage from "./pages/ColetorMaaPage";
import NoticiasMaaPage from "./pages/NoticiasMaaPage";
import PublicadasMaaPage from "./pages/PublicadasMaaPage";
import ConfiguracoesMaaPage from "./pages/ConfiguracoesMaaPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  useCollectorScheduler(isAuthenticated);
  if (loading) return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <PageTransition routeKey={location.pathname}>
      <Routes location={location}>
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
        <Route path="/perfil" element={<ProtectedRoute><PerfilPage /></ProtectedRoute>} />
        <Route path="/calendario-posts" element={<ProtectedRoute><CalendarioPostsPage /></ProtectedRoute>} />
        <Route path="/feeds" element={<ProtectedRoute><FeedsPage /></ProtectedRoute>} />
        <Route path="/noticias-ia" element={<ProtectedRoute><NoticiasIAPage /></ProtectedRoute>} />
        <Route path="/gerador-imagens" element={<ProtectedRoute><GeradorImagensPage /></ProtectedRoute>} />
        <Route path="/automacao-social" element={<ProtectedRoute><AutomacaoSocialPage /></ProtectedRoute>} />
        <Route path="/publicar-noticia" element={<ProtectedRoute><PublicarNoticiaPage /></ProtectedRoute>} />
        <Route path="/estudio" element={<ProtectedRoute><EstudioPage /></ProtectedRoute>} />
        <Route path="/coletor-trends" element={<ProtectedRoute><ColetorTrendsPage /></ProtectedRoute>} />
        <Route path="/noticia-link" element={<ProtectedRoute><NoticiaLinkPage /></ProtectedRoute>} />
        <Route path="/eventos" element={<ProtectedRoute><EventosPage /></ProtectedRoute>} />
        <Route path="/metricas" element={<ProtectedRoute><MetricasPage /></ProtectedRoute>} />
        <Route path="/portais" element={<ProtectedRoute><PortaisPage /></ProtectedRoute>} />
        <Route path="/usuarios" element={<ProtectedRoute><UsuariosPage /></ProtectedRoute>} />
        <Route path="/em-breve" element={<ProtectedRoute><EmBrevePage /></ProtectedRoute>} />
        <Route path="/configuracoes" element={<ProtectedRoute><ConfiguracoesPage /></ProtectedRoute>} />
        <Route path="/cron-monitor" element={<Navigate to="/feeds?tab=cron" replace />} />
        <Route path="/labfeed" element={<ProtectedRoute><LabFeedPage /></ProtectedRoute>} />
        <Route path="/modulo-rss" element={<ProtectedRoute><ModuloRssPage /></ProtectedRoute>} />
        <Route path="/estudio-criativo" element={<ProtectedRoute><GroupHubPage groupId="estudio-group" /></ProtectedRoute>} />
        <Route path="/coletor" element={<ProtectedRoute><MaaDashboardPage /></ProtectedRoute>} />
        <Route path="/coletor/feeds" element={<ProtectedRoute><ColetorMaaPage /></ProtectedRoute>} />
        <Route path="/coletor/noticias" element={<ProtectedRoute><NoticiasMaaPage /></ProtectedRoute>} />
        <Route path="/coletor/publicadas" element={<ProtectedRoute><PublicadasMaaPage /></ProtectedRoute>} />
        <Route path="/coletor/configuracoes" element={<ProtectedRoute><ConfiguracoesMaaPage /></ProtectedRoute>} />
        <Route path="/redes-sociais" element={<ProtectedRoute><GroupHubPage groupId="social-group" /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PageTransition>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <WhatsAppButton />
          <AnimatedRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
