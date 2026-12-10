import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";
import { DURUMLAR, tarihMetni, turAdi } from "@/modules/personel-izin/lib/hesap";
import { izinFormuPdfUret } from "@/modules/personel-izin/lib/form-pdf";
import { bakiyeleriGetir } from "@/modules/personel-izin/lib/veri";

export const runtime = "nodejs";

// Logolu, A4 izin talep formu. Yalniz kaydin sahibi ve yonetici indirebilir.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await mevcutKullanici();
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { id } = await params;
  const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { id: true, kullaniciId: true, tur: true, baslangic: true, bitis: true, yarimGun: true, gunSayisi: true, gerekce: true, vekilId: true, iletisim: true, durum: true, kararVerenId: true, kararTarihi: true, kararNotu: true, olusturmaTarihi: true } });
  if (!t || (t.kullaniciId !== k.kullaniciId && k.rol !== "YONETICI")) return NextResponse.json({ hata: "Bulunamadı" }, { status: 404 });
  const kisiIdleri = [t.kullaniciId, t.kararVerenId].filter((x): x is string => !!x);
  const kisiler = await prisma.kullanici.findMany({ where: { id: { in: kisiIdleri } }, select: { id: true, adSoyad: true, unvan: true } });
  const ad = (i: string | null) => kisiler.find((x) => x.id === i)?.adSoyad ?? null;
  const personel = kisiler.find((x) => x.id === t.kullaniciId);
  const bak = (await bakiyeleriGetir([t.kullaniciId])).get(t.kullaniciId);
  const gun = Number(t.gunSayisi);
  // Kalan: onayli yillik izinler dusulmus; bu izin yillik ve henuz onayli degilse o da dusulur (form bekleyen talep icin de dogru gorunsun).
  const buIzinDusulecek = t.tur === "YILLIK" && t.durum === "BEKLIYOR" ? gun : 0;
  const pdf = await izinFormuPdfUret({
    formNo: `IZ-${t.id.slice(-6).toUpperCase()}`,
    olusturma: tarihMetni(t.olusturmaTarihi),
    personel: personel?.adSoyad ?? "—",
    unvan: personel?.unvan ?? null,
    tur: t.tur,
    baslangic: tarihMetni(t.baslangic),
    bitis: tarihMetni(t.bitis),
    gunSayisi: gun,
    yarimGun: t.yarimGun,
    adresTelefon: t.iletisim,
    durumAdi: DURUMLAR[t.durum as keyof typeof DURUMLAR]?.ad ?? t.durum,
    kararVeren: ad(t.kararVerenId),
    kararTarihi: t.kararTarihi ? tarihMetni(t.kararTarihi) : null,
    kararNotu: t.kararNotu,
    // Gecmiste kullanilan izinler girilmeden (acilis duzeltmesi yokken) hesaplanan bakiye sisik olur;
    // imzalanacak belgeye yazilmaz, satirlar bos birakilir.
    bakiye: bak?.iseGiris && bak.duzeltme !== 0 ? { devreden: bak.duzeltme, hakEdilen: bak.kazanilan, kalan: bak.kazanilan + bak.duzeltme - bak.kullanilan - buIzinDusulecek } : null,
  });
  const dosyaAdi = `İzin Formu - ${personel?.adSoyad ?? ""} - ${tarihMetni(t.baslangic)} (${turAdi(t.tur)}).pdf`;
  return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(dosyaAdi)}` } });
}
