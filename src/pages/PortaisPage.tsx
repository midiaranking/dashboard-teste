import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Globe, Plus, Search, ExternalLink, CheckCircle2, XCircle, MoreVertical, Pencil, Trash2, FileText } from "lucide-react";
import { usePortalsV2, usePublicationCounts, useDeletePortal, PortalV2 } from "@/hooks/usePortals";
import { PortalFormModal } from "@/components/maa/PortalFormModal";

export default function PortaisPage() {
  const { data: portals, isLoading } = usePortalsV2();
  const { data: counts } = usePublicationCounts();
  const del = useDeletePortal();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PortalV2 | null>(null);
  const [confirmDel, setConfirmDel] = useState<PortalV2 | null>(null);

  const filtered = (portals || []).filter((p) =>
    [p.name, p.url, p.category].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
  );

  const onNew = () => { setEditing(null); setModalOpen(true); };
  const onEdit = (p: PortalV2) => { setEditing(p); setModalOpen(true); };

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <div className="flex-1 ml-64">
        <Header />
        <main className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-black">Portais</h1>
              <p className="text-muted-foreground">Gerencie portais e integrações WordPress</p>
            </div>
            <Button onClick={onNew}>
              <Plus className="w-4 h-4 mr-2" /> Novo Portal
            </Button>
          </div>

          <div className="relative mb-6 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, URL ou categoria..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {isLoading ? (
            <div className="text-center py-20 text-muted-foreground">Carregando portais...</div>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="py-20 text-center">
                <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                <p className="font-medium mb-1">Nenhum portal encontrado</p>
                <p className="text-sm text-muted-foreground mb-4">Crie seu primeiro portal para começar</p>
                <Button onClick={onNew}><Plus className="w-4 h-4 mr-2" /> Novo Portal</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((p) => {
                const wpConnected = !!(p.wp_url && p.wp_user && p.wp_app_password);
                const pubCount = counts?.[p.id] || 0;
                return (
                  <Card key={p.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
                            style={{
                              background: p.primary_color || "hsl(var(--primary))",
                              color: p.secondary_color || "hsl(var(--primary-foreground))",
                            }}
                          >
                            {p.logo_url ? (
                              <img src={p.logo_url} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <Globe className="w-6 h-6" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold truncate">{p.name}</h3>
                            {p.category && <Badge variant="outline" className="mt-0.5 text-xs">{p.category}</Badge>}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onEdit(p)}>
                              <Pencil className="w-4 h-4 mr-2" /> Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => setConfirmDel(p)}>
                              <Trash2 className="w-4 h-4 mr-2" /> Remover
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors mb-4 truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{p.url.replace(/^https?:\/\//, "")}</span>
                        </a>
                      )}

                      <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                            <FileText className="w-3 h-3" /> Publicações
                          </div>
                          <div className="text-2xl font-black">{pubCount}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">Status WP</div>
                          {wpConnected ? (
                            <div className="flex items-center gap-1 text-sm font-medium text-green-600">
                              <CheckCircle2 className="w-4 h-4" /> Conectado
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
                              <XCircle className="w-4 h-4" /> Sem credenciais
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-3 border-t">
                        <Badge
                          variant="outline"
                          className={p.active ? "text-green-600 border-green-500/30" : "text-muted-foreground"}
                        >
                          {p.active ? "Ativo" : "Inativo"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{p.type || "wordpress"}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <PortalFormModal open={modalOpen} onClose={() => setModalOpen(false)} portal={editing} />

          <AlertDialog open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover portal?</AlertDialogTitle>
                <AlertDialogDescription>
                  O portal <strong>{confirmDel?.name}</strong> será removido permanentemente. Publicações associadas não serão excluídas.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    if (confirmDel) await del.mutateAsync(confirmDel.id);
                    setConfirmDel(null);
                  }}
                >
                  Remover
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </main>
      </div>
    </div>
  );
}
