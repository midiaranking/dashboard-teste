import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Download, Loader2, Image as ImageIcon, Upload } from "lucide-react";
import { toast } from "sonner";
import { usePortals } from "@/hooks/useDatabase";

interface Props {
  defaultTitle?: string;
  defaultImageUrl?: string;
  defaultCategory?: string;
  defaultPortalId?: string;
}

const FORMATS = [
  { label: "Feed 4:5", value: "4/5", w: 1080, h: 1350 },
  { label: "Stories 9:16", value: "9/16", w: 1080, h: 1920 },
  { label: "Post 1:1", value: "1/1", w: 1080, h: 1080 },
];

export default function NewsCardComposer({
  defaultTitle = "",
  defaultImageUrl = "",
  defaultCategory = "",
  defaultPortalId = "",
}: Props) {
  const { data: portals } = usePortals();
  const [title, setTitle] = useState(defaultTitle);
  const [badge, setBadge] = useState(defaultCategory.toUpperCase() || "DESTAQUE");
  const [imageUrl, setImageUrl] = useState(defaultImageUrl);
  const [portalId, setPortalId] = useState(defaultPortalId);
  const [format, setFormat] = useState("4/5");
  const [titleSize, setTitleSize] = useState(54);
  const [badgeColor, setBadgeColor] = useState("#dc2626");
  const [titleColor, setTitleColor] = useState("#ffffff");
  const [overlay, setOverlay] = useState(0.55);
  const [exporting, setExporting] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const formatCfg = FORMATS.find((f) => f.value === format) || FORMATS[0];
  const portal = portals?.find((p: any) => p.id === portalId);

  useEffect(() => {
    if (defaultTitle) setTitle(defaultTitle);
  }, [defaultTitle]);
  useEffect(() => {
    if (defaultImageUrl) setImageUrl(defaultImageUrl);
  }, [defaultImageUrl]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageUrl(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleExport = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: formatCfg.w / cardRef.current.offsetWidth,
        skipFonts: false,
      });
      const link = document.createElement("a");
      link.download = `card-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Card exportado");
    } catch (e: any) {
      console.error(e);
      toast.error("Erro ao exportar (imagem precisa permitir CORS)");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
      {/* Preview */}
      <div className="flex justify-center bg-muted/30 rounded-lg p-4 overflow-hidden">
        <div
          ref={cardRef}
          className="relative w-full max-w-[420px] overflow-hidden bg-black shadow-2xl"
          style={{ aspectRatio: format }}
        >
          {/* Imagem de fundo */}
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              crossOrigin="anonymous"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-zinc-700 to-zinc-900 flex items-center justify-center">
              <ImageIcon size={48} className="text-white/30" />
            </div>
          )}

          {/* Overlay escuro inferior */}
          <div
            className="absolute inset-x-0 bottom-0 h-2/3"
            style={{
              background: `linear-gradient(to top, rgba(0,0,0,${overlay}) 0%, rgba(0,0,0,${overlay * 0.6}) 50%, transparent 100%)`,
            }}
          />

          {/* Logo do portal (topo esquerdo) */}
          {portal?.logo_url ? (
            <img
              src={portal.logo_url}
              alt={portal.name}
              crossOrigin="anonymous"
              className="absolute top-4 left-4 h-8 w-auto object-contain drop-shadow-lg"
            />
          ) : portal?.name ? (
            <div className="absolute top-4 left-4 text-white font-black text-lg drop-shadow-lg">
              {portal.name}
            </div>
          ) : null}

          {/* Badge (topo direito) */}
          {badge && (
            <div
              className="absolute top-4 right-4 px-3 py-1 text-white font-black text-xs tracking-wider"
              style={{ backgroundColor: badgeColor }}
            >
              {badge}
            </div>
          )}

          {/* Título (parte de baixo) */}
          {title && (
            <div className="absolute inset-x-0 bottom-0 p-5">
              <h2
                className="font-black leading-[1.1]"
                style={{
                  fontSize: `${titleSize * 0.42}px`,
                  color: titleColor,
                  textShadow: "0 2px 8px rgba(0,0,0,0.6)",
                }}
              >
                {title}
              </h2>
            </div>
          )}
        </div>
      </div>

      {/* Controles */}
      <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
        <div>
          <Label className="text-xs">Formato</Label>
          <Select value={format} onValueChange={setFormat}>
            <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
            <SelectContent>
              {FORMATS.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs">Portal (logo)</Label>
          <Select value={portalId} onValueChange={setPortalId}>
            <SelectTrigger className="h-8"><SelectValue placeholder="Sem logo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="">Sem logo</SelectItem>
              {portals?.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs">Tag (canto superior)</Label>
          <div className="flex gap-1.5">
            <Input className="h-8" value={badge} onChange={(e) => setBadge(e.target.value.toUpperCase())} />
            <Input type="color" className="h-8 w-12 p-1" value={badgeColor} onChange={(e) => setBadgeColor(e.target.value)} />
          </div>
        </div>

        <div>
          <Label className="text-xs">Título</Label>
          <Textarea rows={3} value={title} onChange={(e) => setTitle(e.target.value)} className="text-sm" />
        </div>

        <div>
          <Label className="text-xs">Tamanho do título: {titleSize}</Label>
          <Slider min={28} max={84} step={2} value={[titleSize]} onValueChange={(v) => setTitleSize(v[0])} />
        </div>

        <div>
          <Label className="text-xs">Cor do título</Label>
          <Input type="color" className="h-8 w-full p-1" value={titleColor} onChange={(e) => setTitleColor(e.target.value)} />
        </div>

        <div>
          <Label className="text-xs">Escurecer fundo: {Math.round(overlay * 100)}%</Label>
          <Slider min={0} max={1} step={0.05} value={[overlay]} onValueChange={(v) => setOverlay(v[0])} />
        </div>

        <div>
          <Label className="text-xs">Imagem</Label>
          <Input className="h-8 text-xs" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="URL da imagem" />
          <label className="mt-1.5 flex items-center justify-center gap-1.5 h-8 border border-dashed rounded-md cursor-pointer text-xs text-muted-foreground hover:bg-muted/50">
            <Upload size={12} /> Upload
            <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
          </label>
        </div>

        <Button onClick={handleExport} disabled={exporting} className="w-full gap-2">
          {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          Baixar PNG
        </Button>
      </div>
    </div>
  );
}
