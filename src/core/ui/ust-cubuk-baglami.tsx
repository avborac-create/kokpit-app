"use client";

import { createContext, useContext } from "react";

// Ust cubuk ayar cekmecesi: ayni sunucu dugumu (ornegin Geri al / Yinele / Gecmis grubu)
// cubukta ve cekmecede ayri ayri gosterilir; hangi parcanin cizilecegini bu baglam soyler.
export type UstCubukParca = "geri" | "ileri" | "gecmis";
type Baglam = { parca: UstCubukParca | null; cekmece: boolean };
const Varsayilan: Baglam = { parca: null, cekmece: false };
const UstCubukBaglami = createContext<Baglam>(Varsayilan);

export function ParcaBaglami({ parca, cekmece = false, children }: { parca: UstCubukParca | null; cekmece?: boolean; children: React.ReactNode }) {
  return <UstCubukBaglami.Provider value={{ parca, cekmece }}>{children}</UstCubukBaglami.Provider>;
}
export function useUstCubukParca() {
  return useContext(UstCubukBaglami);
}
