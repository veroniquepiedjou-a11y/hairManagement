import { requireAccess } from "@/lib/session";

export default async function Restricted({ children }: { children: React.ReactNode }) {
  await requireAccess("PROPRIETAIRE", "GERANT");
  return children;
}
