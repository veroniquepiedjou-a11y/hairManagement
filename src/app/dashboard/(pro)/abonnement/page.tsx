'use client';
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { frDate, money } from "@/lib/format";
import { useSalonId } from "@/components/salon-context";

type Plan = { id: string; name: string; monthly_price: number | null; yearly_price: number | null; max_employees: number };
type Subscription = { plan_id: string; status: string; billing: string; ends_on: string | null };

export default function SubscriptionPage() {
  const salonId = useSalonId();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [current, setCurrent] = useState<Subscription | null>(null);

  useEffect(() => {
    const db = createClient();
    db.from("plans").select("*").eq("is_active", true).order("max_employees").then(({ data }) => setPlans(data ?? []));
    db.from("subscriptions").select("*").eq("salon_id", salonId).maybeSingle().then(({ data }) => setCurrent(data));
  }, [salonId]);

  return (
    <>
      <h1 className="text-3xl font-bold">Mon abonnement</h1>
      {current && <p className="panel">Statut : <b>{current.status}</b> · facturation {current.billing.toLowerCase()}{current.ends_on && ` · échéance le ${frDate(current.ends_on)}`}</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {plans.map(p => (
          <div key={p.id} className={`panel ${current?.plan_id === p.id ? "!border-[#7b3f56]" : ""}`}>
            <h2 className="text-xl font-bold">{p.name}{current?.plan_id === p.id && " (actuelle)"}</h2>
            <p>{p.monthly_price == null ? "Tarif à définir" : `${money(p.monthly_price)} / mois`}</p>
            {p.yearly_price != null && <p>{money(p.yearly_price)} / an</p>}
            <p className="muted">Jusqu&apos;à {p.max_employees} employé(s)</p>
          </div>
        ))}
      </div>
      <p>Pour changer d&apos;offre ou régler votre abonnement, <Link className="underline" href="/dashboard/support">contactez l&apos;administrateur</Link>.</p>
    </>
  );
}
