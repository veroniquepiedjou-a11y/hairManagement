'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import LogoutButton from "@/components/logout-button";

type Sub = { plan_id: string; status: string; billing: string; ends_on: string | null };
type Salon = { id: string; salon_name: string; phone: string | null; subscriptions: Sub | null };
type Plan = { id: string; name: string; monthly_price: number | null; yearly_price: number | null; max_employees: number };
type Ticket = { id: string; subject: string; message: string; reply: string | null; status: string; profiles: { email: string } | null };
const STATS: Record<string, string> = { users: "Comptes", salons: "Salons", clients: "Fiches clients", appointments: "Rendez-vous", open_tickets: "Demandes ouvertes", suspended: "Salons suspendus" };

export default function AdminDashboard({ name }: { name: string }) {
  const [stats, setStats] = useState<Record<string, number>>({});
  const [salons, setSalons] = useState<Salon[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const [a, s, p, t] = await Promise.all([
      db.rpc("admin_stats"),
      db.from("professionals").select("id,salon_name,phone,subscriptions(plan_id,status,billing,ends_on)").order("salon_name"),
      db.from("plans").select("*").order("max_employees"),
      db.from("tickets").select("id,subject,message,reply,status,profiles(email)").order("status").order("created_at", { ascending: false }).limit(100),
    ]);
    const error = a.error || s.error || p.error || t.error;
    if (error) setMessage(error.message);
    setStats(a.data ?? {});
    setSalons((s.data ?? []) as unknown as Salon[]);
    setPlans(p.data ?? []);
    setTickets((t.data ?? []) as unknown as Ticket[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function update(table: string, column: string, id: string, values: Record<string, unknown>) {
    const { error } = await createClient().from(table).update(values).eq(column, id);
    setMessage(error ? error.message : "Enregistré.");
    load();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <header className="flex items-center justify-between gap-2"><h1 className="text-3xl font-bold">Administration · {name}</h1><LogoutButton /></header>
      {message && <p role="status">{message}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{Object.entries(STATS).map(([k, label]) => <div key={k} className="panel">{label}<b className="block text-3xl">{stats[k] ?? 0}</b></div>)}</div>
      <section className="panel">
        <h2 className="text-xl font-bold">Comptes professionnels et abonnements</h2>
        {salons.map(s => s.subscriptions && (
          <article key={s.id} className="space-y-2 border-b border-[#eee4df] py-3">
            <b>{s.salon_name}</b> <span className="muted">{s.phone}</span>
            <div className="grid gap-2 md:grid-cols-4">
              <select className="field" aria-label="Offre" value={s.subscriptions.plan_id} onChange={e => update("subscriptions", "salon_id", s.id, { plan_id: e.target.value })}>{plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <select className="field" aria-label="Statut" value={s.subscriptions.status} onChange={e => update("subscriptions", "salon_id", s.id, { status: e.target.value })}>{["ESSAI", "ACTIF", "SUSPENDU", "DESACTIVE"].map(v => <option key={v}>{v}</option>)}</select>
              <select className="field" aria-label="Facturation" value={s.subscriptions.billing} onChange={e => update("subscriptions", "salon_id", s.id, { billing: e.target.value })}>{["MENSUEL", "ANNUEL"].map(v => <option key={v}>{v}</option>)}</select>
              <input className="field" type="date" aria-label="Échéance" value={s.subscriptions.ends_on ?? ""} onChange={e => update("subscriptions", "salon_id", s.id, { ends_on: e.target.value || null })} />
            </div>
          </article>
        ))}
      </section>
      <section className="panel">
        <h2 className="text-xl font-bold">Offres tarifaires</h2>
        {plans.map(p => (
          <form key={p.id} className="grid gap-2 border-b border-[#eee4df] py-3 md:grid-cols-5" onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const num = (k: string) => data.get(k) === "" ? null : Number(data.get(k));
            update("plans", "id", p.id, { monthly_price: num("monthly"), yearly_price: num("yearly"), max_employees: num("max") ?? 0 });
          }}>
            <b>{p.name}</b>
            <label>Prix par mois<input className="field" name="monthly" type="number" min="0" defaultValue={p.monthly_price ?? ""} /></label>
            <label>Prix par an<input className="field" name="yearly" type="number" min="0" defaultValue={p.yearly_price ?? ""} /></label>
            <label>Employés maximum<input className="field" name="max" type="number" min="0" defaultValue={p.max_employees} /></label>
            <button className="btn">Enregistrer</button>
          </form>
        ))}
      </section>
      <section className="panel">
        <h2 className="text-xl font-bold">Réclamations et assistance</h2>
        {tickets.map(t => (
          <form key={t.id} className="space-y-2 border-b border-[#eee4df] py-3" onSubmit={e => {
            e.preventDefault();
            update("tickets", "id", t.id, { reply: String(new FormData(e.currentTarget).get("reply")), status: "RESOLU" });
          }}>
            <b>{t.subject}</b> <span className="muted">· {t.profiles?.email} · {t.status}</span>
            <p>{t.message}</p>
            <textarea className="field" name="reply" aria-label="Réponse" rows={2} required defaultValue={t.reply ?? ""} />
            <button className="btn2">Répondre et clore</button>
          </form>
        ))}
      </section>
    </main>
  );
}
