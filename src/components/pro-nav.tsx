'use client';
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "./logout-button";

const links = [
  ["/dashboard/accueil", "Tableau de bord"], ["/dashboard/agenda", "Agenda"], ["/dashboard/clients", "Clients"],
  ["/dashboard/prestations", "Prestations"], ["/dashboard/paiements", "Paiements"], ["/dashboard/salon", "Mon salon"],
];

export default function ProNav() {
  const path = usePathname();
  return (
    <header className="border-b border-[#eee4df] bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 pt-3">
        <b className="text-xl text-[#7b3f56]">HairManager</b>
        <LogoutButton />
      </div>
      <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 py-2">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${path.startsWith(href) ? "bg-[#f0e2e7] font-bold" : ""}`}>{label}</Link>
        ))}
      </nav>
    </header>
  );
}
