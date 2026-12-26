'use client';
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ClientForm from "@/components/client-form";
import type { Client } from "@/lib/types";

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    let query = createClient().from("clients").select("*").order("full_name").limit(100);
    const term = search.replace(/[,()%*\\"]/g, " ").trim();
    if (term) query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`);
    const { data, error } = await query;
    if (error) setError(error.message); else { setError(""); setClients(data ?? []); }
  }, [search]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Clients</h1>
        <button className="btn" onClick={() => setAdding(true)}>Ajouter un client</button>
      </div>
      {adding && <ClientForm onSaved={() => { setAdding(false); load(); }} onCancel={() => setAdding(false)} />}
      <input className="field" type="search" placeholder="Rechercher par nom ou téléphone" aria-label="Rechercher un client" value={search} onChange={e => setSearch(e.target.value)} />
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <section className="panel">
        {clients.length === 0 && <p className="muted">Aucun client trouvé.</p>}
        {clients.map(c => <Link key={c.id} href={`/dashboard/clients/${c.id}`} className="block border-b border-[#eee4df] py-3"><b>{c.full_name}</b><span className="muted"> · {c.phone || c.email}</span></Link>)}
      </section>
    </>
  );
}
