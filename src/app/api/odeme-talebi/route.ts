import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";
import { GENEL_GRUP_ETIKETI, GENEL_GRUP_ID, masrafDokumu } from "@/modules/dava-dosyasi/lib/odeme-talebi";
import { hesapBul } from "@/modules/dava-dosyasi/lib/odeme-ayari";
import { muvekkilDosyalari } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { odemeAyariGetir } from "@/modules/dava-dosyasi/lib/odeme-ayari-actions";
import { odemeTalebiPdfUret } from "@/modules/dava-dosyasi/lib/odeme-talebi-pdf";
import {
  EK_AZAMI_ADET,
  EK_AZAMI_TOPLAM_BAYT,
  ekGorunenAd,
  ekTuruBul,
  ekleriBirlestir,
  type EkDosya,
} from "@/modules/dava-dosyasi/lib/odeme-talebi-ekler";

export const runtime = "nodejs";

function metin(fd: FormData, alan: string): string {
  return String(fd.get(alan) ?? "").trim();
}

// Müvekkile gönderilecek "Müvekkil Hesap Özeti" belgesini (A4 PDF) üretir.
export async function POST(request: Request) {
  if (!(await mevcutKullanici())) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const fd = await request.formData();

  const musteriId = metin(fd, "musteriId");
  const musteri = await prisma.musteri.findUnique({ where: { id: musteriId }, select: { adSoyadUnvan: true } });
  if (!musteri) return NextResponse.json({ hata: "Müvekkil bulunamadı" }, { status: 404 });

  const basliklar = fd.getAll("satirBaslik").map(String);
  const aciklamalar = fd.getAll("satirAciklama").map(String);
  const tutarlar = fd.getAll("satirTutar").map((t) => Number(String(t).replace(",", ".")));
  // Kalemin dokumu: toplami kalem tutariyla tutmuyorsa (tutar elle degistirildiyse) yazilmaz.
  const altlar = fd.getAll("satirAlt").map(String);
  const altSatirlar = (i: number) => {
    try {
      const liste = JSON.parse(altlar[i] || "[]") as { ad?: unknown; tutar?: unknown }[];
      const temiz = liste.slice(0, 20).map((x) => ({ ad: String(x.ad ?? "").slice(0, 200), tutar: Number(x.tutar) }));
      return temiz.length && Math.abs(temiz.reduce((t, x) => t + x.tutar, 0) - tutarlar[i]) < 0.01 ? temiz : undefined;
    } catch {
      return undefined;
    }
  };
  // Birden fazla dosya dahilse her satir hangi dosyaya ait oldugunu tasir; dosya adlari sunucuda kayittan okunur.
  const grupIdleri = fd.getAll("satirGrup").map(String);
  const dosyalar = await muvekkilDosyalari(musteriId);
  const dosyaBul = new Map(dosyalar.map((d) => [d.id, d]));
  const grupGecerli = (g: string) => g === GENEL_GRUP_ID || dosyaBul.has(g);
  const satirlar = basliklar
    .map((baslik, i) => ({ baslik: baslik.trim(), aciklama: (aciklamalar[i] ?? "").trim(), tutar: tutarlar[i], altSatirlar: altSatirlar(i), grupId: grupGecerli(grupIdleri[i] ?? "") ? grupIdleri[i] : undefined }))
    .filter((x) => x.baslik && Number.isFinite(x.tutar) && x.tutar !== 0)
    .slice(0, 30);
  if (satirlar.length === 0) return NextResponse.json({ hata: "En az bir tutar satırı gerekli." }, { status: 400 });

  // Ek belgeler (PDF / resim): belgenin sonuna EK-1, EK-2... olarak eklenir.
  const ekDosyalari = fd.getAll("ek").filter((x): x is File => x instanceof File && x.size > 0);
  if (ekDosyalari.length > EK_AZAMI_ADET) return NextResponse.json({ hata: `En çok ${EK_AZAMI_ADET} ek yüklenebilir.` }, { status: 400 });
  if (ekDosyalari.reduce((t, x) => t + x.size, 0) > EK_AZAMI_TOPLAM_BAYT) {
    return NextResponse.json({ hata: "Ekler toplamda 4 MB'ı aşamaz." }, { status: 413 });
  }
  const ekler: EkDosya[] = [];
  for (const dosya of ekDosyalari) {
    const tur = ekTuruBul(dosya.name, dosya.type);
    if (!tur) return NextResponse.json({ hata: `${dosya.name}: bu dosya türü eklenemez (PDF, HTML ya da resim olmalı).` }, { status: 415 });
    ekler.push({ ad: ekGorunenAd(dosya.name), tur, bayt: new Uint8Array(await dosya.arrayBuffer()) });
  }

  const gruplar = [...new Set(satirlar.map((x) => x.grupId).filter((g): g is string => !!g))].map((id) => ({
    id,
    etiket: id === GENEL_GRUP_ID ? GENEL_GRUP_ETIKETI : (dosyaBul.get(id)?.etiket ?? ""),
    ayrinti: id === GENEL_GRUP_ID ? "" : (dosyaBul.get(id)?.ayrinti ?? ""),
  }));
  // Masraf dokumu yalniz secilen dosyalar icin (dosya secimi yoksa muvekkilin tum dosyalari).
  const seciliDosyalar = fd.getAll("dosyaId").map(String).filter((g) => dosyaBul.has(g));
  const dokum = metin(fd, "dokum") === "1" ? await masrafDokumu(musteriId, seciliDosyalar.length ? seciliDosyalar : undefined) : null;
  const sonOdeme = metin(fd, "sonOdemeTarihi");

  // QR yalniz belgedeki IBAN kayitli hesapla birebir ayniysa eklenir.
  const ayar = await odemeAyariGetir();
  const qr = hesapBul(ayar, metin(fd, "iban"))?.qr ?? null;

  // Belge ve dosya adi: "Müv. Hesap Özeti - Ad Soyad - 07.12.26"
  const kisaTarih = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date());
  const adParcasi = musteri.adSoyadUnvan.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  const belgeAdi = `Müv. Hesap Özeti - ${adParcasi} - ${kisaTarih}`;

  const anaPdf = await odemeTalebiPdfUret({
    belgeAdi,
    musteriAdi: musteri.adSoyadUnvan,
    hitap: ["Bey", "Hanım"].includes(metin(fd, "hitap")) ? metin(fd, "hitap") : "",
    olusturmaTarihi: new Date().toISOString(),
    sonOdemeTarihi: /^\d{4}-\d{2}-\d{2}$/.test(sonOdeme) ? sonOdeme : null,
    satirlar,
    gruplar,
    ekler: ekler.map((e) => e.ad),
    masrafDokumu: dokum,
    banka: metin(fd, "banka").slice(0, 80),
    iban: metin(fd, "iban").slice(0, 60),
    hesapSahibi: metin(fd, "hesapSahibi").slice(0, 120),
    aciklamaKodu: metin(fd, "aciklamaKodu").slice(0, 60),
    not: metin(fd, "not").slice(0, 600),
    qr,
    kase: metin(fd, "kase") === "1" ? ayar.kase : null,
  });

  let pdf: Uint8Array;
  try {
    pdf = await ekleriBirlestir(new Uint8Array(anaPdf), ekler);
  } catch {
    return NextResponse.json({ hata: "Bir ek okunamadı (şifreli ya da bozuk PDF olabilir)." }, { status: 422 });
  }

  const kullanici = await mevcutKullanici();
  const kayit = await prisma.hesapOzetiKaydi.create({
    data: { musteriId, olusturanId: kullanici?.kullaniciId ?? null, sorumluId: kullanici?.kullaniciId ?? null, konu: satirlar.filter((x) => x.tutar > 0).map((x) => x.baslik).join(", ").slice(0, 300), toplam: Math.round(satirlar.reduce((t, x) => t + x.tutar, 0) * 100) / 100 },
    select: { id: true },
  });
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "X-Hesap-Ozeti-Id": kayit.id,
      "Content-Type": "application/pdf",
      // Basliklar yalniz ASCII tasir; Turkce ad filename* ile gider.
      "Content-Disposition": `inline; filename="Muv-Hesap-Ozeti.pdf"; filename*=UTF-8''${encodeURIComponent(`${belgeAdi}.pdf`)}`,
      "Cache-Control": "no-store",
    },
  });
}
