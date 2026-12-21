import { odemeAyariGetir } from "@/modules/dava-dosyasi/lib/odeme-ayari-actions";
import { ibanBicimle } from "@/modules/dava-dosyasi/lib/odeme-ayari";
import type { HesapSecenegi } from "../components/talep-formu";

// Büronun kayıtlı ödeme hesapları (Hesap Özeti formuyla ortak ayar); talep metnine yazılacak biçimde.
export async function odemeHesapSecenekleri(): Promise<HesapSecenegi[]> {
  const ayar = await odemeAyariGetir();
  return ayar.hesaplar
    .filter((h) => !h.kaldirildi)
    .map((h) => ({ id: h.id, etiket: `${h.hesapSahibi} · ${h.banka}`, metin: `Alıcı: ${h.hesapSahibi}\nBanka: ${h.banka}\nIBAN: ${ibanBicimle(h.iban)}` }));
}
