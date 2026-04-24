import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mail, MapPin, Edit, Shield } from "lucide-react";

export default function PerfilPage() {
  return (
    <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Profile Card */}
      <Card className="border-none shadow-sm bg-card rounded-[2rem] lg:col-span-1">
        <CardContent className="p-8 flex flex-col items-center text-center">
          <Avatar className="w-24 h-24 mb-4">
            <AvatarImage src="https://picsum.photos/seed/bee-team/200/200" />
            <AvatarFallback className="bg-primary text-primary-foreground text-2xl">BE</AvatarFallback>
          </Avatar>
          <h2 className="text-2xl font-bold">Equipe Bee</h2>
          <p className="text-muted-foreground text-sm mt-1">Administrador</p>
          <Badge className="mt-3 bg-accent text-accent-foreground">Plano Premium</Badge>
          
          <div className="w-full mt-8 space-y-4 text-left">
            <div className="flex items-center gap-3 text-sm">
              <Mail size={16} className="text-muted-foreground" />
              <span>equipe@beecontent.com</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <MapPin size={16} className="text-muted-foreground" />
              <span>São Paulo, Brasil</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Shield size={16} className="text-muted-foreground" />
              <span>Acesso total à plataforma</span>
            </div>
          </div>

          <Button className="mt-8 w-full bg-secondary text-secondary-foreground hover:bg-secondary/90 rounded-xl py-6 h-auto">
            <Edit size={16} className="mr-2" /> Editar Perfil
          </Button>
        </CardContent>
      </Card>

      {/* Stats */}
      <Card className="border-none shadow-sm bg-card rounded-[2rem] lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Resumo da Conta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "Portais gerenciados", value: "42" },
              { label: "Notícias publicadas", value: "842" },
              { label: "Usuários na equipe", value: "8" },
              { label: "Dias na plataforma", value: "365" },
            ].map((item, i) => (
              <div key={i} className="bg-muted/50 rounded-2xl p-6 text-center">
                <p className="text-3xl font-black">{item.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-sm">Atividade recente</h3>
            {[
              { action: "Publicou nova notícia", time: "Há 2 horas" },
              { action: "Adicionou novo portal parceiro", time: "Há 1 dia" },
              { action: "Atualizou configurações da conta", time: "Há 3 dias" },
            ].map((item, i) => (
              <div key={i} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                <span className="text-sm">{item.action}</span>
                <span className="text-xs text-muted-foreground">{item.time}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
