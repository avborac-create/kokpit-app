import { tatilAdi } from "@/core/tarih/is-gunu";

// Hak ve bakiyeden bagimsiz, yalniz "su tarihler arasinda izindeydi" belgesi icin tur (veritabani alani eklenmedi).
export const BELGE_TURU = "BELGE";

// Izin turleri (evrensel IK siniflamasi). Yalniz YILLIK tur yillik izin bakiyesinden duser.
export const IZIN_TURLERI = [
  { k: "YILLIK", ad: "Yıllık izin", bakiyedenDuser: true, ipucu: "Yıllık izin hakkından düşer." },
  { k: "EVLILIK", ad: "Evlilik izni", bakiyedenDuser: false, ipucu: "4857 sayılı Kanun m.46: 3 gün." },
  { k: "VEFAT", ad: "Vefat izni", bakiyedenDuser: false, ipucu: "4857 sayılı Kanun m.46: eş, anne, baba, kardeş, çocuk için 3 gün." },
  { k: "HASTALIK", ad: "Hastalık izni", bakiyedenDuser: false, ipucu: "Doktor raporu belge olarak yüklenir." },
  { k: "UCRETSIZ", ad: "Ücretsiz izin", bakiyedenDuser: false, ipucu: "Karşılıklı anlaşmayla, ücret ödenmez." },
  { k: "DUGUN", ad: "Düğün izni", bakiyedenDuser: false, ipucu: "Büronun uyguladığı düğün izni." },
  { k: "MAZERET", ad: "Mazeret izni", bakiyedenDuser: false, ipucu: "Kısa süreli özel durumlar." },
  { k: "UCRETLI", ad: "Ücretli izin", bakiyedenDuser: false, ipucu: "Yıllık izinden düşmeyen, ücreti ödenen izin." },
  { k: BELGE_TURU, ad: "İzin belgesi (hak bağımsız)", bakiyedenDuser: false, ipucu: "Yalnızca belirtilen tarihlerde izinde olunduğunu belgeler; izin hakkından ve bakiyeden düşmez." },
] as const;

// Izin formundaki "Isveren" imza alani (buronun kendi formundaki gibi).
export const ISVEREN_ADI = "Av. Ayhan Sınmaz";
export const BURO_ADI = "ECES HUKUK";

export const DURUMLAR = {
  BEKLIYOR: { ad: "Onay bekliyor", sinif: "bg-amber-400/15 text-amber-200" },
  ONAYLANDI: { ad: "Onaylandı", sinif: "bg-emerald-400/15 text-emerald-200" },
  REDDEDILDI: { ad: "Reddedildi", sinif: "bg-red-400/15 text-red-200" },
  IPTAL: { ad: "İptal", sinif: "bg-white/10 text-white/50" },
} as const;

export const turAdi = (k: string) => IZIN_TURLERI.find((t) => t.k === k)?.ad ?? k;

export const GUN = 86_400_000;
export const ogle = (g: string) => Date.parse(`${g}T12:00:00Z`);

// Date (DATE sutunu) -> yyyy-mm-dd
export const tarihMetni = (d: Date) => d.toISOString().slice(0, 10);

export function trTarih(g: string): string {
  const [y, a, d] = g.split("-");
  return `${d}.${a}.${y}`;
}

// Baslangic-bitis arasindaki IS GUNU (hafta sonu ve resmi tatil sayilmaz). Yarim gun yalniz tek gunde 0,5.
export function isGunuSay(baslangic: string, bitis: string, yarimGun = false): number {
  if (!baslangic || !bitis || bitis < baslangic) return 0;
  let sayi = 0;
  for (let t = ogle(baslangic); t <= ogle(bitis); t += GUN) {
    if (!tatilAdi(new Date(t).toISOString().slice(0, 10))) sayi += 1;
  }
  return yarimGun && baslangic === bitis && sayi === 1 ? 0.5 : sayi;
}

// 4857 sayili Kanun m.53: hizmet suresi 1-5 yil (5 dahil) 14, 5'ten fazla 15'ten az 20, 15 ve uzeri 26 gun.
export function yillikHakGunu(tamamlananYil: number): number {
  if (tamamlananYil < 1) return 0;
  if (tamamlananYil <= 5) return 14;
  return tamamlananYil < 15 ? 20 : 26;
}

export function tamamlananYil(iseGiris: string, bugun: string): number {
  const [y1, a1, d1] = iseGiris.split("-").map(Number);
  const [y2, a2, d2] = bugun.split("-").map(Number);
  let yil = y2 - y1;
  if (a2 < a1 || (a2 === a1 && d2 < d1)) yil -= 1;
  return Math.max(0, yil);
}

// Ise giristen bugune kazanilan toplam yillik izin gunu.
export function kazanilanYillikHak(iseGiris: string | null, bugun: string): number {
  if (!iseGiris) return 0;
  const n = tamamlananYil(iseGiris, bugun);
  let toplam = 0;
  for (let i = 1; i <= n; i++) toplam += yillikHakGunu(i);
  return toplam;
}

export type Bakiye = { kazanilan: number; duzeltme: number; kullanilan: number; bekleyen: number; kalan: number };

export function bakiyeHesapla(p: { kazanilan: number; duzeltme: number; kullanilan: number; bekleyen: number }): Bakiye {
  return { ...p, kalan: p.kazanilan + p.duzeltme - p.kullanilan };
}

export const gunMetni = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

export type Iz = { t: string; kim: string; ozet: string };
export const izYaz = (kim: string, ozet: string): Iz => ({ t: new Date().toISOString(), kim, ozet });
