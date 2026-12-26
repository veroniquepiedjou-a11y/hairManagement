'use client';
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SalonForm({ userId }: { userId: string }) {
  const [salon, setSalon] = useState({ salon_name: "", description: "", address: "", phone: "", cancel_notice_hours: 24, is_active: true });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const router = useRouter();

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("professionals")
      .select("salon_name,description,address,phone,cancel_notice_hours,is_active").eq("user_id", userId).maybeSingle();
    if (error) { setMessage(error.message); return; }
    if (data) setSalon({ ...data, description: data.description ?? "", address: data.address ?? "", phone: data.phone ?? "" });
    setLoading(false);
  }, [userId]);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from("professionals")
      .upsert({ user_id: userId, ...salon }, { onConflict: "user_id" });
    setMessage(error ? error.message : "Salon enregistré.");
    if (!error) router.refresh();
  }

  return (
    <form className="panel mb-6 space-y-3" onSubmit={save}>
      <h2 className="text-xl font-bold">Mon salon</h2>
      <label className="block">Nom du salon<input className="field" required value={salon.salon_name} onChange={e => setSalon({ ...salon, salon_name: e.target.value })} /></label>
      <label className="block">Description<textarea className="field" rows={2} value={salon.description} onChange={e => setSalon({ ...salon, description: e.target.value })} /></label>
      <label className="block">Adresse<input className="field" value={salon.address} onChange={e => setSalon({ ...salon, address: e.target.value })} /></label>
      <label className="block">Téléphone<input className="field" type="tel" value={salon.phone} onChange={e => setSalon({ ...salon, phone: e.target.value })} /></label>
      <label className="block">Préavis pour qu&apos;un client annule ou déplace un rendez-vous confirmé (heures)<input className="field" type="number" min="0" required value={salon.cancel_notice_hours} onChange={e => setSalon({ ...salon, cancel_notice_hours: Number(e.target.value) })} /></label>
      <label className="flex gap-2"><input type="checkbox" checked={salon.is_active} onChange={e => setSalon({ ...salon, is_active: e.target.checked })} />Visible par les clients</label>
      <button className="btn" disabled={loading}>Enregistrer</button>
      {message && <p>{message}</p>}
    </form>
  );
}
