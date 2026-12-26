import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import ClientDashboard from "./client-dashboard";
import AdminDashboard from "./admin-dashboard";

export default async function Dashboard() {
  const { userId, role, name, membership } = await getSession();
  if (role === "ADMINISTRATEUR") return <AdminDashboard name={name} />;
  if (membership?.access === "COIFFEUR") redirect("/dashboard/agenda");
  if (membership || role === "COIFFEUR") redirect("/dashboard/accueil");
  return <ClientDashboard userId={userId} name={name} />;
}
