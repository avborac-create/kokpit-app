// Durusma Listesi: istemci ve sunucunun ortak tipleri ve saf yardimcilari.
export const DILEKCE_TURLERI = [
  "Mazeret",
  "Tevsikli mazeret",
  "Bekletme",
  "Bekletme ve muvafakatname",
  "Yoklukta karar talepli mazeret",
];
export const DILEKCE_GEREKSIZ = "Gerek yok";

export type Hazirlik = {
  sorumluId: string | null;
  katilim: "KATILACAK" | "KATILMAYACAK" | null;
  katilanId: string | null;
  katilanDis: string | null;
  sekil: "FIZIKI" | "E_DURUSMA" | null;
  dilekce: string | null;
  dilekceSunuldu: boolean;
  notlar: string | null;
};

export type Satir = Hazirlik & {
  anahtar: string;
  gun: string; // YYYY-MM-DD
  saat: string | null;
  baslik: string; // mahkeme + esas no
  taraflar: string;
  dosyaId: string | null;
  geriAlinabilir: boolean;
  sonDegistiren: string | null;
  gorevAcik: boolean;
};

export function eksikler(h: Hazirlik): string[] {
  const e: string[] = [];
  if (!h.sorumluId) e.push("sorumlu");
  if (!h.katilim) e.push("katılım");
  if (h.katilim === "KATILACAK") {
    if (!h.katilanId && !h.katilanDis) e.push("katılacak kişi");
    if (!h.sekil) e.push("katılım şekli");
  }
  if (!h.dilekce) e.push("dilekçe gerekip gerekmediği");
  else if (h.dilekce !== DILEKCE_GEREKSIZ && !h.dilekceSunuldu) e.push("dilekçenin sunulması");
  return e;
}

export const sekilAdi = (s: string | null) => (s === "FIZIKI" ? "Fiziki" : s === "E_DURUSMA" ? "E-duruşma" : "");

// Gun dizgeleri (YYYY-MM-DD) UTC uzerinden hesaplanir; saat dilimi kaymasi olmaz.
export function gunEkle(gun: string, n: number): string {
  const d = new Date(`${gun}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function haftaBasi(gun: string): string {
  const d = new Date(`${gun}T00:00:00Z`);
  return gunEkle(gun, -((d.getUTCDay() + 6) % 7));
}
export function gunBasligi(gun: string): string {
  return new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", weekday: "long" }).format(new Date(`${gun}T00:00:00Z`));
}
export const gunGecerliMi = (g: string | undefined): g is string =>
  !!g && /^20\d\d-\d\d-\d\d$/.test(g) && !Number.isNaN(Date.parse(`${g}T00:00:00Z`)) && new Date(`${g}T00:00:00Z`).toISOString().startsWith(g);
export const istanbulBugun = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
export function aralik(gun: string, gorunum: "gun" | "hafta"): [string, string] {
  if (gorunum === "gun") return [gun, gun];
  const bas = haftaBasi(gun);
  return [bas, gunEkle(bas, 6)];
}
