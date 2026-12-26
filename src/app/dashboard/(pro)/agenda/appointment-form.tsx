'use client';
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addMinutes, errorText, hhmm, isoDate, toMinutes } from "@/lib/format";
import { useMembership } from "@/components/salon-context";
import type { Appointment, Client, Employee, Service } from "@/lib/types";

type Props = {
  appointment?: Appointment; date: string; clients: Client[]; services: Service[]; employees: Employee[]; busySlots: Appointment[];
  onDate: (date: string) => void; onSaved: () => void; onCancel: () => void;
};

export default function AppointmentForm({ appointment, date, clients, services, employees, busySlots, onDate, onSaved, onCancel }: Props) {
  const { salon_id: salonId, access, employee_id: me } = useMembership();
  const [employeeId, setEmployeeId] = useState(appointment ? appointment.employee_id ?? "" : me ?? "");
  const [clientId, setClientId] = useState(appointment?.salon_client_id ?? "");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [serviceId, setServiceId] = useState(appointment?.service_id ?? "");
  const [label, setLabel] = useState(appointment?.hairstyle_type ?? "");
  const [time, setTime] = useState(appointment ? hhmm(appointment.start_time) : "10:00");
  const [duration, setDuration] = useState(String(appointment ? toMinutes(appointment.end_time) - toMinutes(appointment.start_time) : 60));
  const [notes, setNotes] = useState(appointment?.additional_notes ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseService(id: string) {
    setServiceId(id);
    const s = services.find(x => x.id === id);
    if (s) { setLabel(s.name); setDuration(String(s.duration)); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const end = addMinutes(time, Number(duration));
    if (!end) { setError("Le rendez-vous doit se terminer avant minuit."); return; }
    setBusy(true); setError("");
    const db = createClient();
    let client = clientId;
    if (client === "new") {
      const { data, error } = await db.from("clients").insert({ salon_id: salonId, full_name: newName, phone: newPhone }).select("id").single();
      if (error) { setError(errorText(error)); setBusy(false); return; }
      client = data.id;
      setClientId(client);
    }
    const row = { appointment_date: date, start_time: time, end_time: end, service_id: serviceId || null, hairstyle_type: label, additional_notes: notes, employee_id: employeeId || null };
    const { error } = appointment
      ? await db.from("appointments").update(row).eq("id", appointment.id)
      : await db.from("appointments").insert({ ...row, professional_id: salonId, salon_client_id: client, status: "CONFIRMÉ" });
    setBusy(false);
    if (error) setError(errorText(error)); else onSaved();
  }

  const taken = busySlots.filter(a => a.appointment_date === date && a.id !== appointment?.id && (a.employee_id ?? "") === employeeId && (a.status === "CONFIRMÉ" || a.status === "EN ATTENTE"));

  return (
    <form onSubmit={save} className="panel space-y-3">
      <h2 className="text-xl font-bold">{appointment ? "Modifier le rendez-vous" : "Nouveau rendez-vous"}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {appointment
          ? <p>Client : <b>{appointment.clients?.full_name}</b></p>
          : <label>Client
              <select className="field" required value={clientId} onChange={e => setClientId(e.target.value)}>
                <option value="">Sélectionner</option>
                <option value="new">+ Nouveau client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.full_name}{c.phone ? ` · ${c.phone}` : ""}</option>)}
              </select>
            </label>}
        {clientId === "new" && <>
          <label>Nom du nouveau client<input className="field" required value={newName} onChange={e => setNewName(e.target.value)} /></label>
          <label>Téléphone<input className="field" type="tel" required value={newPhone} onChange={e => setNewPhone(e.target.value)} /></label>
        </>}
        {access !== "COIFFEUR" && employees.length > 0 && <label>Affecter à
          <select className="field" value={employeeId} onChange={e => setEmployeeId(e.target.value)}>
            <option value="">Propriétaire</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.full_name}</option>)}
          </select>
        </label>}
        <label>Prestation
          <select className="field" value={serviceId} onChange={e => chooseService(e.target.value)}>
            <option value="">Autre (saisie libre)</option>
            {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Intitulé<input className="field" required value={label} onChange={e => setLabel(e.target.value)} /></label>
        <label>Date<input className="field" type="date" required min={appointment ? undefined : isoDate()} value={date} onChange={e => e.target.value && onDate(e.target.value)} /></label>
        <label>Heure<input className="field" type="time" required value={time} onChange={e => setTime(e.target.value)} /></label>
        <label>Durée en minutes<input className="field" type="number" min="5" max="720" step="5" required value={duration} onChange={e => setDuration(e.target.value)} /></label>
      </div>
      <label className="block">Notes<textarea className="field" rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></label>
      {taken.length > 0 && <p className="muted">Déjà pris ce jour : {taken.map(a => `${hhmm(a.start_time)}–${hhmm(a.end_time)}`).join(", ")}</p>}
      <div className="flex gap-2"><button className="btn" disabled={busy}>Valider</button><button type="button" className="btn2" onClick={onCancel}>Fermer</button></div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
  );
}
