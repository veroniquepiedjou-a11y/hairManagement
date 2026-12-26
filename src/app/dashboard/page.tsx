import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ClientDashboard from "./client-dashboard";
import AdminDashboard from "./admin-dashboard";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role,full_name").eq("id", user.id).single();
  if (!profile) redirect("/login");
  if (profile.role === "COIFFEUR") redirect("/dashboard/accueil");
  if (profile.role === "ADMINISTRATEUR") return <AdminDashboard name={profile.full_name} />;
  return <ClientDashboard userId={user.id} name={profile.full_name} />;
}
