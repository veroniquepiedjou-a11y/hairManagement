'use client';
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv } from "@/lib/format";
import { useSalonId } from "@/components/salon-context";

const EXPORTS = [["clients", "Clients", "salon_id"], ["appointments", "Rendez-vous", "professional_id"], ["visits", "Prestations réalisées", "salon_id"], ["payments", "Paiements", "salon_id"], ["services", "Catalogue", "professional_id"], ["employees", "Employés", "salon_id"]];
const ACTIONS: Record<string, string> = { INSERT: "Ajout", UPDATE: "Modification", DELETE: "Suppression" };
type Entry = { id: number; actor_name: string | null; action: string; entity: string; created_at: string };

export default function Data() {
  const salonId = useSalonId();
  const [log, setLog] = useState<Entry[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    createClient().from("audit_log").select("*").eq("salon_id", salonId).order("created_at", { ascending: false }).limit(100)
      .then(({ data, error }) => { if (error) setMessage(error.message); setLog(data ?? []); });
  }, [salonId]);

  async function exportTable(table: string, column: string) {
    setMessage("Préparation…");
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await createClient().from(table).select("*").eq(column, salonId).order("id").range(from, from + 999);
      if (error) { setMessage(error.message); return; }
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < 1000) break;
    }
    setMessage(downloadCsv(table, rows) ? "Fichier téléchargé." : "Aucune donnée à exporter.");
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Export et journal</h1>
      <section className="panel space-y-3">
        <h2 className="text-xl font-bold">Exporter les données du salon (CSV)</h2>
        <div className="flex flex-wrap gap-2">{EXPORTS.map(([t, label, column]) => <button key={t} className="btn2" onClick={() => exportTable(t, column)}>{label}</button>)}</div>
        {message && <p role="status">{message}</p>}
      </section>
      <section className="panel">
        <h2 className="text-xl font-bold">100 dernières opérations</h2>
        {log.map(e => <p key={e.id} className="border-b border-[#eee4df] py-2">{new Date(e.created_at).toLocaleString("fr-FR")} · {e.actor_name || "Système"} · {ACTIONS[e.action]} · {EXPORTS.find(x => x[0] === e.entity)?.[1] ?? e.entity}</p>)}
      </section>
    </>
  );
}
