'use client';
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorText, frDate, isoDate, METHODS, money } from "@/lib/format";
import { useSalonId } from "./salon-context";
import type { Balance } from "@/lib/types";

/** Une prestation, son solde et l'encaissement du reste à payer. */
export default function BalanceRow({ visit, showClient, onChange }: { visit: Balance; showClient?: boolean; onChange: () => void }) {
  const salonId = useSalonId();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("ESPECES");
  const [error, setError] = useState("");

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from("payments")
      .insert({ salon_id: salonId, visit_id: visit.id, amount: Number(amount), method, paid_at: isoDate() });
    if (error) { setError(errorText(error)); return; }
    setAmount(""); setError(""); onChange();
  }

  return (
    <article className="border-b border-[#eee4df] py-3">
      <b>{frDate(visit.visit_date)} · {visit.service_label}</b>
      {showClient && <> · <Link className="underline" href={`/dashboard/clients/${visit.client_id}`}>{visit.client_name}</Link></>}
      <p className="muted">{money(visit.amount_due)} · payé {money(visit.amount_paid)} · reste {money(visit.balance)}</p>
      {visit.comment && <p>{visit.comment}</p>}
      {Number(visit.balance) > 0 && (
        <form onSubmit={pay} className="mt-2 flex flex-wrap gap-2">
          <input className="field max-w-40" type="number" min="1" max={visit.balance} required placeholder="Montant" aria-label="Montant payé" value={amount} onChange={e => setAmount(e.target.value)} />
          <select className="field max-w-44" aria-label="Mode de paiement" value={method} onChange={e => setMethod(e.target.value)}>
            {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn">Encaisser</button>
        </form>
      )}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </article>
  );
}
