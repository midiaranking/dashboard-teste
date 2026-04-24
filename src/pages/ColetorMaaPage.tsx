import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ColetorNav from "@/components/maa/ColetorNav";
import FeedsTableV2 from "@/components/maa/FeedsTableV2";
import FeedFormModalV2 from "@/components/maa/FeedFormModalV2";
import { useFeeds } from "@/hooks/useFeeds";
import { useSettings } from "@/hooks/useSettings";
import { useCollectorScheduler } from "@/hooks/useCollector";
import type { Feed } from "@/types/maa";

export default function ColetorMaaPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Feed | null>(null);

  const { data: feeds } = useFeeds();
  const { data: settings } = useSettings();
  useCollectorScheduler(feeds, settings);

  const openAdd = () => { setEditing(null); setOpen(true); };
  const openEdit = (f: Feed) => { setEditing(f); setOpen(true); };

  const total = feeds?.length || 0;
  const active = feeds?.filter((f) => f.active).length || 0;

  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-6">
          <h1 className="text-3xl font-black">Coletor RSS</h1>
          <p className="text-muted-foreground">
            {active} ativo(s) de {total} feeds cadastrados
          </p>
        </div>

        <ColetorNav />

        <div className="mt-6 space-y-6">
          <FeedsTableV2 onAdd={openAdd} onEdit={openEdit} />
        </div>

        <Footer />
        <FeedFormModalV2 open={open} onOpenChange={setOpen} feed={editing} />
      </main>
    </div>
  );
}
