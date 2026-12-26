'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, frDate, hhmm, isoDate, WEEKDAYS } from "@/lib/format";
import { useSalonId } from "./salon-context";

type Slot = { id: string; day_of_week: number; start_time: string; end_time: string };
type Off = { id: string; day: string };

/** Horaires hebdomadaires et jours de repos d'une personne (null = propriétaire). */
export default function ScheduleEditor({ employeeId }: { employeeId: string | null }) {
  const salonId = useSalonId();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [daysOff, setDaysOff] = useState<Off[]>([]);
  const [day, setDay] = useState("1");
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("18:00");
  const [off, setOff] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    let a = db.from("professional_availability").select("*").eq("professional_id", salonId).order("day_of_week").order("start_time");
    a = employeeId ? a.eq("employee_id", employeeId) : a.is("employee_id", null);
    let b = db.from("days_off").select("*").eq("salon_id", salonId).gte("day", isoDate()).order("day");
    b = employeeId ? b.eq("employee_id", employeeId) : b.is("employee_id", null);
    const [x, y] = await Promise.all([a, b]);
    setError(x.error?.message || y.error?.message || "");
    setSlots(x.data ?? []);
    setDaysOff(y.data ?? []);
  }, [salonId, employeeId]);
  useEffect(() => { load(); }, [load]);

  async function run(action: PromiseLike<{ error: { message: string; code?: string } | null }>) {
    const { error } = await action;
    if (error) setError(errorText(error)); else load();
  }

  return (
    <div className="space-y-3">
      <p className="muted">Sans aucun horaire saisi, tous les créneaux sont acceptés. Dès qu&apos;un horaire existe, les jours non listés sont des jours de repos.</p>
      {slots.map(s => <p key={s.id} className="flex items-center justify-between gap-2">{WEEKDAYS[s.day_of_week]} : {hhmm(s.start_time)}–{hhmm(s.end_time)}<button className="btn2" onClick={() => run(createClient().from("professional_availability").delete().eq("id", s.id))}>Retirer</button></p>)}
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); run(createClient().from("professional_availability").insert({ professional_id: salonId, employee_id: employeeId, day_of_week: Number(day), start_time: start, end_time: end })); }}>
        <select className="field max-w-40" aria-label="Jour" value={day} onChange={e => setDay(e.target.value)}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
        <input className="field max-w-32" type="time" aria-label="Début" required value={start} onChange={e => setStart(e.target.value)} />
        <input className="field max-w-32" type="time" aria-label="Fin" required value={end} onChange={e => setEnd(e.target.value)} />
        <button className="btn">Ajouter l&apos;horaire</button>
      </form>
      <b>Jours de repos et congés</b>
      {daysOff.map(d => <p key={d.id} className="flex items-center justify-between gap-2">{frDate(d.day)}<button className="btn2" onClick={() => run(createClient().from("days_off").delete().eq("id", d.id))}>Retirer</button></p>)}
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); run(createClient().from("days_off").insert({ salon_id: salonId, employee_id: employeeId, day: off })); }}>
        <input className="field max-w-48" type="date" aria-label="Jour de repos" required min={isoDate()} value={off} onChange={e => setOff(e.target.value)} />
        <button className="btn">Ajouter le repos</button>
      </form>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
  );
}
