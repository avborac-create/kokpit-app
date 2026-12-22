"use server";

import { zorunluGorevleriniEsitle, zorunluIlerlemeHatasi } from "@/modules/dava-dosyasi/lib/genel-zorunlu";
import { revalidatePath, updateTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { dosyaAlanlariniGuncelle } from "@/modules/dava-dosyasi/lib/actions";
import { IHTAR, OZEL_ON_EKI, VARSAYILAN_ON_EKI, YARGILAMA, akisBelirle, varsayilanTurler, type AkisIzi } from "./tanim";

type Sonuc = { hata?: string };

function metin(f: FormData, ad: string): string | null {
  const d = String(f.get(ad) ?? "").trim();
  return d === "" ? null : d;
}

function tarih(f: FormData, ad: string): Date | null {
  const d = metin(f, ad);
  if (!d) return null;
  const t = new Date(`${d}T12:00:00`);
  if (Number.isNaN(t.getTime())) throw new Error("Geçersiz tarih.");
  return t;
}

async function calistir(fn: () => Promise<void>): Promise<Sonuc> {
  try {
    await fn();
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

const akisListeleri = () =>
  prisma.secenekListesi.findMany({
    where: { OR: [{ anahtar: { in: [YARGILAMA, IHTAR] } }, { anahtar: { startsWith: OZEL_ON_EKI } }] },
    select: { anahtar: true, ad: true, aciklama: true },
  });

async function baglam(dosyaId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id: dosyaId },
    select: { kayitNo: true, durumKoduId: true, sorumluAvukatId: true, akisAnahtari: true, akisGecmisi: true, tur: { select: { kod: true } } },
  });
  if (!dosya) throw new Error("Dosya bulunamadı.");
  const akis = akisBelirle(dosya.akisAnahtari, dosya.tur?.kod ?? null, await akisListeleri());
  const gecmis = Array.isArray(dosya.akisGecmisi) ? (dosya.akisGecmisi as unknown as AkisIzi[]) : [];
  return { kullanici, dosya, akis, gecmis };
}

const json = (gecmis: AkisIzi[]) => gecmis as unknown as Prisma.InputJsonValue;

// Yalniz yerinde duzenlenebilen akislarin asamalari (yargilama listesi Ayarlar'dan yonetilir).
async function asamaBul(id: string) {
  const asama = await prisma.secenekDegeri.findFirst({
    where: { id, liste: { OR: [{ anahtar: IHTAR }, { anahtar: { startsWith: OZEL_ON_EKI } }] } },
    include: { liste: { select: { anahtar: true } } },
  });
  if (!asama) throw new Error("Aşama bulunamadı.");
  return asama;
}

const gorevKaynagi = (dosyaId: string, asamaId: string) => `akis:${dosyaId}:${asamaId}`;

