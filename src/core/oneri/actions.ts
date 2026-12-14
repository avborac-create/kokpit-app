"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { pushGonder } from "@/core/bildirim/push";
import { claudeOturumuBaslat, oturumTalimati } from "./oturum-baslat";

// Kotuye kullanimi onlemek icin gunluk sinir (yonetici haric).
const GUNLUK_SINIR = 10;
const TURLER = ["Hata", "Yeni özellik", "Görünüm", "Kolaylaştır"];

export async function oneriGonder(formData: FormData): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) {
    return { hata: "Giriş yapmalısınız." };
  }

  const metin = String(formData.get("metin") ?? "").trim();
  const sayfaYolu = String(formData.get("sayfaYolu") ?? "").trim();
  const gorselVeriHam = String(formData.get("gorselVeri") ?? "").trim();

  if (!metin) {
    return { hata: "Öneri metni zorunludur." };
  }
  const turHam = String(formData.get("tur") ?? "");
  const tur = TURLER.includes(turHam) ? turHam : null;
  const oge = String(formData.get("oge") ?? "").trim().slice(0, 200) || null;

  if (!silebilirMi(kullanici.rol)) {
    const bugun = new Date();
    bugun.setHours(0, 0, 0, 0);
    const sayi = await prisma.oneri.count({ where: { kullaniciId: kullanici.kullaniciId, olusturmaTarihi: { gte: bugun } } });
    if (sayi >= GUNLUK_SINIR) return { hata: `Günlük ${GUNLUK_SINIR} öneri sınırına ulaştınız; yarın tekrar deneyin.` };
  }

  const olusan = await prisma.oneri.create({
    data: {
      tur,
      oge,
      kullaniciId: kullanici.kullaniciId,
      metin,
      sayfaYolu: sayfaYolu || "/",
      gorselVeri: gorselVeriHam || null,
    },
  });

  // Yonetici onerisi: ayri onay sureci olmadan dogrudan Claude oturumuna gider.
  // Basarisiz olursa oneri kaybolmaz; Gelistirmeler panosunda "Talep" olarak bekler (sonradan elle baslatilir).
  if (silebilirMi(kullanici.rol)) {
    const sonuc = await claudeOturumuBaslat(
      oturumTalimati({ metin, tur, oge, sayfaYolu: sayfaYolu || "/", gonderen: kullanici.adSoyad }),
    );
    const g = await prisma.gelistirme.create({
      data: {
        baslik: (metin.split("\n")[0] || "Yerinde öneri").slice(0, 120),
        aciklama: `${metin}\n\n${[tur && `Tür: ${tur}`, oge && `Öğe: ${oge}`, `Sayfa: ${sayfaYolu || "/"}`].filter(Boolean).join(" · ")}`.slice(0, 2000),
        modul: (sayfaYolu || "/").slice(0, 100),
        akis: sonuc.baslatildi ? "YAPILIYOR" : "TALEP",
        olusturanId: kullanici.kullaniciId,
        gecmis: [{ t: new Date().toISOString(), kim: kullanici.adSoyad, ozet: `Yerinde öneriden oluştu · ${sonuc.not}` }],
      },
    });
    await prisma.oneri.update({
      where: { id: olusan.id },
      data: { gelistirmeId: g.id, oturumDurumu: sonuc.baslatildi ? "BASLATILDI" : "HATA", oturumNotu: sonuc.not },
    });
    revalidatePath("/kokpit/gelistirmeler");
    revalidatePath("/kokpit/oneriler");
    revalidatePath("/kokpit/onerilerim");
    return sonuc.baslatildi ? {} : { hata: `Öneri kaydedildi ama ${sonuc.not} Geliştirmeler panosunda "Talep" olarak bekliyor.` };
  }

  // Yoneticilere anlik bildirim (gonderenin kendisi yoneticiyse ona gitmez).
  const yoneticiler = await prisma.kullanici.findMany({ where: { aktifMi: true, rol: "YONETICI", id: { not: kullanici.kullaniciId } }, select: { id: true } });
  await pushGonder(yoneticiler.map((y) => y.id), { baslik: `Yeni öneri · ${kullanici.adSoyad}`, metin: metin.slice(0, 150), url: "/kokpit/oneriler", etiket: "oneri" });
  revalidatePath("/kokpit/oneriler");
  revalidatePath("/kokpit/onerilerim");
  return {};
}

export async function oneriIslendiIsaretle(id: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.oneri.update({ where: { id }, data: { islendiMi: true } });
  revalidatePath("/kokpit/oneriler");
}

export async function oneriSil(id: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.oneri.delete({ where: { id } });
  revalidatePath("/kokpit/oneriler");
}

