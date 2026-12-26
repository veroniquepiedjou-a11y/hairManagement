'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addDays, frDate, hhmm, intlPhone, isoDate } from "@/lib/format";
import { useSalonId } from "@/components/salon-context";

type Row = { id: string; appointment_date: string; start_time: string; hairstyle_type: string; status: string; reminder_sent_at: string | null; clients: { full_name: string; phone: string | null; email: string | null } | null };

export default function Reminders() {
  const salonId = useSalonId();
  const [rows, setRows] = useState<Row[]>([]);
  const [salonName, setSalonName] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const [a, s] = await Promise.all([
      db.from("appointments").select("id,appointment_date,start_time,hairstyle_type,status,reminder_sent_at,clients(full_name,phone,email)")
        .eq("professional_id", salonId).eq("status", "CONFIRMÉ").gte("appointment_date", isoDate()).lte("appointment_date", addDays(isoDate(), 2)).order("appointment_date").order("start_time"),
      db.from("professionals").select("salon_name").eq("id", salonId).single(),
    ]);
    if (a.error) setError(a.error.message);
    setRows((a.data ?? []) as unknown as Row[]);
    setSalonName(s.data?.salon_name ?? "");
  }, [salonId]);
  useEffect(() => { load(); }, [load]);

  async function markSent(id: string) {
    const { error } = await createClient().from("appointments").update({ reminder_sent_at: new Date().toISOString() }).eq("id", id);
    if (error) setError(error.message); else load();
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Rappels et confirmations</h1>
      <p className="muted">Rendez-vous confirmés d&apos;aujourd&apos;hui et des deux prochains jours. Le message s&apos;ouvre prêt à envoyer.</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <section className="panel">
        {rows.length === 0 && <p className="muted">Aucun rappel à envoyer.</p>}
        {rows.map(r => {
          const text = encodeURIComponent(`Bonjour ${r.clients?.full_name}, rappel de votre rendez-vous chez ${salonName} le ${frDate(r.appointment_date)} à ${hhmm(r.start_time)} (${r.hairstyle_type}).`);
          const phone = r.clients?.phone;
          return (
            <article key={r.id} className="border-b border-[#eee4df] py-3">
              <b>{frDate(r.appointment_date)} à {hhmm(r.start_time)} · {r.clients?.full_name}</b>
              <p className="muted">{r.hairstyle_type}{r.reminder_sent_at && " · rappel marqué comme envoyé"}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {phone && <><a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/${intlPhone(phone)}?text=${text}`}>WhatsApp</a>
                  <a className="btn2" href={`sms:${phone}?body=${text}`}>SMS</a></>}
                {r.clients?.email && <a className="btn2" href={`mailto:${r.clients.email}?subject=${encodeURIComponent("Votre rendez-vous")}&body=${text}`}>E-mail</a>}
                <button className="btn2" onClick={() => markSent(r.id)}>Marquer envoyé</button>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