// Asamanin bilgilerini kaydeder. gec=true ise dosya o asamaya alinir; false ise yalniz
// bilgiler duzeltilir. Formda bulunmayan alanlara dokunulmaz.
export async function akisAsamaKaydet(dosyaId: string, asamaId: string, gec: boolean, f: FormData): Promise<Sonuc> {
  return calistir(async () => {
    const { kullanici, dosya, akis, gecmis } = await baglam(dosyaId);
    const asama = await asamaBul(asamaId);
    if (asama.liste.anahtar !== akis) throw new Error("Aşama bu dosyanın akışında değil.");
    if (gec) {
      const engel = await zorunluIlerlemeHatasi(dosyaId);
      if (engel) throw new Error(engel);
      await zorunluGorevleriniEsitle(dosyaId, true);
    }

    const veri: Prisma.IhtarGonderimiUncheckedUpdateInput = {};
    if (f.has("yol")) {
      const yol = metin(f, "yol");
      veri.yol = yol === "NOTER" || yol === "KEP" ? yol : null;
    }
    for (const ad of ["noterlik", "yevmiyeNo", "kepAdresi", "kepGonderimNo", "barkodNo", "muhatap"] as const) {
      if (f.has(ad)) veri[ad] = metin(f, ad);
    }
    if (f.has("gonderimTarihi")) veri.gonderimTarihi = tarih(f, "gonderimTarihi");
    if (f.has("tebligTarihi")) veri.tebligTarihi = tarih(f, "tebligTarihi");
    if (f.has("tebligDurumu")) {
      const d = metin(f, "tebligDurumu");
      veri.tebligDurumu = d === "BEKLIYOR" || d === "IADE" || d === "TEBLIG_EDILDI" ? d : null;
    }
    if (f.has("cevapSuresiGun")) {
      const ham = metin(f, "cevapSuresiGun");
      const gun = ham ? Number(ham) : null;
      if (gun !== null && (!Number.isInteger(gun) || gun < 0 || gun > 3650)) throw new Error("Cevap süresi gün olarak girilmelidir.");
      veri.cevapSuresiGun = gun;
    }
    if (f.has("cevapVar")) veri.cevapGeldi = f.get("cevapGeldi") === "on";
    if (asama.kod === "teblig_edildi" && gec) veri.tebligDurumu = "TEBLIG_EDILDI";

    const olayTarihi = metin(f, asama.kod === "teblig_edildi" ? "tebligTarihi" : asama.kod === "ptt_surecinde" ? "gonderimTarihi" : "olayTarihi");
    const iz: AkisIzi = {
      t: new Date().toISOString(),
      kim: kullanici.adSoyad,
      akis,
      asama: asama.kod,
      ad: asama.etiket,
      islem: gec ? "gecis" : "bilgi",
      oncekiId: gec ? dosya.durumKoduId : null,
      tarih: olayTarihi,
      not: metin(f, "asamaNotu"),
    };
    const atanan = f.has("sorumluAvukatId") ? metin(f, "sorumluAvukatId") : undefined;
    await prisma.$transaction(async (tx) => {
      // Gonderim bilgileri yalniz ihtar akisinda tutulur.
      if (akis === IHTAR) {
        await tx.ihtarGonderimi.upsert({
          where: { dosyaId },
          create: { ...(veri as Prisma.IhtarGonderimiUncheckedCreateInput), dosyaId },
          update: veri,
        });
      }
      const dosyaVerisi: Prisma.DavaDosyasiUncheckedUpdateInput = { akisGecmisi: json([...gecmis, iz]) };
      if (gec) dosyaVerisi.durumKoduId = asama.id;
      // Bos secim mevcut sorumluyu silmez.
      if (atanan) dosyaVerisi.sorumluAvukatId = atanan;
      await tx.davaDosyasi.update({ where: { id: dosyaId }, data: dosyaVerisi });
      // Bu asama icin acilmis gorev, asamaya gecilince kendiliginden kapanir.
      if (gec) {
        await tx.is.updateMany({
          where: { kaynak: gorevKaynagi(dosyaId, asama.id), durum: { not: "TAMAMLANDI" } },
          data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() },
        });
      }
    });
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  });
}

// Son asama gecisini geri alir: dosya bir onceki asamaya (ya da secilmemis hale) doner.
// Girilen bilgiler silinmez.
export async function akisAsamaGeriAl(dosyaId: string): Promise<Sonuc> {
  return calistir(async () => {
    const { kullanici, dosya, akis, gecmis } = await baglam(dosyaId);
    // Geri alinmis gecisler atlanarak gecerli son gecis bulunur.
    const yigin: AkisIzi[] = [];
    for (const g of gecmis.filter((g) => g.akis === akis)) {
      if (g.islem === "gecis") yigin.push(g);
      else if (g.islem === "geri") yigin.pop();
    }
    const son = yigin.at(-1);
    if (!son || !dosya.durumKoduId) throw new Error("Geri alınacak bir aşama geçişi yok.");
    const iz: AkisIzi = { t: new Date().toISOString(), kim: kullanici.adSoyad, akis, asama: son.asama, ad: son.ad, islem: "geri", oncekiId: dosya.durumKoduId, tarih: null, not: null };
    await prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { durumKoduId: son.oncekiId, akisGecmisi: json([...gecmis, iz]) } });
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  });
}

