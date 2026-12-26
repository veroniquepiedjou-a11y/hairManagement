'use client';
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, isoDate, METHODS } from "@/lib/format";
import type { Service } from "@/lib/types";

type Props = {
  clientId: string; services: Service[]; onDone: () => void; onCancel: () => void;
  appointment?: { id: string; date: string; serviceId: string | null; label: string };
};

export default function VisitForm({ clientId, services, onDone, onCancel, appointment }: Props) {
  const initial = services.find(s => s.id === appointment?.serviceId);
  const [serviceId, setServiceId] = useState(initial?.id ?? "");
  const [label, setLabel] = useState(initial?.name ?? appointment?.label ?? "");
  const [date, setDate] = useState(appointment?.date ?? isoDate());
  const [due, setDue] = useState(String(initial?.price ?? ""));
  const [paid, setPaid] = useState(String(initial?.price ?? ""));
  const [method, setMethod] = useState("ESPECES");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseService(id: string) {
    setServiceId(id);
    const s = services.find(x => x.id === id);
    if (s) { setLabel(s.name); setDue(String(s.price ?? "")); setPaid(String(s.price ?? "")); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (Number(paid) > Number(due)) { setError("Le montant payé dépasse le montant à payer."); return; }
    setBusy(true);
    const { error } = await createClient().rpc("record_visit", {
      p_client: clientId, p_label: label, p_date: date, p_due: Number(due), p_paid: Number(paid || 0),
      p_method: method, p_comment: comment, p_service: serviceId || null, p_appointment: appointment?.id ?? null,
    });
    setBusy(false);
    if (error) setError(errorText(error)); else onDone();
  }

  return (
    <form onSubmit={save} className="panel space-y-3">
      <h2 className="text-xl font-bold">{appointment ? "Terminer et encaisser" : "Enregistrer une prestation"}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Prestation du catalogue
          <select className="field" value={serviceId} onChange={e => chooseService(e.target.value)}>
            <option value="">Autre (saisie libre)</option>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Intitulé<input className="field" required value={label} onChange={e => setLabel(e.target.value)} /></label>
        <label>Date<input className="field" type="date" required max={isoDate()} value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>Mode de paiement
          <select className="field" value={method} onChange={e => setMethod(e.target.value)}>
            {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Montant à payer<input className="field" type="number" min="0" required value={due} onChange={e => setDue(e.target.value)} /></label>
        <label>Montant payé<input className="field" type="number" min="0" value={paid} onChange={e => setPaid(e.target.value)} /></label>
      </div>
      <label className="block">Commentaire<textarea className="field" rows={2} value={comment} onChange={e => setComment(e.target.value)} /></label>
      <div className="flex gap-2">
        <button className="btn" disabled={busy}>Enregistrer</button>
        <button type="button" className="btn2" onClick={onCancel}>Fermer</button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
  );
}
