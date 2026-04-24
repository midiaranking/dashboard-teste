// Scheduler client-side: roda a cada 60s, dispara feeds cujo next_run_at venceu e estão na janela horária
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { loadSettings, runFeedCollection } from "@/lib/collector";

export function useCollectorScheduler(enabled = true) {
  const runningRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    const tick = async () => {
      if (runningRef.current) return;
      runningRef.current = true;
      try {
        const { data: feeds } = await supabase
          .from("feeds")
          .select("*")
          .eq("active", true);
        if (!feeds || feeds.length === 0) return;

        const now = new Date();
        const minutes = now.getHours() * 60 + now.getMinutes();
        const settings = await loadSettings();

        for (const feed of feeds as any[]) {
          const fromParts = (feed.active_from || "06:00:00")
            .split(":")
            .map(Number);
          const toParts = (feed.active_to || "23:59:00")
            .split(":")
            .map(Number);
          const fromMin = fromParts[0] * 60 + fromParts[1];
          const toMin = toParts[0] * 60 + toParts[1];
          if (minutes < fromMin || minutes > toMin) continue;

          const nextRun = feed.next_run_at ? new Date(feed.next_run_at) : null;
          if (nextRun && nextRun > now) continue;

          // Roda apenas um por ciclo para evitar sobrecarga
          await runFeedCollection(feed, settings);
          break;
        }
      } catch (e) {
        console.error("[Scheduler]", e);
      } finally {
        runningRef.current = false;
      }
    };

    tick();
    const id = window.setInterval(tick, 60 * 1000);
    return () => window.clearInterval(id);
  }, [enabled]);
}