// Akis degisimi: birakilan akistaki asama ize yazilir; o akisa donulunce geri gelir.
async function akisaGec(dosyaId: string, eskiAkis: string, eskiDurumId: string | null, yeniAkis: string, secim: string | null) {
  const { kullanici, gecmis } = await baglam(dosyaId);
  const eski = eskiDurumId ? await prisma.secenekDegeri.findUnique({ where: { id: eskiDurumId }, select: { kod: true, etiket: true } }) : null;
  const iz: AkisIzi = { t: new Date().toISOString(), kim: kullanici.adSoyad, akis: eskiAkis, asama: eski?.kod ?? "", ad: eski?.etiket ?? "", islem: "akis", oncekiId: eskiDurumId, tarih: null, not: null };
  const donus = [...gecmis].reverse().find((g) => g.islem === "akis" && g.akis === yeniAkis)?.oncekiId ?? null;
  const gecerli = donus ? await prisma.secenekDegeri.findFirst({ where: { id: donus, liste: { anahtar: yeniAkis } }, select: { id: true } }) : null;
  await prisma.davaDosyasi.update({
    where: { id: dosyaId },
    data: { akisAnahtari: secim, durumKoduId: gecerli?.id ?? null, durumGidisSayisi: null, durumDiger: null, akisGecmisi: json([...gecmis, iz]) },
  });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

export async function akisSec(dosyaId: string, yeniAkis: string): Promise<Sonuc> {
  return calistir(async () => {
    const { dosya, akis } = await baglam(dosyaId);
    if (yeniAkis === akis) return;
    const listeler = await akisListeleri();
    if (!listeler.some((l) => l.anahtar === yeniAkis)) throw new Error("Akış bulunamadı.");
    // Turun varsayilanina donuluyorsa secim bos birakilir; boylece tur degisince akis da degisir.
    const varsayilan = akisBelirle(null, dosya.tur?.kod ?? null, listeler);
    await akisaGec(dosyaId, akis, dosya.durumKoduId, yeniAkis, yeniAkis === varsayilan ? null : yeniAkis);
  });
}

// Dosya turunu degistirir; akis yeni turun varsayilanina gecer.
export async function turSec(dosyaId: string, turId: string): Promise<Sonuc> {
  return calistir(async () => {
    const once = await baglam(dosyaId);
    await dosyaAlanlariniGuncelle(dosyaId, { turId });
    const { dosya } = await baglam(dosyaId);
    const yeniAkis = akisBelirle(null, dosya.tur?.kod ?? null, await akisListeleri());
    if (yeniAkis !== once.akis) await akisaGec(dosyaId, once.akis, once.dosya.durumKoduId, yeniAkis, null);
    else await prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { akisAnahtari: null } });
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  });
}

// Asama simdi tamamlanamiyorsa gorev haline getirir; asamaya gecilince gorev kapanir.
export async function akisAsamaGorevAc(dosyaId: string, asamaId: string): Promise<Sonuc> {
  return calistir(async () => {
    const { kullanici, dosya } = await baglam(dosyaId);
    const asama = await asamaBul(asamaId);
    const kaynak = gorevKaynagi(dosyaId, asama.id);
    const varOlan = await prisma.is.findFirst({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, select: { id: true } });
    if (varOlan) throw new Error("Bu aşama için açık bir görev zaten var.");
    await prisma.is.create({
      data: {
        baslik: `KN-${dosya.kayitNo}: “${asama.etiket}” aşamasını tamamla`,
        kaynak,
        dosyaId,
        sorumluId: dosya.sorumluAvukatId ?? kullanici.kullaniciId,
        olusturanId: kullanici.kullaniciId,
      },
    });
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
    revalidatePath("/kokpit/isler");
  });
}

// ---- Akislarin kendisini yerinde duzenleme (o akisi kullanan tum dosyalar icin ortak; yonetici) ----

async function akisYonetimi(fn: () => Promise<void>): Promise<Sonuc> {
  return calistir(async () => {
    const kullanici = await mevcutKullanici();
    if (!kullanici || !silebilirMi(kullanici.rol)) throw new Error("Akışı yalnız yönetici değiştirebilir.");
    await fn();
    updateTag("secenek-listeleri");
    revalidatePath("/kokpit/dava-dosyalari", "layout");
  });
}

