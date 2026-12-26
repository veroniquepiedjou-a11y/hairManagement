import { redirect } from "next/navigation";
import ProNav from "@/components/pro-nav";
import { SalonProvider } from "@/components/salon-context";
import { getSession } from "@/lib/session";
import SalonForm from "../salon-form";

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const { userId, role, membership } = await getSession();
  if (!membership && role !== "COIFFEUR") redirect("/dashboard");

  return (
    <>
      <ProNav access={membership?.access ?? "PROPRIETAIRE"} />
      <main className="mx-auto max-w-5xl space-y-6 p-4">
        {membership
          ? <SalonProvider membership={membership}>{children}</SalonProvider>
          : <><p>Bienvenue ! Commencez par configurer votre salon. Si un salon vous a invité comme employé, demandez-lui de vérifier l&apos;adresse e-mail saisie.</p><SalonForm userId={userId} /></>}
      </main>
    </>
  );
}
