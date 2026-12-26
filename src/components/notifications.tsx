'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Notification = { id: string; message: string; read_at: string | null; created_at: string };

export default function Notifications({ all = false }: { all?: boolean }) {
  const [items, setItems] = useState<Notification[]>([]);
  const load = useCallback(async () => {
    let query = createClient().from("notifications").select("*").order("created_at", { ascending: false }).limit(50);
    if (!all) query = query.is("read_at", null);
    const { data } = await query;
    setItems(data ?? []);
  }, [all]);
  useEffect(() => { load(); }, [load]);

  async function markRead() {
    await createClient().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    load();
  }

  if (!items.length) return all ? <p className="muted">Aucune notification.</p> : null;
  return (
    <section className="panel">
      <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">Notifications</h2><button className="btn2" onClick={markRead}>Tout marquer comme lu</button></div>
      {items.map(n => <p key={n.id} className={`border-b border-[#eee4df] py-2 ${n.read_at ? "muted" : "font-bold"}`}>{n.message}</p>)}
    </section>
  );
}
