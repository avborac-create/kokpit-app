// Müvekkilden ödeme isteme formunun büro ortak ayarı: kayıtlı banka hesapları (QR görseliyle) ve kaşe/imza.
// ekran_tercihleri tablosunda tek JSON satırı olarak durur (sahip "buro"). Burada yalnız tip ve saf işlevler var.

export const ODEME_AYARI_ANAHTARI = "odeme-talebi-ayari";

export type OdemeHesabi = {
  id: string;
  hesapSahibi: string;
  banka: string;
  iban: string;
  qr: string | null; // data:image/...
  kaldirildi: boolean; // silinmez; listeden kaldırılır, geri alınabilir
};

export type OdemeAyari = {
  hesaplar: OdemeHesabi[];
  kase: string | null;
  oncekiKase: string | null;
  surum: number;
  iz: { t: string; kim: string; ozet: string }[];
};

export const BOS_ODEME_AYARI: OdemeAyari = { hesaplar: [], kase: null, oncekiKase: null, surum: 0, iz: [] };

export function odemeAyariCozumle(deger: string | null | undefined): OdemeAyari {
  if (!deger) return BOS_ODEME_AYARI;
  try {
    return { ...BOS_ODEME_AYARI, ...(JSON.parse(deger) as Partial<OdemeAyari>) };
  } catch {
    return BOS_ODEME_AYARI;
  }
}

export const ibanSade = (iban: string) => iban.replace(/\s+/g, "").toUpperCase();

export const ibanBicimle = (iban: string) => ibanSade(iban).replace(/(.{4})/g, "$1 ").trim();

// TR IBAN: 26 karakter ve mod-97 denetimi (tek hane yanlış yazılırsa yakalar).
export function ibanGecerliMi(iban: string): boolean {
  const s = ibanSade(iban);
  if (!/^TR\d{24}$/.test(s)) return false;
  const sayisal = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (h) => String(h.charCodeAt(0) - 55));
  let kalan = 0;
  for (const rakam of sayisal) kalan = (kalan * 10 + Number(rakam)) % 97;
  return kalan === 1;
}

export const hesapBul = (ayar: OdemeAyari, iban: string) =>
  ibanSade(iban) ? (ayar.hesaplar.find((h) => !h.kaldirildi && ibanSade(h.iban) === ibanSade(iban)) ?? null) : null;
