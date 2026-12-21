import { useSyncExternalStore } from "react";

// Bu cihazın tarayıcısında saklanan görünüm tercihleri (kayıtlı dosya verisine dokunmaz).
const dinleyiciler = new Set<() => void>();
function abone(f: () => void) {
  dinleyiciler.add(f);
  return () => {
    dinleyiciler.delete(f);
  };
}
function oku(anahtar: string): string {
  try {
    return window.localStorage.getItem(anahtar) ?? "";
  } catch {
    return "";
  }
}

export function tercihYaz(anahtar: string, deger: string) {
  try {
    if (deger) window.localStorage.setItem(anahtar, deger);
    else window.localStorage.removeItem(anahtar);
  } catch {}
  dinleyiciler.forEach((f) => f());
}

export function useTercih(anahtar: string): string {
  return useSyncExternalStore(
    abone,
    () => oku(anahtar),
    () => "",
  );
}

// Varsayılan künye sırası: bir ekranda olmayan bilgilerin yerini belirler.
const KUNYE_VARSAYILAN = ["tur", "kokpitNo", "buroNo", "durum", "birim", "dosyaNo", "muvekkil", "karsiTaraf", "konu"];

// Kayıtlı sıra yoksa ekranın kendi sırası korunur.
export function sirayaDiz<T extends { anahtar: string }>(ogeler: T[], kayitli: string): T[] {
  if (!kayitli) return ogeler;
  const sira = kayitli.split(",");
  const yer = (a: string) => (sira.includes(a) ? sira.indexOf(a) : sira.length);
  return [...ogeler].sort((x, y) => yer(x.anahtar) - yer(y.anahtar));
}

// Bir ekrandaki yeni sırayı kaydeder; o ekranda olmayan bilgilerin yeri değişmez.
export function siraKaydet(anahtar: string, yeni: string[]) {
  const kayitli = oku(anahtar);
  const taban = kayitli ? kayitli.split(",") : [...KUNYE_VARSAYILAN];
  taban.push(...yeni.filter((a) => !taban.includes(a)));
  let i = 0;
  tercihYaz(anahtar, taban.map((a) => (yeni.includes(a) ? yeni[i++] : a)).join(","));
}
