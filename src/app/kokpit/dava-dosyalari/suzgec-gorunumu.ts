"use client";

import { useSyncExternalStore } from "react";

// Telefonda Dosyalar listesinin süzgeç alanının görünümü (yalnız bu cihaz).
// A = mevcut görünüm (varsayılan). Kayıtlı veriye ve kayıtlı filtreye dokunmaz.
export const SUZGEC_GORUNUMLERI = [
  { kod: "A", ad: "Mevcut", ipucu: "Arama, altında iki seçim kutusu (varsayılan)" },
  { kod: "B", ad: "Tek düğme", ipucu: "Arama ve Süzgeç düğmesi; seçimler açılan bölümde" },
  { kod: "C", ad: "Tek şerit", ipucu: "Arama, altında yana kayan tek satır" },
] as const;
export type SuzgecGorunumu = (typeof SUZGEC_GORUNUMLERI)[number]["kod"];

const ANAHTAR = "dosyalar-suzgec-gorunumu";
const OLAY = "dosyalar-suzgec-gorunumu-degisti";

function abone(bildir: () => void) {
  window.addEventListener(OLAY, bildir);
  window.addEventListener("storage", bildir);
  return () => {
    window.removeEventListener(OLAY, bildir);
    window.removeEventListener("storage", bildir);
  };
}

function oku(): SuzgecGorunumu {
  try {
    const d = window.localStorage.getItem(ANAHTAR);
    return d === "B" || d === "C" ? d : "A";
  } catch {
    return "A";
  }
}

export function suzgecGorunumuYaz(kod: SuzgecGorunumu) {
  try {
    window.localStorage.setItem(ANAHTAR, kod);
  } catch {
    // localStorage erisilemez - sessizce yok say
  }
  window.dispatchEvent(new Event(OLAY));
}

export function useSuzgecGorunumu() {
  return useSyncExternalStore(abone, oku, (): SuzgecGorunumu => "A");
}

const DAR = "(max-width: 767px)";
function darAbone(bildir: () => void) {
  const m = window.matchMedia(DAR);
  m.addEventListener("change", bildir);
  return () => m.removeEventListener("change", bildir);
}

export function useTelefonEkrani() {
  return useSyncExternalStore(darAbone, () => window.matchMedia(DAR).matches, () => false);
}
