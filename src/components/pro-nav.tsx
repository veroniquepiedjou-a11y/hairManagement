'use client';
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "./logout-button";
import type { Membership } from "@/lib/types";

type Access = Membership["access"];
const ALL: Access[] = ["PROPRIETAIRE", "GERANT", "COIFFEUR"];
const MANAGERS: Access[] = ["PROPRIETAIRE", "GERANT"];
const OWNER: Access[] = ["PROPRIETAIRE"];
const links: [string, string, Access[]][] = [
  ["/dashboard/accueil", "Tableau de bord", MANAGERS], ["/dashboard/agenda", "Agenda", ALL], ["/dashboard/clients", "Clients", ALL],
  ["/dashboard/prestations", "Prestations", ALL], ["/dashboard/paiements", "Paiements", MANAGERS], ["/dashboard/statistiques", "Statistiques", MANAGERS],
  ["/dashboard/equipe", "Équipe", OWNER], ["/dashboard/horaires", "Horaires", ALL], ["/dashboard/rappels", "Rappels", ALL],
  ["/dashboard/notifications", "Notifications", ALL], ["/dashboard/salon", "Paramètres", OWNER], ["/dashboard/abonnement", "Abonnement", OWNER],
  ["/dashboard/donnees", "Export et journal", OWNER], ["/dashboard/support", "Assistance", ALL],
];

export default function ProNav({ access }: { access: Access }) {
  const path = usePathname();
  return (
    <header className="border-b border-[#eee4df] bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 pt-3">
        <b className="text-xl text-[#7b3f56]">HairManager</b>
        <LogoutButton />
      </div>
      <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 py-2">
        {links.filter(l => l[2].includes(access)).map(([href, label]) => (
          <Link key={href} href={href} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${path.startsWith(href) ? "bg-[#f0e2e7] font-bold" : ""}`}>{label}</Link>
        ))}
      </nav>
    </header>
  );
}
