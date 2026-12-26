'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, money } from "@/lib/format";
import { useSalonId } from "@/components/salon-context";
import ScheduleEditor from "@/components/schedule-editor";
import type { Employee } from "@/lib/types";

const empty = { id: "", full_name: "", phone: "", email: "", access: "COIFFEUR" };

export default function Team() {
  const salonId = useSalonId();
  const [team, setTeam] = useState<Employee[]>([]);
  const [totals, setTotals] = useState<Record<string, { count: number; total: number }>>({});
  const [form, setForm] = useState<typeof empty | null>(null);
  const [schedule, setSchedule] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const [e, v] = await Promise.all([
      db.from("employees").select("*").eq("salon_id", salonId).order("full_name"),
      db.from("visits").select("employee_id,amount_due").eq("salon_id", salonId).not("employee_id", "is", null),
    ]);
    setError(e.error?.message || v.error?.message || "");
    setTeam(e.data ?? []);
    const sums: Record<string, { count: number; total: number }> = {};
    for (const visit of v.data ?? []) {
      const s = (sums[visit.employee_id] ??= { count: 0, total: 0 });
      s.count += 1; s.total += Number(visit.amount_due);
    }
    setTotals(sums);
  }, [salonId]);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const row = { salon_id: salonId, full_name: form.full_name, phone: form.phone || null, email: form.email.trim().toLowerCase() || null, access: form.access };
    const table = createClient().from("employees");
    const { error } = form.id ? await table.update(row).eq("id", form.id) : await table.insert(row);
    if (error) { setError(errorText(error)); return; }
    setError(""); setForm(null); load();
  }

  async function toggle(member: Employee) {
    const { error } = await createClient().from("employees").update({ is_active: !member.is_active }).eq("id", member.id);
    if (error) setError(errorText(error)); else load();
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Équipe</h1>
        <button className="btn" onClick={() => setForm(empty)}>Ajouter un employé</button>
      </div>
      <p className="muted">Pour se connecter, l&apos;employé crée un compte avec l&apos;adresse e-mail saisie ici, puis la confirme.</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {form && (
        <form onSubmit={save} className="panel space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <label>Nom<input className="field" required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label>
            <label>Téléphone<input className="field" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
            <label>E-mail de connexion<input className="field" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
            <label>Droits d&apos;accès<select className="field" value={form.access} onChange={e => setForm({ ...form, access: e.target.value })}>
              <option value="COIFFEUR">Coiffeur : ses rendez-vous, les clients, les prestations réalisées</option>
              <option value="GERANT">Gérant : tout le salon sauf l&apos;équipe, les paramètres et l&apos;abonnement</option>
            </select></label>
          </div>
          <div className="flex gap-2"><button className="btn">Enregistrer</button><button type="button" className="btn2" onClick={() => setForm(null)}>Annuler</button></div>
        </form>
      )}
      {team.length === 0 && <p className="muted">Aucun employé.</p>}
      {team.map(m => (
        <article key={m.id} className="panel space-y-2">
          <b>{m.full_name}</b>
          <p className="muted">{m.access === "GERANT" ? "Gérant" : "Coiffeur"} · {m.phone || m.email || "—"} · {m.user_id ? "compte relié" : "compte non relié"}{!m.is_active && " · désactivé"}</p>
          <p>{totals[m.id]?.count ?? 0} prestation(s) réalisée(s) · {money(totals[m.id]?.total)}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn2" onClick={() => setForm({ id: m.id, full_name: m.full_name, phone: m.phone ?? "", email: m.email ?? "", access: m.access })}>Modifier</button>
            <button className="btn2" onClick={() => setSchedule(schedule === m.id ? "" : m.id)}>Horaires et repos</button>
            <button className="btn2" onClick={() => toggle(m)}>{m.is_active ? "Désactiver" : "Activer"}</button>
          </div>
          {schedule === m.id && <ScheduleEditor employeeId={m.id} />}
        </article>
      ))}
    </>
  );
}
