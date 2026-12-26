'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addMinutes, errorText, frDate, hhmm, isoDate, money } from "@/lib/format";
import Link from "next/link";
import Notifications from "@/components/notifications";
import LogoutButton from "@/components/logout-button";
import type { Service } from "@/lib/types";

type Salon = { id: string; salon_name: string; description: string | null; address: string | null; phone: string | null };
type Booking = { id: string; appointment_date: string; start_time: string; hairstyle_type: string; status: string; professionals: { salon_name: string } | null };

export default function ClientDashboard({ userId, name }: { userId: string; name: string }) {
  const [salons, setSalons] = useState<Salon[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [salonId, setSalonId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [style, setStyle] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [moving, setMoving] = useState({ id: "", date: "", time: "10:00" });

  const load = useCallback(async () => {
    const db = createClient();
    const [s, b] = await Promise.all([
      db.from("professionals").select("id,salon_name,description,address,phone").eq("is_active", true).order("salon_name"),
      db.from("appointments").select("id,appointment_date,start_time,hairstyle_type,status,professionals(salon_name)").eq("client_id", userId).order("appointment_date", { ascending: false }),
    ]);
    if (s.error || b.error) setMessage((s.error || b.error)!.message);
    setSalons(s.data ?? []);
    setBookings((b.data ?? []) as unknown as Booking[]);
  }, [userId]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    setServiceId(""); setServices([]);
    if (!salonId) return;
    createClient().from("services").select("*").eq("professional_id", salonId).eq("is_active", true).order("name")
      .then(({ data }) => setServices(data ?? []));
  }, [salonId]);

  const service = services.find(s => s.id === serviceId);
  const salon = salons.find(s => s.id === salonId);

  async function book(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const end = addMinutes(time, service?.duration ?? 60);
    if (!end) { setMessage("Choisissez une heure plus tôt dans la journée."); return; }
    const { error } = await createClient().from("appointments").insert({
      client_id: userId, professional_id: salonId, service_id: serviceId || null, appointment_date: date, start_time: time, end_time: end,
      hairstyle_type: service?.name ?? style, hairstyle_description: description, additional_notes: notes, status: "EN ATTENTE",
    });
    setMessage(error ? errorText(error) : "Demande envoyée au salon.");
    if (!error) load();
  }

  async function change(id: string, cancel: boolean) {
    if (cancel && !confirm("Annuler ce rendez-vous ?")) return;
    const { error } = await createClient().rpc("client_change_appointment", {
      p_id: id, p_cancel: cancel, p_date: cancel ? null : moving.date, p_time: cancel ? null : moving.time,
    });
    if (error) { setMessage(errorText(error)); return; }
    setMoving({ id: "", date: "", time: "10:00" });
    setMessage(cancel ? "Rendez-vous annulé." : "Nouvelle date envoyée au salon pour confirmation.");
    load();
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      <header className="flex items-center justify-between gap-2">
        <div><p className="muted">Espace client</p><h1 className="text-3xl font-bold">Bonjour {name || "!"}</h1></div>
        <div className="flex items-center gap-3"><Link className="underline" href="/dashboard/support">Assistance</Link><LogoutButton /></div>
      </header>
      <Notifications />
      <form className="panel space-y-3" onSubmit={book}>
        <h2 className="text-xl font-bold">Demander un rendez-vous</h2>
        <label className="block">Salon
          <select className="field" required value={salonId} onChange={e => setSalonId(e.target.value)}>
            <option value="">{salons.length ? "Sélectionner" : "Aucun salon disponible"}</option>
            {salons.map(s => <option key={s.id} value={s.id}>{s.salon_name}</option>)}
          </select>
        </label>
        {salon && <p className="muted">{[salon.description, salon.address, salon.phone].filter(Boolean).join(" · ")}</p>}
        {services.length > 0 && <label className="block">Prestation
          <select className="field" value={serviceId} onChange={e => setServiceId(e.target.value)}>
            <option value="">Autre (à préciser)</option>
            {services.map(s => <option key={s.id} value={s.id}>{s.name} · {money(s.price)} · {s.duration} min</option>)}
          </select>
        </label>}
        {!service && <label className="block">Type de coiffure<input className="field" required value={style} onChange={e => setStyle(e.target.value)} placeholder="Tresses, nattes, coupe…" /></label>}
        <div className="grid gap-3 md:grid-cols-2">
          <label>Date<input className="field" type="date" required min={isoDate()} value={date} onChange={e => setDate(e.target.value)} /></label>
          <label>Heure souhaitée<input className="field" type="time" required value={time} onChange={e => setTime(e.target.value)} /></label>
        </div>
        <label className="block">Description<textarea className="field" required rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Décrivez le résultat souhaité" /></label>
        <label className="block">Commentaires<textarea className="field" rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></label>
        <p className="muted">Votre nom et votre e-mail seront transmis au salon choisi.</p>
        <button className="btn">Envoyer la demande</button>
        {message && <p role="status">{message}</p>}
      </form>
      <section className="panel">
        <h2 className="text-xl font-bold">Mes rendez-vous</h2>
        {bookings.length === 0 && <p className="muted">Aucun rendez-vous pour le moment.</p>}
        {bookings.map(b => (
          <article key={b.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee4df] py-3">
            <p>{frDate(b.appointment_date)} à {hhmm(b.start_time)} · {b.professionals?.salon_name} · {b.hairstyle_type} · <b>{b.status}</b></p>
            {(b.status === "EN ATTENTE" || b.status === "CONFIRMÉ") && <div className="flex gap-2">
              <button className="btn2" onClick={() => setMoving({ id: b.id, date: b.appointment_date, time: hhmm(b.start_time) })}>Déplacer</button>
              <button className="btn2" onClick={() => change(b.id, true)}>Annuler</button>
            </div>}
            {moving.id === b.id && <form className="flex w-full flex-wrap gap-2" onSubmit={e => { e.preventDefault(); change(b.id, false); }}>
              <input className="field max-w-48" type="date" required min={isoDate()} aria-label="Nouvelle date" value={moving.date} onChange={e => setMoving({ ...moving, date: e.target.value })} />
              <input className="field max-w-36" type="time" required aria-label="Nouvelle heure" value={moving.time} onChange={e => setMoving({ ...moving, time: e.target.value })} />
              <button className="btn">Confirmer</button>
            </form>}
          </article>
        ))}
      </section>
    </main>
  );
}
