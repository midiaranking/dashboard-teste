import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ArrowLeft } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setIsLoading(false);
    if (error) {
      toast.error("Erro", { description: error.message });
    } else {
      setSent(true);
      toast.success("Email enviado!", { description: "Verifique sua caixa de entrada." });
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="w-full max-w-md border-none shadow-xl bg-card rounded-[2rem]">
        <CardContent className="p-10">
          <button onClick={() => navigate("/login")} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
            <ArrowLeft size={16} /> Voltar ao login
          </button>
          <h1 className="text-2xl font-bold mb-2">Recuperar senha</h1>
          <p className="text-muted-foreground text-sm mb-6">Enviaremos um link de recuperação para seu email.</p>
          {sent ? (
            <div className="text-center py-8">
              <p className="text-foreground font-medium">Email enviado com sucesso!</p>
              <p className="text-muted-foreground text-sm mt-2">Verifique sua caixa de entrada e siga as instruções.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input id="email" type="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required className="rounded-xl h-12 bg-muted/30 border-none" />
              </div>
              <Button type="submit" disabled={isLoading} className="w-full h-12 rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/90">
                {isLoading ? <Loader2 className="animate-spin" size={20} /> : "Enviar link de recuperação"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