async function duzenlenebilirListe(anahtar: string) {
  if (anahtar !== IHTAR && !anahtar.startsWith(OZEL_ON_EKI)) throw new Error("Bu akış buradan düzenlenemez.");
  const liste = await prisma.secenekListesi.findUnique({ where: { anahtar }, select: { id: true } });
  if (!liste) throw new Error("Akış bulunamadı.");
  return liste.id;
}

// Yeni bos akis kurar ve acik dosyaya uygular.
export async function akisOlustur(dosyaId: string, ad: string): Promise<Sonuc> {
  const anahtar = `${OZEL_ON_EKI}${Date.now()}`;
  const s = await akisYonetimi(async () => {
    const temiz = ad.trim();
    if (!temiz || temiz.length > 40) throw new Error("Akış adı 1–40 karakter olmalıdır.");
    await prisma.secenekListesi.create({ data: { anahtar, ad: temiz } });
  });
  return s.hata ? s : akisSec(dosyaId, anahtar);
}

// Bir dosya turunun varsayilan akisini belirler (tur basina tek akis).
export async function akisVarsayilanYap(anahtar: string, turKodu: string): Promise<Sonuc> {
  return akisYonetimi(async () => {
    const listeler = await akisListeleri();
    if (!listeler.some((l) => l.anahtar === anahtar)) throw new Error("Akış bulunamadı.");
    await prisma.$transaction(
      listeler.map((l) => {
        const turler = varsayilanTurler(l).filter((t) => t !== turKodu);
        if (l.anahtar === anahtar) turler.push(turKodu);
        return prisma.secenekListesi.update({ where: { anahtar: l.anahtar }, data: { aciklama: turler.length ? VARSAYILAN_ON_EKI + turler.join(",") : null } });
      }),
    );
  });
}

function asamaAdiniDogrula(etiket: string) {
  const ad = etiket.trim();
  if (!ad || ad.length > 40) throw new Error("Aşama adı 1–40 karakter olmalıdır.");
  return ad;
}

export async function akisAsamaAdiDegistir(asamaId: string, etiket: string): Promise<Sonuc> {
  return akisYonetimi(async () => {
    await asamaBul(asamaId);
    await prisma.secenekDegeri.update({ where: { id: asamaId }, data: { etiket: asamaAdiniDogrula(etiket) } });
  });
}

export async function akisAsamaEkle(anahtar: string, etiket: string): Promise<Sonuc> {
  return akisYonetimi(async () => {
    const listeId = await duzenlenebilirListe(anahtar);
    const ad = asamaAdiniDogrula(etiket);
    const son = await prisma.secenekDegeri.aggregate({ where: { listeId }, _max: { siraNo: true } });
    await prisma.secenekDegeri.create({ data: { listeId, kod: `ozel_${Date.now()}`, etiket: ad, siraNo: (son._max.siraNo ?? -1) + 1 } });
  });
}

export async function akisAsamaTasi(asamaId: string, yon: -1 | 1): Promise<Sonuc> {
  return akisYonetimi(async () => {
    const { listeId } = await asamaBul(asamaId);
    const hepsi = await prisma.secenekDegeri.findMany({ where: { listeId }, orderBy: [{ siraNo: "asc" }, { olusturmaTarihi: "asc" }], select: { id: true, aktifMi: true } });
    const aktifler = hepsi.filter((a) => a.aktifMi);
    const i = aktifler.findIndex((a) => a.id === asamaId);
    const komsu = aktifler[i + yon];
    if (i < 0 || !komsu) return;
    const sirali = hepsi.map((a) => a.id);
    const x = sirali.indexOf(asamaId);
    const y = sirali.indexOf(komsu.id);
    [sirali[x], sirali[y]] = [sirali[y], sirali[x]];
    await prisma.$transaction(sirali.map((id, siraNo) => prisma.secenekDegeri.update({ where: { id }, data: { siraNo } })));
  });
}

// Silme yerine gizleme: geri getirilebilir, eski kayitlar bozulmaz.
export async function akisAsamaGorunurluk(asamaId: string, aktifMi: boolean): Promise<Sonuc> {
  return akisYonetimi(async () => {
    await asamaBul(asamaId);
    await prisma.secenekDegeri.update({ where: { id: asamaId }, data: { aktifMi } });
  });
}
