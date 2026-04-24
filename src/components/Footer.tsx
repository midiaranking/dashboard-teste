import { Instagram, Facebook, Linkedin, Twitter, Youtube } from "lucide-react";

const navLinks = [
  { label: "Dashboard", href: "/" },
  { label: "Portais", href: "/portais" },
  { label: "Feeds RSS", href: "/feeds" },
  { label: "Automações", href: "/noticias-ia" },
  { label: "Configurações", href: "/configuracoes" },
  { label: "Suporte", href: "#" },
];

const socialLinks = [
  { icon: Instagram, href: "https://instagram.com" },
  { icon: Facebook, href: "https://facebook.com" },
  { icon: Linkedin, href: "https://linkedin.com" },
  { icon: Twitter, href: "https://x.com" },
  { icon: Youtube, href: "https://youtube.com" },
];

export default function Footer() {
  return (
    <footer className="mt-8 bg-card rounded-[2rem] shadow-sm border-t border-border p-8">
      <div className="flex flex-col lg:flex-row gap-8 justify-between items-start">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
            <div className="grid grid-cols-3 gap-0.5 rotate-45">
              {[...Array(9)].map((_, i) => (
                <div key={i} className="w-1 h-1 bg-primary-foreground rounded-full" />
              ))}
            </div>
          </div>
          <span className="font-bold text-foreground">Bee Content</span>
        </div>

        <nav className="flex flex-wrap gap-4">
          {navLinks.map((link) => (
            <a key={link.label} href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex gap-3">
          {socialLinks.map(({ icon: Icon, href }) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="w-9 h-9 bg-muted rounded-xl flex items-center justify-center text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-all">
              <Icon size={16} />
            </a>
          ))}
        </div>
      </div>

      <div className="mt-6 pt-6 border-t border-border flex flex-col sm:flex-row justify-between gap-2 text-xs text-muted-foreground">
        <div>
          <p>Rua Exemplo, 123 - São Paulo/SP - CEP 00000-000</p>
          <p>CNPJ: 00.000.000/0000-00</p>
        </div>
        <p>© 2026 Bee Content. Todos os direitos reservados.</p>
      </div>
    </footer>
  );
}

export function WhatsAppButton() {
  return (
    <a
      href="https://wa.me/5511999999999"
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 w-14 h-14 rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform z-[9999]"
      style={{ backgroundColor: "#25D366" }}
      aria-label="WhatsApp"
    >
      <svg viewBox="0 0 24 24" width="28" height="28" fill="white">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    </a>
  );
}
