'use client';
import { createContext, useContext } from "react";
import type { Membership } from "@/lib/types";

const SalonContext = createContext<Membership>({ salon_id: "", access: "COIFFEUR", employee_id: null });
export const useMembership = () => useContext(SalonContext);
export const useSalonId = () => useContext(SalonContext).salon_id;
export const useIsManager = () => useContext(SalonContext).access !== "COIFFEUR";
export function SalonProvider({ membership, children }: { membership: Membership; children: React.ReactNode }) {
  return <SalonContext.Provider value={membership}>{children}</SalonContext.Provider>;
}
