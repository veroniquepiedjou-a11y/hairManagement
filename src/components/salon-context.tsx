'use client';
import { createContext, useContext } from "react";

const SalonContext = createContext<string>("");
export const useSalonId = () => useContext(SalonContext);
export function SalonProvider({ salonId, children }: { salonId: string; children: React.ReactNode }) {
  return <SalonContext.Provider value={salonId}>{children}</SalonContext.Provider>;
}
