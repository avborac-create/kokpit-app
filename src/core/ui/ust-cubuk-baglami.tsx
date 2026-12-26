"use client";

import { createContext, useContext } from "react";

// Ust cubuk ayar cekmecesi: ayni sunucu dugumu (ornegin Geri al / Yinele / Gecmis grubu)
// cubukta ve cekmecede ayri ayri gosterilir; hangi parcanin cizilecegini bu baglam soyler.
export type UstCubukParca = "geri" | "ileri" | "gecmis";
type Baglam = { parca: UstCubukParca | null; cekmece: boolean; ustCubuk: boolean };
const Varsayilan: Baglam = { parca: null, cekmece: false, ustCubuk: false };
const UstCubukBaglami = createContext<Baglam>(Varsayilan);

export function ParcaBaglami({ parca, cekmece = false, children }: { parca: UstCubukParca | null; cekmece?: boolean; children: React.ReactNode }) {
  return <UstCubukBaglami.Provider value={{ parca, cekmece, ustCubuk: true }}>{children}</UstCubukBaglami.Provider>;
}
export function useUstCubukParca() {
  return useContext(UstCubukBaglami);
}
