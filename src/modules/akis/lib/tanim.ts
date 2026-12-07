import { ilkIsGunu } from "@/core/tarih/is-gunu";

// Dosya akislarinin istemci ve sunucuda ortak tipleri ve kurallari.
// Bir akis = bir secenek listesi. YARGILAMA mevcut "Dosya durumu" cizgisidir; IHTAR hazir
// gelir; yonetici "akis_..." anahtarli yeni akislar kurabilir.
export const YARGILAMA = "dosya_durum_kodu";
export const IHTAR = "ihtar_durum_kodu";
export const OZEL_ON_EKI = "akis_";
export const VARSAYILAN_ON_EKI = "varsayilanTur:";

export type AkisListesi = { anahtar: string; ad: string; aciklama: string | null };

export const akisAdi = (a: AkisListesi) => (a.anahtar === YARGILAMA ? "Yargılama akışı" : a.ad);

// Bu akisi varsayilan kullanan dosya turu kodlari.
export const varsayilanTurler = (a: AkisListesi) =>
  a.aciklama?.startsWith(VARSAYILAN_ON_EKI) ? a.aciklama.slice(VARSAYILAN_ON_EKI.length).split(",").filter(Boolean) : [];

// Sira: dosyada elle secilen akis > ture atanmis varsayilan > ihtar dosyasinda ihtar > yargilama.
export function akisBelirle(secilen: string | null, turKodu: string | null, listeler: AkisListesi[]): string {
  if (secilen && listeler.some((l) => l.anahtar === secilen)) return secilen;
  const atanan = turKodu ? listeler.find((l) => varsayilanTurler(l).includes(turKodu)) : undefined;
  if (atanan) return atanan.anahtar;
  return turKodu === "ihtar_dosyasi" && listeler.some((l) => l.anahtar === IHTAR) ? IHTAR : YARGILAMA;
}

export type AkisIzi = {
  t: string; // kaydin yazildigi an (ISO)
  kim: string;
  akis: string; // akis anahtari
  asama: string; // asama kodu
  ad: string; // asamanin o anki adi
  islem: "gecis" | "bilgi" | "geri" | "akis"; // akis: baska akisa gecildi
  oncekiId: string | null; // gecisten / akis degisiminden onceki durum
  tarih: string | null; // olayin tarihi, yyyy-mm-dd
  not: string | null;
};

export type IhtarVerisi = {
  yol: string | null;
  noterlik: string | null;
  yevmiyeNo: string | null;
  kepAdresi: string | null;
  kepGonderimNo: string | null;
  barkodNo: string | null;
  gonderimTarihi: string | null; // yyyy-mm-dd
  muhatap: string | null;
  tebligDurumu: string | null;
  tebligTarihi: string | null;
  cevapSuresiGun: number | null;
  cevapGeldi: boolean;
  not: string | null;
};

export type AkisAsamasi = { id: string; kod: string; etiket: string; aktifMi: boolean };

// Teblig tarihine cevap suresi eklenir (teblig gunu sayilmaz); son gun tatilse ilk is gunune uzar.
export function sureSonu(tebligTarihi: string | null, gun: number | null): string | null {
  if (!tebligTarihi || gun === null) return null;
  const t = new Date(`${tebligTarihi}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + gun);
  return ilkIsGunu(t.toISOString().slice(0, 10));
}
