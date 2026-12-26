import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SalonForm from "../../salon-form";

export default async function SalonPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <SalonForm userId={user.id} />;
}
