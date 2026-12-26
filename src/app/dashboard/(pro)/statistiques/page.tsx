'use client';
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv, isoDate, METHODS, money } from "@/lib/format";
import { useSalonId } from "@/components/salon-context";

type Line = { label: string; total: number; count?: number };
type Report = { revenue: number; visits: number; by_method: Line[]; by_service: Line[]; by_employee: Line[] };

export default function Statistics() {
  const salonId = useSalonId();
  const [from, setFrom] = useState(() => `${isoDate().slice(0, 8)}01`);
  const [to, setTo] = useState(isoDate);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    createClient().rpc("salon_report", { p_salon: salonId, p_from: from, p_to: to }).then(({ data, error }) => {
      setError(error?.message ?? ""); setReport(data as Report | null);
    });
  }, [salonId, from, to]);

  const table = (title: string, lines: Line[], name: (label: string) => string = l => l) => (
    <section className="panel">
      <h2 className="text-xl font-bold">{title}</h2>
      {lines.length === 0 && <p className="muted">Aucune donnée sur cette période.</p>}
      {lines.map(l => <p key={l.label} className="flex justify-between gap-2 border-b border-[#eee4df] py-2"><span>{name(l.label)}{l.count ? ` (${l.count})` : ""}</span><b>{money(l.total)}</b></p>)}
    </section>
  );

  return (
    <>
      <h1 className="text-3xl font-bold">Statistiques et rapports</h1>
      <div className="flex flex-wrap gap-3">
        <label>Du<input className="field" type="date" value={from} onChange={e => e.target.value && setFrom(e.target.value)} /></label>
        <label>Au<input className="field" type="date" value={to} onChange={e => e.target.value && setTo(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {report && <>
        <div className="grid grid-cols-2 gap-3">
          <div className="panel">Encaissé<b className="block text-2xl">{money(report.revenue)}</b></div>
          <div className="panel">Prestations<b className="block text-2xl">{report.visits}</b></div>
        </div>
        {table("Encaissements par mode de paiement", report.by_method, l => METHODS[l as keyof typeof METHODS] ?? l)}
        {table("Ventes par prestation", report.by_service)}
        {table("Activité par employé", report.by_employee)}
        <button className="btn2" onClick={() => downloadCsv(`rapport-${from}-${to}`, [
          ...report.by_method.map(l => ({ rubrique: "Paiement", libelle: l.label, nombre: "", montant: l.total })),
          ...report.by_service.map(l => ({ rubrique: "Prestation", libelle: l.label, nombre: l.count, montant: l.total })),
          ...report.by_employee.map(l => ({ rubrique: "Employé", libelle: l.label, nombre: l.count, montant: l.total })),
        ])}>Télécharger le rapport</button>
      </>}
    </>
  );
}
