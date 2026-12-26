'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addDays, errorText, frDate, hhmm, isoDate, parseDate } from "@/lib/format";
import { useSalonId } from "@/components/salon-context";
import VisitForm from "@/components/visit-form";
import AppointmentForm from "./appointment-form";
import type { Appointment, Client, Employee, Service } from "@/lib/types";

type View = "jour" | "semaine" | "mois";

/** Jours affichés : la semaine commence le lundi, le mois est complété par semaines entières. */
function visibleDays(view: View, anchor: string) {
  if (view === "jour") return [anchor];
  const monday = (value: string) => addDays(value, -((parseDate(value).getDay() + 6) % 7));
  if (view === "semaine") return Array.from({ length: 7 }, (_, i) => addDays(monday(anchor), i));
  const first = monday(`${anchor.slice(0, 8)}01`);
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export default function Agenda() {
  const salonId = useSalonId();
  const [view, setView] = useState<View>("jour");
  const [anchor, setAnchor] = useState(isoDate);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [editing, setEditing] = useState<Appointment | "new" | null>(null);
  const [closing, setClosing] = useState<Appointment | null>(null);
  const [message, setMessage] = useState("");

  const days = visibleDays(view, anchor);
  const from = days[0];
  const to = days[days.length - 1];

  const load = useCallback(async () => {
    const db = createClient();
    const [a, c, s, t] = await Promise.all([
      db.from("appointments").select("id,appointment_date,start_time,end_time,status,salon_client_id,service_id,employee_id,hairstyle_type,hairstyle_description,additional_notes,clients(full_name,phone)")
        .eq("professional_id", salonId).gte("appointment_date", from).lte("appointment_date", to).order("appointment_date").order("start_time"),
      db.from("clients").select("*").order("full_name"),
      db.from("services").select("*").eq("professional_id", salonId).eq("is_active", true).order("name"),
      db.from("employees").select("*").eq("salon_id", salonId).eq("is_active", true).order("full_name"),
    ]);
    setEmployees(t.data ?? []);
    const error = a.error || c.error || s.error;
    if (error) setMessage(error.message);
    setAppointments((a.data ?? []) as unknown as Appointment[]);
    setClients(c.data ?? []);
    setServices(s.data ?? []);
  }, [salonId, from, to]);
  useEffect(() => { load(); }, [load]);

  async function setStatus(id: string, status: string) {
    if ((status === "ANNULÉ" || status === "REFUSÉ") && !confirm("Confirmer ?")) return;
    const { error } = await createClient().from("appointments").update({ status }).eq("id", id);
    setMessage(error ? errorText(error) : "Statut mis à jour.");
    load();
  }

  function move(step: number) {
    if (view === "mois") {
      const d = parseDate(anchor);
      setAnchor(isoDate(new Date(d.getFullYear(), d.getMonth() + step, 1, 12)));
    } else setAnchor(addDays(anchor, step * (view === "semaine" ? 7 : 1)));
  }

  const close = () => { setEditing(null); setClosing(null); };
  const saved = () => { close(); setMessage("Enregistré."); load(); };
  const title = view === "mois" ? frDate(anchor, { month: "long", year: "numeric" })
    : view === "semaine" ? `${frDate(from)} – ${frDate(to)}`
    : frDate(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Agenda</h1>
        <button className="btn" onClick={() => { close(); setEditing("new"); }}>Nouveau rendez-vous</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(["jour", "semaine", "mois"] as View[]).map(v => <button key={v} className={view === v ? "btn" : "btn2"} onClick={() => setView(v)}>{v}</button>)}
        <button className="btn2" aria-label="Période précédente" onClick={() => move(-1)}>←</button>
        <button className="btn2" onClick={() => setAnchor(isoDate())}>Aujourd&apos;hui</button>
        <button className="btn2" aria-label="Période suivante" onClick={() => move(1)}>→</button>
        <b className="capitalize">{title}</b>
      </div>
      {message && <p role="status">{message}</p>}
      {editing && <AppointmentForm key={editing === "new" ? "new" : editing.id} appointment={editing === "new" ? undefined : editing} date={anchor} clients={clients} services={services} employees={employees} busySlots={appointments} onDate={setAnchor} onSaved={saved} onCancel={close} />}
      {closing?.salon_client_id && <VisitForm key={closing.id} clientId={closing.salon_client_id} services={services} onDone={saved} onCancel={close}
        appointment={{ id: closing.id, date: closing.appointment_date > isoDate() ? isoDate() : closing.appointment_date, serviceId: closing.service_id, label: closing.hairstyle_type }} />}

      {view === "mois" ? (
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map(d => <b key={d}>{d}</b>)}
          {days.map(day => {
            const count = appointments.filter(a => a.appointment_date === day && a.status !== "ANNULÉ" && a.status !== "REFUSÉ").length;
            return (
              <button key={day} className={`min-h-16 rounded-lg border border-[#eee4df] bg-white p-1 ${day.slice(0, 7) !== anchor.slice(0, 7) ? "opacity-40" : ""}`} onClick={() => { setAnchor(day); setView("jour"); }}>
                {parseDate(day).getDate()}
                {count > 0 && <span className="mx-auto mt-1 block w-6 rounded-full bg-[#7b3f56] text-white">{count}</span>}
              </button>
            );
          })}
        </div>
      ) : days.map(day => {
        const list = appointments.filter(a => a.appointment_date === day);
        return (
          <section key={day} className="panel">
            <h2 className="font-bold capitalize">{frDate(day, { weekday: "long", day: "numeric", month: "long" })}</h2>
            {list.length === 0 && <p className="muted">Aucun rendez-vous.</p>}
            {list.map(a => (
              <article key={a.id} className="border-b border-[#eee4df] py-3">
                <b>{hhmm(a.start_time)}–{hhmm(a.end_time)} · {a.clients?.full_name ?? "Client"} · {a.hairstyle_type}</b>
                <p className="muted">{[employees.find(e => e.id === a.employee_id)?.full_name, a.clients?.phone, a.hairstyle_description, a.additional_notes, a.status].filter(Boolean).join(" · ")}</p>
                {(a.status === "EN ATTENTE" || a.status === "CONFIRMÉ") && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {a.status === "EN ATTENTE" && <>
                      <button className="btn" onClick={() => setStatus(a.id, "CONFIRMÉ")}>Accepter</button>
                      <button className="btn2" onClick={() => setStatus(a.id, "REFUSÉ")}>Refuser</button>
                    </>}
                    {a.status === "CONFIRMÉ" && <button className="btn" onClick={() => { close(); setClosing(a); }}>Terminer et encaisser</button>}
                    <button className="btn2" onClick={() => { close(); setAnchor(a.appointment_date); setEditing(a); }}>Modifier</button>
                    <button className="btn2" onClick={() => setStatus(a.id, "ANNULÉ")}>Annuler</button>
                  </div>
                )}
              </article>
            ))}
          </section>
        );
      })}
    </>
  );
}
