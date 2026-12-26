'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, money } from "@/lib/format";
import { useIsManager, useSalonId } from "@/components/salon-context";
import type { Service } from "@/lib/types";

const CATEGORIES = ["Coupe", "Brushing", "Tresses", "Nattes", "Perruque", "Coloration", "Soins", "Défrisage", "Barbe", "Autre"];
const empty = { id: "", name: "", description: "", price: "", duration: "60", category: "Autre", is_active: true };

export default function Services() {
  const salonId = useSalonId();
  const isManager = useIsManager();
  const [services, setServices] = useState<Service[]>([]);
  const [form, setForm] = useState<typeof empty | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("services").select("*").eq("professional_id", salonId).order("category").order("name");
    if (error) setError(error.message); else setServices(data ?? []);
  }, [salonId]);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const { id, ...fields } = form;
    const row = { ...fields, professional_id: salonId, price: Number(form.price), duration: Number(form.duration) };
    const table = createClient().from("services");
    const { error } = id ? await table.update(row).eq("id", id) : await table.insert(row);
    if (error) { setError(errorText(error)); return; }
    setError(""); setForm(null); load();
  }

  async function toggle(s: Service) {
    const { error } = await createClient().from("services").update({ is_active: !s.is_active }).eq("id", s.id);
    if (error) setError(errorText(error)); else load();
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Prestations et tarifs</h1>
        {isManager && <button className="btn" onClick={() => setForm(empty)}>Ajouter une prestation</button>}
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {form && (
        <form onSubmit={save} className="panel space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <label>Nom<input className="field" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
            <label>Catégorie<select className="field" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Prix<input className="field" type="number" min="0" required value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
            <label>Durée en minutes<input className="field" type="number" min="5" max="720" step="5" required value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} /></label>
          </div>
          <label className="block">Description<textarea className="field" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
          <div className="flex gap-2"><button className="btn">Enregistrer</button><button type="button" className="btn2" onClick={() => setForm(null)}>Annuler</button></div>
        </form>
      )}
      <section className="panel">
        {services.length === 0 && <p className="muted">Votre catalogue est vide.</p>}
        {services.map(s => (
          <article key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee4df] py-3">
            <div><b>{s.name}</b><p className="muted">{s.category} · {money(s.price)} · {s.duration} min{!s.is_active && " · inactive"}</p>{s.description && <p>{s.description}</p>}</div>
            {isManager && <div className="flex gap-2">
              <button className="btn2" onClick={() => setForm({ id: s.id, name: s.name, description: s.description ?? "", price: String(s.price ?? ""), duration: String(s.duration), category: s.category, is_active: s.is_active })}>Modifier</button>
              <button className="btn2" onClick={() => toggle(s)}>{s.is_active ? "Désactiver" : "Activer"}</button>
            </div>}
          </article>
        ))}
      </section>
    </>
  );
}
