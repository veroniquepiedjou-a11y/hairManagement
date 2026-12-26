import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Membership } from "@/lib/types";

/** Utilisateur connecté, son profil et le salon auquel il appartient. */
export async function getSession() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabase.from("profiles").select("role,full_name").eq("id", user.id).single(),
    supabase.rpc("my_membership"),
  ]);
  if (!profile) redirect("/login");
  return { userId: user.id, role: profile.role as string, name: profile.full_name as string, membership: membership as Membership | null };
}

/** Réserve une page à certains niveaux d'accès. */
export async function requireAccess(...allowed: Membership["access"][]) {
  const session = await getSession();
  if (!session.membership || !allowed.includes(session.membership.access)) redirect("/dashboard/agenda");
  return session;
}