// ---- Uygulama ici gelistirme talebi akisi ----
// Hata payi: gonderen kendi onerisini duzeltebilir (eski metin izde kalir) ve geri cekebilir
// (silinmez; geri alinabilir). Yonetici oneriyi "Gelistirmeler" paneline cevirir; baglanti kaldirilabilir.
// Bagli gelistirme Yayinda/Reddedildi olunca oneri otomatik "islendi" olur (bkz. gelistirmeler/actions.ts).

async function sahibiOneri(id: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Giriş yapmalısınız.");
  const o = await prisma.oneri.findUnique({ where: { id } });
  if (!o || o.kullaniciId !== kullanici.kullaniciId) throw new Error("Öneri bulunamadı.");
  return { kullanici, o };
}

export async function oneriDuzelt(id: string, metin: string): Promise<{ hata?: string }> {
  try {
    const { o } = await sahibiOneri(id);
    if (o.gelistirmeId) throw new Error("Öneri geliştirmeye alındı; değişiklik için yöneticiye not düşün.");
    if (o.geriCekildi) throw new Error("Geri çekilmiş öneri düzeltilemez; önce geri alın.");
    const yeni = metin.trim().slice(0, 2000);
    if (!yeni) throw new Error("Metin boş olamaz.");
    const eski = Array.isArray(o.eskiMetinler) ? o.eskiMetinler : [];
    await prisma.oneri.update({
      where: { id },
      data: { metin: yeni, duzenlendi: new Date(), eskiMetinler: [...eski, { t: new Date().toISOString(), metin: o.metin }] },
    });
    revalidatePath("/kokpit/onerilerim");
    revalidatePath("/kokpit/oneriler");
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Düzeltilemedi." };
  }
}

export async function oneriGeriCek(id: string, geriCek: boolean): Promise<{ hata?: string }> {
  try {
    const { o } = await sahibiOneri(id);
    if (geriCek && o.gelistirmeId) throw new Error("Öneri geliştirmeye alındı; geri çekmek için yöneticiye not düşün.");
    await prisma.oneri.update({ where: { id }, data: { geriCekildi: geriCek ? new Date() : null } });
    revalidatePath("/kokpit/onerilerim");
    revalidatePath("/kokpit/oneriler");
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem yapılamadı." };
  }
}

export async function oneriGelistirmeyeCevir(id: string): Promise<{ hata?: string }> {
  try {
    const k = await mevcutKullanici();
    if (!k || !silebilirMi(k.rol)) throw new Error("Bu işlem için yetkiniz yok.");
    const o = await prisma.oneri.findUnique({ where: { id }, include: { kullanici: true } });
    if (!o) throw new Error("Öneri bulunamadı.");
    if (o.gelistirmeId) throw new Error("Zaten geliştirmeye çevrilmiş.");
    if (o.geriCekildi) throw new Error("Gönderen bu öneriyi geri çekmiş.");
    const ek = [o.tur && `Tür: ${o.tur}`, o.oge && `Seçilen öğe: ${o.oge}`, `Sayfa: ${o.sayfaYolu}`].filter(Boolean).join(" · ");
    const ilkSatir = o.metin.split("\n")[0].trim();
    const g = await prisma.gelistirme.create({
      data: {
        baslik: ilkSatir.slice(0, 120) || "Uygulama içi öneri",
        aciklama: `${o.metin}\n\n${ek}`.slice(0, 2000),
        modul: o.sayfaYolu.slice(0, 100),
        olusturanId: k.kullaniciId,
        gecmis: [{ t: new Date().toISOString(), kim: k.adSoyad, ozet: `Uygulama içi öneriden oluşturuldu (gönderen: ${o.kullanici.adSoyad})` }],
      },
    });
    await prisma.oneri.update({ where: { id }, data: { gelistirmeId: g.id } });
    await pushGonder([o.kullaniciId], { baslik: "Öneriniz geliştirmeye alındı", metin: o.metin.slice(0, 120), url: "/kokpit/onerilerim", etiket: "oneri" });
    revalidatePath("/kokpit/oneriler");
    revalidatePath("/kokpit/gelistirmeler");
    revalidatePath("/kokpit/onerilerim");
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Çevrilemedi." };
  }
}

export async function oneriBaglantisiniKaldir(id: string): Promise<{ hata?: string }> {
  try {
    const k = await mevcutKullanici();
    if (!k || !silebilirMi(k.rol)) throw new Error("Bu işlem için yetkiniz yok.");
    await prisma.oneri.update({ where: { id }, data: { gelistirmeId: null, islendiMi: false } });
    revalidatePath("/kokpit/oneriler");
    revalidatePath("/kokpit/onerilerim");
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaldırılamadı." };
  }
}
