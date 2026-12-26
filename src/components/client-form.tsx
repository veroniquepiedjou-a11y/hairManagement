'use client';
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, isoDate } from "@/lib/format";
import { useSalonId } from "./salon-context";
import type { Client } from "@/lib/types";

export default function ClientForm({ client, onSaved, onCancel }: { client?: Client; onSaved: () => void; onCancel: () => void }) {
  const salonId = useSalonId();
  const [form, setForm] = useState({
    full_name: client?.full_name ?? "", phone: client?.phone ?? "", email: client?.email ?? "",
    birth_date: client?.birth_date ?? "", first_visit_date: client?.first_visit_date ?? "", notes: client?.notes ?? "",
    hair_preferences: client?.hair_preferences ?? "", preferences_consent: client?.preferences_consent ?? false,
  });
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string | boolean) => setForm(f => ({ ...f, [key]: value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const row = {
      ...form, salon_id: salonId, email: form.email || null, birth_date: form.birth_date || null,
      first_visit_date: form.first_visit_date || null,
      hair_preferences: form.preferences_consent ? form.hair_preferences : null,
    };
    const table = createClient().from("clients");
    const { error } = client ? await table.update(row).eq("id", client.id) : await table.insert(row);
    if (error) setError(errorText(error)); else onSaved();
  }

  return (
    <form onSubmit={save} className="panel space-y-3">
      <h2 className="text-xl font-bold">{client ? "Modifier la fiche" : "Ajouter un client"}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Nom et prénom<input className="field" required value={form.full_name} onChange={e => set("full_name", e.target.value)} /></label>
        <label>Téléphone<input className="field" type="tel" required value={form.phone} onChange={e => set("phone", e.target.value)} /></label>
        <label>E-mail (facultatif)<input className="field" type="email" value={form.email} onChange={e => set("email", e.target.value)} /></label>
        <label>Date de naissance (facultative)<input className="field" type="date" max={isoDate()} value={form.birth_date} onChange={e => set("birth_date", e.target.value)} /></label>
        <label>Première visite<input className="field" type="date" max={isoDate()} value={form.first_visit_date} onChange={e => set("first_visit_date", e.target.value)} /></label>
      </div>
      <label className="block">Notes particulières<textarea className="field" rows={2} value={form.notes} onChange={e => set("notes", e.target.value)} /></label>
      <label className="flex gap-2"><input type="checkbox" checked={form.preferences_consent} onChange={e => set("preferences_consent", e.target.checked)} />Le client accepte que ses préférences capillaires soient conservées</label>
      {form.preferences_consent && <label className="block">Préférences et habitudes capillaires<textarea className="field" rows={2} value={form.hair_preferences} onChange={e => set("hair_preferences", e.target.value)} /></label>}
      <div className="flex gap-2">
        <button className="btn">Enregistrer</button>
        <button type="button" className="btn2" onClick={onCancel}>Annuler</button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
  );
}
