'use client';
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  return <button className="btn2" onClick={() => createClient().auth.signOut().then(() => { location.href = "/"; })}>Déconnexion</button>;
}
