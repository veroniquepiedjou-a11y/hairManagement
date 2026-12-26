import Link from "next/link";
import Notifications from "@/components/notifications";

export default function NotificationsPage() {
  return <main className="mx-auto max-w-3xl space-y-4 p-4"><Link className="underline" href="/dashboard">← Retour</Link><Notifications all /></main>;
}
