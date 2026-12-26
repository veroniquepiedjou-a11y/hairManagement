'use client';
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Ticket = { id: string; subject: string; message: string; reply: string | null; status: string };

export default function Support() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [info, setInfo] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const { data } = await db.from("tickets").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    setTickets(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from("tickets").insert({ subject, message });
    if (error) { setInfo(error.message); return; }
    setSubject(""); setMessage(""); setInfo("Demande envoyée."); load();
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <Link className="underline" href="/dashboard">← Retour</Link>
      <form onSubmit={send} className="panel space-y-3">
        <h1 className="text-2xl font-bold">Assistance et réclamations</h1>
        <label className="block">Sujet<input className="field" required maxLength={200} value={subject} onChange={e => setSubject(e.target.value)} /></label>
        <label className="block">Message<textarea className="field" required rows={4} maxLength={4000} value={message} onChange={e => setMessage(e.target.value)} /></label>
        <button className="btn">Envoyer</button>
        {info && <p role="status">{info}</p>}
      </form>
      {tickets.map(t => <article key={t.id} className="panel"><b>{t.subject}</b> <span className="muted">· {t.status}</span><p>{t.message}</p>{t.reply && <p className="mt-2">Réponse : {t.reply}</p>}</article>)}
    </main>
  );
}
