'use client';
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, frDate, hhmm, money } from "@/lib/format";
import { useIsManager } from "@/components/salon-context";
import ClientForm from "@/components/client-form";
import VisitForm from "@/components/visit-form";
import BalanceRow from "@/components/balance-row";
import type { Appointment, Balance, Client, Service } from "@/lib/types";

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isManager = useIsManager();
  const [client, setClient] = useState<Client | null>(null);
  const [visits, setVisits] = useState<Balance[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [mode, setMode] = useState<"view" | "edit" | "visit">("view");
  const [message, setMessage] = useState("Chargement…");

  const load = useCallback(async () => {
    const db = createClient();
    const [c, v, a, s] = await Promise.all([
      db.from("clients").select("*").eq("id", id).maybeSingle(),
      db.from("visit_balances").select("*").eq("client_id", id).order("visit_date", { ascending: false }),
      db.from("appointments").select("id,appointment_date,start_time,hairstyle_type,status").eq("salon_client_id", id).order("appointment_date", { ascending: false }),
      db.from("services").select("*").eq("is_active", true).order("name"),
    ]);
    const error = c.error || v.error || a.error || s.error;
    setMessage(error ? error.message : c.data ? "" : "Client introuvable.");
    setClient(c.data);
    setVisits(v.data ?? []);
    setAppointments((a.data ?? []) as unknown as Appointment[]);
    // La politique publique expose les prestations actives des autres salons : on filtre sur celui du client.
    setServices((s.data ?? []).filter(x => x.professional_id === c.data?.salon_id));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function remove() {
    if (!confirm("Supprimer définitivement ce client, ses rendez-vous, ses prestations et ses paiements ? Les recettes affichées diminueront d'autant.")) return;
    const { error } = await createClient().from("clients").delete().eq("id", id);
    if (error) setMessage(errorText(error)); else router.push("/dashboard/clients");
  }

  const done = () => { setMode("view"); load(); };
  if (!client) return <p>{message}</p>;
  const total = visits.reduce((sum, v) => sum + Number(v.amount_due), 0);
  const balance = visits.reduce((sum, v) => sum + Number(v.balance), 0);

  return (
    <>
      <h1 className="text-3xl font-bold">{client.full_name}</h1>
      {message && <p role="alert" className="text-red-700">{message}</p>}
      <section className="panel space-y-1">
        <p>Téléphone : {client.phone || "—"}</p>
        <p>E-mail : {client.email || "—"}</p>
        {client.birth_date && <p>Né(e) le {frDate(client.birth_date)}</p>}
        <p>Première visite : {client.first_visit_date ? frDate(client.first_visit_date) : "—"}</p>
        {client.notes && <p>Notes : {client.notes}</p>}
        {client.hair_preferences && <p>Préférences : {client.hair_preferences}</p>}
        <p><b>Total des prestations : {money(total)}</b> · reste à payer : {money(balance)}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          <button className="btn" onClick={() => setMode("visit")}>Nouvelle prestation</button>
          <button className="btn2" onClick={() => setMode("edit")}>Modifier</button>
          {isManager && <button className="btn2" onClick={remove}>Supprimer</button>}
        </div>
      </section>
      {mode === "edit" && <ClientForm client={client} onSaved={done} onCancel={() => setMode("view")} />}
      {mode === "visit" && <VisitForm clientId={client.id} services={services} onDone={done} onCancel={() => setMode("view")} />}
      <section className="panel">
        <h2 className="text-xl font-bold">Historique des prestations</h2>
        {visits.length === 0 && <p className="muted">Aucune visite enregistrée.</p>}
        {visits.map(v => <BalanceRow key={v.id} visit={v} onChange={load} />)}
      </section>
      <section className="panel">
        <h2 className="text-xl font-bold">Rendez-vous</h2>
        {appointments.length === 0 && <p className="muted">Aucun rendez-vous.</p>}
        {appointments.map(a => <p key={a.id} className="border-b border-[#eee4df] py-2">{frDate(a.appointment_date)} à {hhmm(a.start_time)} · {a.hairstyle_type} · {a.status}</p>)}
      </section>
    </>
  );
}
