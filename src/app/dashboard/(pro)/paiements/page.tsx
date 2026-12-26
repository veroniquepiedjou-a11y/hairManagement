'use client';
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { frDate, METHODS, money } from "@/lib/format";
import BalanceRow from "@/components/balance-row";
import type { Balance } from "@/lib/types";

type Payment = { id: string; amount: number; method: keyof typeof METHODS; paid_at: string; visits: { service_label: string; clients: { full_name: string } | null } | null };

export default function Payments() {
  const [unpaid, setUnpaid] = useState<Balance[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = createClient();
    const [u, p] = await Promise.all([
      db.from("visit_balances").select("*").gt("balance", 0).order("visit_date"),
      db.from("payments").select("id,amount,method,paid_at,visits(service_label,clients(full_name))").order("paid_at", { ascending: false }).order("created_at", { ascending: false }).limit(50),
    ]);
    setError(u.error?.message || p.error?.message || "");
    setUnpaid(u.data ?? []);
    setPayments((p.data ?? []) as unknown as Payment[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1 className="text-3xl font-bold">Paiements</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <section className="panel">
        <h2 className="text-xl font-bold">Soldes à encaisser</h2>
        {unpaid.length === 0 && <p className="muted">Aucun solde en attente.</p>}
        {unpaid.map(v => <BalanceRow key={v.id} visit={v} showClient onChange={load} />)}
      </section>
      <section className="panel">
        <h2 className="text-xl font-bold">Derniers paiements</h2>
        {payments.length === 0 && <p className="muted">Aucun paiement. Enregistrez une prestation depuis la fiche d&apos;un client ou l&apos;agenda.</p>}
        {payments.map(p => <p key={p.id} className="border-b border-[#eee4df] py-2">{frDate(p.paid_at)} · <b>{money(p.amount)}</b> · {METHODS[p.method]} · {p.visits?.clients?.full_name} · {p.visits?.service_label}</p>)}
      </section>
    </>
  );
}
