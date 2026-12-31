"use client";

import { useSyncExternalStore } from "react";

// Birim adı kısaltması: İSTEĞE BAĞLI ve YALNIZ GÖRÜNÜM (31 Ara 2026 kullanıcı kararı).
// Varsayılan kapalıdır; kapalıyken birim adı tam görünür. Kayıtlı ad, arama, süzgeç, belge,
// UYAP XML ve dışa aktarım değerlerine dokunulmaz. Ayar ve "Kısaltma rehberi" bu cihazda
// (localStorage) tutulur; Görünüm menüsünden açılıp kapanır, rehber kullanıcı tarafından düzenlenir.

export type Kisaltma = { tam: string; kisa: string };
export type KisaltmaAyari = { acik: boolean; liste: Kisaltma[] };

export const VARSAYILAN_KISALTMALAR: Kisaltma[] = [
  { tam: "Mahkemesi", kisa: "Mah." },
  { tam: "Cumhuriyet Başsavcılığı", kisa: "Cbs" },
  { tam: "İstanbul", kisa: "İst." },
];

const ANAHTAR = "kokpit-birim-kisaltma";
const VARSAYILAN: KisaltmaAyari = { acik: false, liste: VARSAYILAN_KISALTMALAR };

let anlik: KisaltmaAyari = VARSAYILAN; // son okunan değer (istemcide)
let okundu = false;
const gecerli = { ayar: VARSAYILAN }; // son render'da kullanılan değer (hidrasyonla uyumlu)
const dinleyiciler = new Set<() => void>();

function oku(): KisaltmaAyari {
  if (typeof window === "undefined") return VARSAYILAN;
  if (okundu) return anlik;
  okundu = true;
  try {
    const ham = JSON.parse(window.localStorage.getItem(ANAHTAR) ?? "null") as Partial<KisaltmaAyari> | null;
    if (ham && Array.isArray(ham.liste)) {
      anlik = {
        acik: ham.acik === true,
        liste: ham.liste
          .filter((k): k is Kisaltma => !!k && typeof k.tam === "string" && typeof k.kisa === "string")
          .map((k) => ({ tam: k.tam, kisa: k.kisa })),
      };
    }
  } catch {
    // Bozuk kayıt: varsayılana düşer, veriye dokunulmaz.
  }
  return anlik;
}

export function kisaltmaAyariniYaz(yeni: KisaltmaAyari) {
  anlik = yeni;
  okundu = true;
  try {
    window.localStorage.setItem(ANAHTAR, JSON.stringify(yeni));
  } catch {
    // Depolama kapalıysa ayar yalnız bu oturumda geçerli kalır.
  }
  dinleyiciler.forEach((f) => f());
}

function abone(f: () => void) {
  dinleyiciler.add(f);
  return () => {
    dinleyiciler.delete(f);
  };
}

function gecerliYaz(a: KisaltmaAyari) {
  gecerli.ayar = a;
}

// Ayarı okur ve ekranın yeniden çizilmesini sağlar; kısaltma kullanan her bileşen çağırır.
export function useKisaltmaAyari(): KisaltmaAyari {
  const ayar = useSyncExternalStore(abone, oku, () => VARSAYILAN);
  gecerliYaz(ayar);
  return ayar;
}

const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function kisaltmaUygula(ad: string, ayar: KisaltmaAyari): string {
  if (!ayar.acik) return ad;
  let sonuc = ad;
  // Uzun ifadeler önce: "Cumhuriyet Başsavcılığı", "İstanbul"dan önce işlenir.
  const sirali = [...ayar.liste].filter((k) => k.tam.trim() && k.kisa.trim()).sort((a, b) => b.tam.length - a.tam.length);
  for (const k of sirali) {
    sonuc = sonuc.replace(new RegExp(`(?<![\\p{L}])${kacis(k.tam.trim())}(?![\\p{L}])`, "gu"), k.kisa.trim());
  }
  return sonuc;
}

// Çağıran bileşen useKisaltmaAyari() ile abone olmuş olmalıdır.
export function birimAdiniKisalt(ad: string): string {
  return kisaltmaUygula(ad, gecerli.ayar);
}
