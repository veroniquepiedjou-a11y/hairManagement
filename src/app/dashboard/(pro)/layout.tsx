import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProNav from "@/components/pro-nav";
import { SalonProvider } from "@/components/salon-context";
import SalonForm from "../salon-form";

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "COIFFEUR") redirect("/dashboard");
  const { data: salon } = await supabase.from("professionals").select("id").eq("user_id", user.id).maybeSingle();

  return (
    <>
      <ProNav />
      <main className="mx-auto max-w-5xl space-y-6 p-4">
        {salon
          ? <SalonProvider salonId={salon.id}>{children}</SalonProvider>
          : <><p>Bienvenue ! Commencez par configurer votre salon.</p><SalonForm userId={user.id} /></>}
      </main>
    </>
  );
}
