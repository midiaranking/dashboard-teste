import {
  LayoutDashboard,
  Palette,
  PenTool,
  ImagePlus,
  Sparkles,
  Rss,
  Video,
  TrendingUp,
  Link2,
  Scissors,
  Calendar,
  BarChart3,
  Globe,
  Rocket,
  Activity,
  Share2,
} from "lucide-react";
import type { MenuEntry } from "./types";

export const menuItems: MenuEntry[] = [
  { id: "/", icon: LayoutDashboard, label: "Dashboard" },
  {
    id: "estudio-group",
    icon: Palette,
    label: "Estúdio Criativo",
    hubPath: "/estudio-criativo",
    children: [
      { id: "/publicar-noticia", icon: PenTool, label: "Novo Conteúdo", description: "Crie e publique uma nova notícia." },
      { id: "/estudio", icon: Palette, label: "Máscara de Publicação", description: "Configure templates visuais." },
      { id: "/gerador-imagens", icon: ImagePlus, label: "Gerador de Imagem", description: "Gere imagens com IA." },
      { id: "/noticias-ia", icon: Sparkles, label: "Melhorar Textos com IA", description: "Refine textos automaticamente." },
    ],
  },
  {
    id: "coletor-group",
    icon: Rss,
    label: "MAA News",
    hubPath: "/coletor",
    children: [
      { id: "/coletor", icon: BarChart3, label: "Dashboard", description: "Visão geral das coletas." },
      { id: "/coletor/feeds", icon: Rss, label: "Coletor", description: "Gerencie feeds RSS e colete agora." },
      { id: "/coletor/noticias", icon: Activity, label: "Notícias", description: "Notícias coletadas." },
      { id: "/coletor/configuracoes", icon: Scissors, label: "Configurações", description: "Chaves de API e prompt IA." },
    ],
  },
  { id: "/automacao-social", icon: Video, label: "Coletor de Vídeos" },
  {
    id: "social-group",
    icon: Share2,
    label: "Redes Sociais",
    hubPath: "/redes-sociais",
    children: [
      { id: "/calendario-posts", icon: Calendar, label: "Calendário de Posts", description: "Agende e visualize posts." },
    ],
  },
  { id: "/metricas", icon: BarChart3, label: "Métricas por Portal" },
  { id: "/portais", icon: Globe, label: "Portais / WordPress" },
  { id: "/em-breve", icon: Rocket, label: "Em Breve / Blog IA" },
];
