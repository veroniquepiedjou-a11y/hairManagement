'use client';
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isoDate, money } from "@/lib/format";

type Stats = {
  clients: number; new_clients: number; today: number; upcoming: number; cancelled: number;
  revenue_day: number; revenue_month: number; unpaid: number; top_services: { label: string; total: number }[];
};

export default function Overview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    createClient().rpc("salon_stats", { p_today: isoDate() }).then(({ data, error }) => {
      if (error) setError(error.message); else setStats(data as Stats);
    });
  }, []);

  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!stats) return <p>Chargement…</p>;

  const cards: [string, string | number, string][] = [
    ["Rendez-vous aujourd'hui", stats.today, "/dashboard/agenda"],
    ["Rendez-vous à venir", stats.upcoming, "/dashboard/agenda"],
    ["Annulés ce mois-ci", stats.cancelled, "/dashboard/agenda"],
    ["Clients", stats.clients, "/dashboard/clients"],
    ["Nouveaux ce mois-ci", stats.new_clients, "/dashboard/clients"],
    ["Recettes du jour", money(stats.revenue_day), "/dashboard/paiements"],
    ["Recettes du mois", money(stats.revenue_month), "/dashboard/paiements"],
    ["Reste à encaisser", money(stats.unpaid), "/dashboard/paiements"],
  ];

  return (
    <>
      <h1 className="text-3xl font-bold">Tableau de bord</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([label, value, href]) => <Link key={label} href={href} className="panel"><span className="muted">{label}</span><b className="block text-2xl">{value}</b></Link>)}
      </div>
      <section className="panel">
        <h2 className="mb-2 text-xl font-bold">Prestations les plus demandées</h2>
        {stats.top_services.length === 0 && <p className="muted">Aucune prestation enregistrée pour le moment.</p>}
        {stats.top_services.map(s => <p key={s.label} className="border-b border-[#eee4df] py-2">{s.label} · {s.total}</p>)}
      </section>
    </>
  );
}
