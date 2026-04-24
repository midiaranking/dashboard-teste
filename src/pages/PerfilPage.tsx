import { useState, useRef } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { User, Mail, Shield, Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function PerfilPage() {
  const { user, profile } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url || null);
  const [name, setName] = useState(profile?.name || "");
  const [saving, setSaving] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Máximo 5MB"); return; }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error: updErr } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", user.id);
      if (updErr) throw updErr;
      setAvatarUrl(publicUrl);
      toast.success("Foto atualizada — recarregue para ver em todas as telas");
    } catch (err: any) {
      toast.error("Erro no upload", { description: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("profiles").update({ name }).eq("user_id", user.id);
      if (error) throw error;
      toast.success("Perfil salvo");
    } catch (e: any) {
      toast.error("Erro ao salvar", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8 space-y-6">
          <div><h2 className="text-2xl font-bold">Perfil</h2><p className="text-muted-foreground text-sm">Gerencie suas informações</p></div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="border-none shadow-sm bg-card rounded-[2rem]">
              <CardContent className="p-8 flex flex-col items-center text-center">
                <div className="relative mb-4 group">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-primary">
                    <img src={avatarUrl || "https://picsum.photos/seed/bee-user/200/200"} className="w-full h-full object-cover" alt="" />
                  </div>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
                    title="Trocar foto"
                  >
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                </div>
                <h3 className="text-xl font-bold">{profile?.name || user?.email}</h3>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <span className="mt-2 text-xs bg-primary/20 text-primary-foreground px-3 py-1 rounded-lg capitalize">{profile?.role || "viewer"}</span>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-card rounded-[2rem] lg:col-span-2">
              <CardHeader><CardTitle className="text-lg">Informações da conta</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3"><User size={18} className="text-muted-foreground" /><div className="flex-1"><Label>Nome</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl bg-muted/30 border-none mt-1" /></div></div>
                <div className="flex items-center gap-3"><Mail size={18} className="text-muted-foreground" /><div className="flex-1"><Label>Email</Label><Input defaultValue={user?.email || ""} disabled className="rounded-xl bg-muted/30 border-none mt-1" /></div></div>
                <div className="flex items-center gap-3"><Shield size={18} className="text-muted-foreground" /><div className="flex-1"><Label>Role</Label><Input defaultValue={profile?.role || "viewer"} disabled className="rounded-xl bg-muted/30 border-none mt-1" /></div></div>
                <Button onClick={handleSave} disabled={saving} className="rounded-xl bg-secondary text-secondary-foreground gap-2">
                  {saving && <Loader2 size={14} className="animate-spin" />} Salvar alterações
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
        <Footer />
      </main>
    </div>
  );
}
