import { requireAccess } from "@/lib/session";
import SalonForm from "../../salon-form";

export default async function SalonPage() {
  const { userId } = await requireAccess("PROPRIETAIRE");
  return <SalonForm userId={userId} />;
}
