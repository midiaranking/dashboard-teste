import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEvents } from "@/hooks/useDatabase";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, MapPin, Clock } from "lucide-react";

const typeColors: Record<string, string> = {
  meeting: "bg-accent text-accent-foreground",
  webinar: "bg-primary text-primary-foreground",
  launch: "bg-secondary text-secondary-foreground",
  training: "bg-green-50 text-green-600",
  event: "bg-muted text-foreground",
};

const typeLabels: Record<string, string> = {
  meeting: "Reunião",
  webinar: "Webinar",
  launch: "Lançamento",
  training: "Treinamento",
  event: "Evento",
};

export default function AgendaPage() {
  const { data: events, isLoading } = useEvents();

  if (isLoading) {
    return <div className="mt-8 flex items-center justify-center h-[60vh] text-muted-foreground">Carregando agenda...</div>;
  }

  return (
    <div className="mt-8 space-y-6">
      <Card className="border-none shadow-sm bg-card rounded-[2rem]">
        <CardHeader>
          <CardTitle className="text-xl font-bold flex items-center gap-2">
            <CalendarDays size={24} /> Próximos Eventos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {events?.map((event) => (
              <div key={event.id} className="flex items-start gap-6 p-6 bg-muted/30 rounded-2xl hover:bg-muted/50 transition-colors">
                {/* Date badge */}
                <div className="flex-shrink-0 w-16 h-16 bg-primary rounded-2xl flex flex-col items-center justify-center text-primary-foreground">
                  <span className="text-xl font-black leading-none">
                    {format(new Date(event.event_date), "dd")}
                  </span>
                  <span className="text-[10px] font-bold uppercase mt-0.5">
                    {format(new Date(event.event_date), "MMM", { locale: ptBR })}
                  </span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-bold text-base">{event.title}</h3>
                    <Badge className={`${typeColors[event.event_type || 'event']} border-none text-xs`}>
                      {typeLabels[event.event_type || 'event'] || event.event_type}
                    </Badge>
                  </div>
                  {event.description && (
                    <p className="text-sm text-muted-foreground">{event.description}</p>
                  )}
                  <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      {format(new Date(event.event_date), "HH:mm")}
                    </span>
                    {event.location && (
                      <span className="flex items-center gap-1">
                        <MapPin size={12} />
                        {event.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
