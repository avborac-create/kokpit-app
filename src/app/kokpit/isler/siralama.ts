// Notion'daki gibi siralama kurallari: kurallar sirayla uygulanir (once 1., esitse 2. ...). Bos degerler yon ne olursa olsun sonda kalir.
// Yalniz goruntulemeyi degistirir; gorev kayitlarina dokunmaz. Kurallar bu cihazda saklanir.
import { DURUMLAR, ONCELIKLER, SINIFLAR, TURLER } from "./durum";
import type { Is } from "./is-listesi";

type Deger = number | string | null;
const sirada = (liste: readonly { anahtar: string }[], k: string) => {
  const n = liste.findIndex((x) => x.anahtar === k);
  return n < 0 ? null : n;
};

export const SIRA_ALANLARI = [
  { k: "oncelik", ad: "Öncelik", duz: "A → C", ters: "C → A", deger: (i: Is): Deger => sirada(ONCELIKLER, i.oncelik) },
  { k: "vade", ad: "Son gün", duz: "Yakın → uzak", ters: "Uzak → yakın", deger: (i: Is): Deger => i.vade || null },
  { k: "sureli", ad: "Süreli işler", duz: "Önde", ters: "Sonda", deger: (i: Is): Deger => (i.zamanBaskisi === "SON_GUN" ? 0 : i.zamanBaskisi || i.vade ? 1 : 2) },
  { k: "durum", ad: "Görev durumu", duz: "Sıra → Kapalı", ters: "Kapalı → Sıra", deger: (i: Is): Deger => sirada(DURUMLAR, i.durum) },
  { k: "sinif", ad: "Sınıf", duz: "Ana → Yan", ters: "Yan → Ana", deger: (i: Is): Deger => sirada(SINIFLAR, i.sinif) },
  { k: "tur", ad: "Tarz", duz: "Parça → Dönemsel", ters: "Dönemsel → Parça", deger: (i: Is): Deger => sirada(TURLER, i.tur) },
  { k: "sorumlu", ad: "Sorumlu", duz: "A → Z", ters: "Z → A", deger: (i: Is): Deger => (i.sorumluId ? i.sorumluAd : null) },
  { k: "ad", ad: "Ad", duz: "A → Z", ters: "Z → A", deger: (i: Is): Deger => i.baslik },
] as const;

export type SiraKurali = { alan: (typeof SIRA_ALANLARI)[number]["k"]; ters: boolean };
export const VARSAYILAN_KURALLAR: SiraKurali[] = [{ alan: "oncelik", ters: false }, { alan: "vade", ters: false }];

export function kurallariCoz(ham: string | null): SiraKurali[] {
  try {
    const v: unknown = JSON.parse(ham ?? "");
    if (!Array.isArray(v)) return VARSAYILAN_KURALLAR;
    return v.filter((x): x is SiraKurali => !!x && SIRA_ALANLARI.some((a) => a.k === x.alan) && typeof x.ters === "boolean");
  } catch {
    return VARSAYILAN_KURALLAR;
  }
}

export function kuralaGore(kurallar: SiraKurali[]) {
  return (a: Is, b: Is) => {
    for (const k of kurallar) {
      const alan = SIRA_ALANLARI.find((x) => x.k === k.alan)!;
      const x = alan.deger(a);
      const y = alan.deger(b);
      if (x === y) continue;
      if (x === null) return 1;
      if (y === null) return -1;
      const fark = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "tr-TR", { numeric: true });
      if (fark) return k.ters ? -fark : fark;
    }
    return 0;
  };
}
