"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { gunGecerliMi, eksikler, DILEKCE_GEREKSIZ, gunBasligi, type Hazirlik } from "./ortak";
import { gunTarihi } from "./veri";

type Tx = Omit<typeof prisma, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;
type Sonuc = { hata?: string };

async function oturum() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function anahtarCoz(anahtar: string): { tur: "d" | "t"; id: string } | null {
  const [tur, id] = anahtar.split(":");
  return (tur === "d" || tur === "t") && id ? { tur, id } : null;
}

async function durumOku(tx: Tx, anahtar: string, gun: string): Promise<Hazirlik | null> {
  const c = anahtarCoz(anahtar);
  if (!c) return null;
  const sahip =
    c.tur === "d"
      ? await tx.davaDosyasi.findUnique({ where: { id: c.id }, select: { sorumluAvukatId: true } }).then((d) => d && { sorumluId: d.sorumluAvukatId })
      : await tx.takvimOgesi.findUnique({ where: { id: c.id }, select: { sorumluId: true } });
  if (!sahip) return null;
  const h = await tx.durusmaHazirligi.findUnique({ where: { anahtar_gun: { anahtar, gun: gunTarihi(gun) } } });
  return {
    sorumluId: sahip.sorumluId,
    katilim: (h?.katilim as Hazirlik["katilim"]) ?? null,
    katilanId: h?.katilanId ?? null,
    katilanDis: h?.katilanDis ?? null,
    sekil: (h?.sekil as Hazirlik["sekil"]) ?? null,
    dilekce: h?.dilekce ?? null,
    dilekceSunuldu: h?.dilekceSunuldu ?? false,
    notlar: h?.notlar ?? null,
  };
}

async function durumYaz(tx: Tx, anahtar: string, gun: string, yeni: Hazirlik, onceki: Hazirlik, kullaniciId: string) {
  const c = anahtarCoz(anahtar)!;
  const { sorumluId, ...alanlar } = yeni;
  if (sorumluId !== onceki.sorumluId) {
    if (c.tur === "d") await tx.davaDosyasi.update({ where: { id: c.id }, data: { sorumluAvukatId: sorumluId } });
    else await tx.takvimOgesi.update({ where: { id: c.id }, data: { sorumluId } });
  }
  const veri = { ...alanlar, guncelleyenId: kullaniciId };
  await tx.durusmaHazirligi.upsert({
    where: { anahtar_gun: { anahtar, gun: gunTarihi(gun) } },
    create: { anahtar, gun: gunTarihi(gun), ...veri },
    update: veri,
  });
  // Eksik kalmadiysa acilan gorev kendiliginden kapanir.
  if (eksikler(yeni).length === 0) {
    await tx.is.updateMany({
      where: { kaynak: `durusma-listesi:${anahtar}:${gun}`, durum: { not: "TAMAMLANDI" } },
      data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() },
    });
  }
}

function temizle(g: Hazirlik): Hazirlik {
  const metin = (s: string | null, n: number) => s?.trim().slice(0, n) || null;
  const katilim = g.katilim === "KATILACAK" || g.katilim === "KATILMAYACAK" ? g.katilim : null;
  const katiliyor = katilim === "KATILACAK";
  const dilekce = metin(g.dilekce, 80);
  const katilanId = katiliyor ? metin(g.katilanId, 40) : null;
  return {
    sorumluId: metin(g.sorumluId, 40),
    katilim,
    katilanId,
    katilanDis: katiliyor && !katilanId ? metin(g.katilanDis, 80) : null,
    sekil: katiliyor && (g.sekil === "FIZIKI" || g.sekil === "E_DURUSMA") ? g.sekil : null,
    dilekce,
    dilekceSunuldu: !!dilekce && dilekce !== DILEKCE_GEREKSIZ && g.dilekceSunuldu === true,
    notlar: metin(g.notlar, 500),
  };
}

function yenile() {
  revalidatePath("/kokpit/durusma-listesi");
  revalidatePath("/kokpit/isler");
  revalidatePath("/kokpit/takvim");
}

export async function durusmaHazirligiKaydet(anahtar: string, gun: string, girdi: Hazirlik): Promise<Sonuc> {
  const k = await oturum();
  if (!gunGecerliMi(gun) || !anahtarCoz(anahtar)) return { hata: "Geçersiz duruşma kaydı." };
  const yeni = temizle(girdi);
  const tamam = await prisma.$transaction(async (tx) => {
    const onceki = await durumOku(tx, anahtar, gun);
    if (!onceki) return false;
    if (JSON.stringify(temizle(onceki)) === JSON.stringify(yeni)) return true;
    await durumYaz(tx, anahtar, gun, yeni, onceki, k.kullaniciId);
    await tx.durusmaHazirlikIzi.create({
      data: { anahtar, gun: gunTarihi(gun), kullaniciId: k.kullaniciId, onceki, sonraki: yeni },
    });
    return true;
  });
  if (!tamam) return { hata: "Duruşma kaydı bulunamadı; sayfayı yenileyin." };
  yenile();
  return {};
}

// Son degisikligi geri alir; ust uste basildikca daha eskiye gider.
export async function durusmaHazirligiGeriAl(anahtar: string, gun: string): Promise<Sonuc> {
  const k = await oturum();
  if (!gunGecerliMi(gun) || !anahtarCoz(anahtar)) return { hata: "Geçersiz duruşma kaydı." };
  const tamam = await prisma.$transaction(async (tx) => {
    const iz = await tx.durusmaHazirlikIzi.findFirst({
      where: { anahtar, gun: gunTarihi(gun), geriAlindi: false },
      orderBy: { tarih: "desc" },
    });
    const simdiki = await durumOku(tx, anahtar, gun);
    if (!iz || !simdiki) return false;
    await durumYaz(tx, anahtar, gun, iz.onceki as unknown as Hazirlik, simdiki, k.kullaniciId);
    await tx.durusmaHazirlikIzi.update({ where: { id: iz.id }, data: { geriAlindi: true } });
    return true;
  });
  if (!tamam) return { hata: "Geri alınacak değişiklik yok." };
  yenile();
  return {};
}

export async function durusmaEksiginiGoreveGonder(anahtar: string, gun: string, baslik: string): Promise<Sonuc> {
  const k = await oturum();
  if (!gunGecerliMi(gun) || !anahtarCoz(anahtar)) return { hata: "Geçersiz duruşma kaydı." };
  const durum = await prisma.$transaction((tx) => durumOku(tx, anahtar, gun));
  if (!durum) return { hata: "Duruşma kaydı bulunamadı." };
  const eksik = eksikler(durum);
  if (eksik.length === 0) return { hata: "Eksik bilgi yok." };
  const kaynak = `durusma-listesi:${anahtar}:${gun}`;
  const acik = await prisma.is.findFirst({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, select: { id: true } });
  if (!acik) {
    const c = anahtarCoz(anahtar)!;
    await prisma.is.create({
      data: {
        baslik: `Duruşma hazırlığı: ${baslik}`.slice(0, 200),
        aciklama: `${gunBasligi(gun)} duruşması. Eksik: ${eksik.join(", ")}. Duruşma Listesi'nde tamamlanınca görev kendiliğinden kapanır.`,
        tur: "ARTCI",
        sorumluId: durum.sorumluId ?? k.kullaniciId,
        olusturanId: k.kullaniciId,
        kaynak,
        dosyaId: c.tur === "d" ? c.id : null,
        vade: gunTarihi(gun),
      },
    });
  }
  yenile();
  return {};
}
