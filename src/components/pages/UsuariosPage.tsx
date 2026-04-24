import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { usePlatformUsers } from "@/hooks/useDatabase";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function UsuariosPage() {
  const { data: users, isLoading } = usePlatformUsers();

  if (isLoading) {
    return <div className="mt-8 flex items-center justify-center h-[60vh] text-muted-foreground">Carregando usuários...</div>;
  }

  const roleColors: Record<string, string> = {
    admin: "bg-primary text-primary-foreground",
    editor: "bg-accent text-accent-foreground",
    viewer: "bg-muted text-muted-foreground",
  };

  const activeCount = users?.filter(u => u.is_active).length || 0;
  const totalCount = users?.length || 0;

  return (
    <div className="mt-8 space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-6 text-center">
            <p className="text-4xl font-black">{totalCount}</p>
            <p className="text-sm text-muted-foreground mt-1">Total de Usuários</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-6 text-center">
            <p className="text-4xl font-black text-green-500">{activeCount}</p>
            <p className="text-sm text-muted-foreground mt-1">Ativos</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-card rounded-[2rem]">
          <CardContent className="p-6 text-center">
            <p className="text-4xl font-black text-muted-foreground">{totalCount - activeCount}</p>
            <p className="text-sm text-muted-foreground mt-1">Inativos</p>
          </CardContent>
        </Card>
      </div>

      {/* User list */}
      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Todos os Usuários</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {users?.map((user) => (
              <div key={user.id} className="flex items-center justify-between py-4 border-b border-border last:border-0">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={user.avatar_url || undefined} />
                      <AvatarFallback className="bg-accent text-accent-foreground text-sm font-bold">
                        {user.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-card ${user.is_active ? 'bg-green-500' : 'bg-muted-foreground'}`} />
                  </div>
                  <div>
                    <p className="font-bold text-sm">{user.name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {(user as any).portals?.name || 'Sem portal'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={`${roleColors[user.role || 'viewer']} border-none text-xs`}>
                    {user.role}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {user.last_active_at 
                      ? formatDistanceToNow(new Date(user.last_active_at), { addSuffix: true, locale: ptBR })
                      : 'Nunca'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
