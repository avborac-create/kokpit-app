"use server";

import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { BURO_SAHIBI } from "./cari-gorunum";
import { ODEME_AYARI_ANAHTARI, ibanBicimle, ibanGecerliMi, ibanSade, odemeAyariCozumle, type OdemeAyari } from "./odeme-ayari";

// Hata mesajı fırlatılmaz, döndürülür (canlıda fırlatılan mesaj gizlenir).
export type OdemeAyariSonucu = { ayar: OdemeAyari } | { hata: string };

const anahtar = ODEME_AYARI_ANAHTARI;
const where = { sahip_anahtar: { sahip: BURO_SAHIBI, anahtar } };
const AZAMI_GORSEL = 700_000;

export async function odemeAyariGetir(): Promise<OdemeAyari> {
  if (!(await mevcutKullanici())) return odemeAyariCozumle(null);
  const kayit = await prisma.ekranTercihi.findUnique({ where });
  return odemeAyariCozumle(kayit?.deger);
}

// IBAN ve imza değişikliği yalnız yönetici / finans yetkilisine açıktır; her değişikliğin izi tutulur.
async function degistir(islem: (ayar: OdemeAyari) => string | { hata: string }): Promise<OdemeAyariSonucu> {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !(await ekonomiDuzenleyebilirMi())) return { hata: "Bu işlem için yönetici ya da finans yetkilisi olmanız gerekir." };
  const ayar = structuredClone(await odemeAyariGetir());
  const ozet = islem(ayar);
  if (typeof ozet !== "string") return ozet;
  ayar.surum += 1;
  ayar.iz = [{ t: new Date().toISOString(), kim: kullanici.adSoyad, ozet }, ...ayar.iz].slice(0, 50);
  const deger = JSON.stringify(ayar);
  await prisma.ekranTercihi.upsert({ where, create: { sahip: BURO_SAHIBI, anahtar, deger }, update: { deger } });
  return { ayar };
}

export async function odemeHesabiKaydet(girdi: { id: string | null; hesapSahibi: string; banka: string; iban: string }): Promise<OdemeAyariSonucu> {
  const hesapSahibi = girdi.hesapSahibi.trim().slice(0, 120);
  const banka = girdi.banka.trim().slice(0, 80);
  if (!hesapSahibi || !banka) return { hata: "Hesap sahibi ve banka adını yazın." };
  if (!ibanGecerliMi(girdi.iban)) return { hata: "IBAN hatalı görünüyor (TR ile başlayan 26 hane). Kontrol edin." };
  const iban = ibanBicimle(girdi.iban);
  return degistir((ayar) => {
    const ayni = ayar.hesaplar.find((h) => ibanSade(h.iban) === ibanSade(iban));
    const hedef = girdi.id ? ayar.hesaplar.find((h) => h.id === girdi.id) : ayni;
    if (girdi.id && !hedef) return { hata: "Hesap bulunamadı; sayfayı yenileyin." };
    if (ayni && hedef && ayni.id !== hedef.id) return { hata: "Bu IBAN başka bir kayıtlı hesapta var." };
    if (!hedef) {
      ayar.hesaplar.push({ id: crypto.randomUUID(), hesapSahibi, banka, iban, qr: null, kaldirildi: false });
      return `Hesap eklendi: ${banka} ${iban}`;
    }
    const eskiIban = hedef.iban;
    if (ibanSade(eskiIban) !== ibanSade(iban)) hedef.qr = null; // eski QR eski IBAN'a aittir
    Object.assign(hedef, { hesapSahibi, banka, iban, kaldirildi: false });
    return `Hesap güncellendi: ${banka} ${eskiIban} > ${iban}`;
  });
}

export async function odemeHesabiKaldir(id: string, kaldirildi: boolean): Promise<OdemeAyariSonucu> {
  return degistir((ayar) => {
    const h = ayar.hesaplar.find((x) => x.id === id);
    if (!h) return { hata: "Hesap bulunamadı; sayfayı yenileyin." };
    h.kaldirildi = kaldirildi;
    return `${kaldirildi ? "Hesap listeden kaldırıldı" : "Hesap geri alındı"}: ${h.banka} ${h.iban}`;
  });
}

const gorselGecerliMi = (g: string | null) => g === null || (g.length <= AZAMI_GORSEL && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(g));

export async function odemeQrKaydet(id: string, qr: string | null): Promise<OdemeAyariSonucu> {
  if (!gorselGecerliMi(qr)) return { hata: "Görsel kaydedilemedi (PNG ya da JPG, küçük boyutlu olmalı)." };
  return degistir((ayar) => {
    const h = ayar.hesaplar.find((x) => x.id === id);
    if (!h) return { hata: "Hesap bulunamadı; sayfayı yenileyin." };
    h.qr = qr;
    return `${qr ? "QR görseli yüklendi" : "QR görseli kaldırıldı"}: ${h.banka} ${h.iban}`;
  });
}

export async function odemeKaseKaydet(kase: string | null): Promise<OdemeAyariSonucu> {
  if (!gorselGecerliMi(kase)) return { hata: "Görsel kaydedilemedi (PNG ya da JPG, küçük boyutlu olmalı)." };
  return degistir((ayar) => {
    if (ayar.kase) ayar.oncekiKase = ayar.kase;
    ayar.kase = kase;
    return kase ? "Kaşe/imza yüklendi" : "Kaşe/imza kaldırıldı";
  });
}

export async function odemeKaseGeriAl(): Promise<OdemeAyariSonucu> {
  return degistir((ayar) => {
    if (!ayar.oncekiKase) return { hata: "Geri alınacak önceki görsel yok." };
    [ayar.kase, ayar.oncekiKase] = [ayar.oncekiKase, ayar.kase];
    return "Önceki kaşe/imza geri alındı";
  });
}
