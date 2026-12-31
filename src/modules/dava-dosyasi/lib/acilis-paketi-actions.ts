"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { Prisma, type MasrafYansitmaHedefi } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { kapsamOzeti } from "./cari-sistem";
import { aktarilabilirTutar } from "./avans-durumu";
import { harcamaGorevleriniKapat, izSatiri } from "./harcama-takip";
import { aktifParti } from "./acilis-paketi";
import { TL, yuvarla, type AcilisKalemi, type AcilisSatiri, type TebligatYolu } from "./acilis-paketi-ortak";

// Not: bu işlemler genel "Geri al" günlüğüne (cariGunlukle) bilerek yazılmaz; günlük yalnız cari satırları geri alır,
// paket ve masraflar tutarsız kalırdı. Geri alma paket ekranındaki kendi düğmelerinden yapılır.
type Sonuc = { hata?: string };

async function hataDondur(is: () => Promise<void>): Promise<Sonuc> {
  try {
    await is();
    return {};
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { hata: "Bu dosyada açılış paketi zaten işlenmiş. Sayfayı yenileyin." };
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

async function baglam(dosyaId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için oturum açmalısınız.");
  const muvekkil = await prisma.dosyaMuvekkili.findFirst({ where: { dosyaId }, select: { musteriId: true } });
  if (!muvekkil) throw new Error("Önce dosyaya müvekkil ekleyin.");
  return { kullanici, musteriId: muvekkil.musteriId };
}

const yenile = () => revalidatePath("/kokpit", "layout");
const gorevKaynagi = (partiId: string, sira: number) => `acilisteblig:${partiId}:${sira}`;

async function gorevKapat(kaynak: string) {
  await prisma.is.updateMany({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date() } });
}

const gecerliTutar = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1e10;

export async function acilisPaketiIsle(
  dosyaId: string,
  girdi: { tarih: string; yansitma: MasrafYansitmaHedefi; takipMiktari: number | null; kalemler: AcilisKalemi[] },
): Promise<Sonuc> {
  return hataDondur(async () => {
    const { kullanici } = await baglam(dosyaId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(girdi.tarih)) throw new Error("Tarih seçin.");
    if (!["MUVEKKIL", "BURO", "BORCLU"].includes(girdi.yansitma)) throw new Error("Masrafın kime yansıtılacağını seçin.");
    if (girdi.takipMiktari !== null && !gecerliTutar(girdi.takipMiktari)) throw new Error("Takip miktarı geçerli değil.");
    const kalemler = girdi.kalemler.filter((k) => k.tutar !== 0);
    if (!kalemler.length) throw new Error("İşlenecek tutarlı bir kalem yok.");
    if (kalemler.length > 40 || kalemler.some((k) => !gecerliTutar(k.tutar) || !k.ad.trim() || (k.uyap !== null && !gecerliTutar(k.uyap)))) {
      throw new Error("Her kalemin adı ve sıfırdan büyük tutarı olmalı.");
    }

    const masrafHesabi = await prisma.cariHesap.findFirst({ where: { masrafHesabiMi: true, aktifMi: true }, orderBy: { no: "asc" } });
    const [cariKodlar, turler] = await Promise.all([
      prisma.secenekDegeri.findMany({ where: { liste: { anahtar: "cari_kod" }, aktifMi: true }, orderBy: { siraNo: "asc" } }),
      prisma.secenekDegeri.findMany({ where: { liste: { anahtar: "masraf_turu" } } }),
    ]);
    const cariKod = cariKodlar.find((k) => k.kod === masrafHesabi?.eskiKod) ?? cariKodlar[0];
    const diger = turler.find((t) => t.kod === "diger");
    if (!cariKod || !diger) throw new Error("Cari kod ya da masraf türü listesi eksik (Ayarlar › Seçenek Listeleri).");

    const iz = izSatiri(kullanici.adSoyad, "Açılış paketiyle girildi");
    await prisma.$transaction(async (tx) => {
      const satirlar: AcilisSatiri[] = [];
      for (const k of kalemler) {
        const tur = turler.find((t) => t.kod === k.turKod) ?? diger;
        const ad = k.ad.trim().slice(0, 120);
        const m = await tx.dosyaMasrafi.create({
          data: {
            dosyaId,
            cariKodId: cariKod.id,
            turId: tur.id,
            turElle: tur.id === diger.id ? ad : null,
            tarih: new Date(girdi.tarih),
            aciklama: `Takip açılışı · ${ad}`,
            tutar: yuvarla(k.tutar),
            personel: kullanici.adSoyad,
            yansitmaHedefi: girdi.yansitma,
            karsiTahsil: girdi.yansitma === "BORCLU" ? "EVET" : null,
            izler: [iz],
          },
          select: { id: true },
        });
        satirlar.push({ ad, turKod: k.turKod, tutar: yuvarla(k.tutar), uyap: k.uyap, posta: k.posta, borclu: k.borclu, masrafId: m.id, yol: null, reg: null });
      }
      await tx.acilisPartisi.create({
        data: {
          dosyaId,
          takipMiktari: girdi.takipMiktari,
          satirlar,
          kullaniciId: kullanici.kullaniciId,
          izler: [izSatiri(kullanici.adSoyad, `Paket işlendi: ${TL(yuvarla(satirlar.reduce((t, s) => t + s.tutar, 0)))}`)],
        },
      });
    });
    yenile();
  });
}

async function partiAl(dosyaId: string) {
  const parti = await aktifParti(dosyaId);
  if (!parti) throw new Error("Bu dosyada aktif açılış paketi yok. Sayfayı yenileyin.");
  return parti;
}

// Aynı anda iki işlem aynı paketi yazmasın: sürüm eşleşmiyorsa işlem geri döner.
async function partiYaz(tx: Pick<typeof prisma, "acilisPartisi">, parti: { id: string; surum: number }, data: { satirlar?: AcilisSatiri[]; durum?: string }, iz: string) {
  const sonuc = await tx.acilisPartisi.updateMany({
    where: { id: parti.id, surum: parti.surum },
    data: { ...data, surum: { increment: 1 }, izler: { push: iz } },
  });
  if (sonuc.count === 0) throw new Error("Paket bu sırada değişti. Sayfayı yenileyip tekrar deneyin.");
}

async function geriAlmaYetkisi(parti: { kullaniciId: string }, kullaniciId: string) {
  if (parti.kullaniciId !== kullaniciId && !(await ekonomiDuzenleyebilirMi())) {
    throw new Error("Bunu yalnız paketi işleyen kişi ya da finans yetkilisi geri alabilir.");
  }
}

// Tebligatın gidiş yolu. UETS'te ayrılan posta ile e-tebligat ücreti arasındaki fark, asıl satıra dokunmadan
// harcama hesabında ayrı düzeltme satırı olur; müvekkil o parayı ödemişse fazlası avans hesabına geçer.
export async function acilisTebligatYolu(dosyaId: string, sira: number, yol: TebligatYolu, gercekUcret: number): Promise<Sonuc> {
  return hataDondur(async () => {
    const { kullanici, musteriId } = await baglam(dosyaId);
    const parti = await partiAl(dosyaId);
    const satir = parti.satirlar[sira];
    if (!satir?.posta) throw new Error("Tebligat satırı bulunamadı.");
    if (!["PTT", "UETS", "BELLI"].includes(yol)) throw new Error("Gidiş yolunu seçin.");
    if (satir.reg && (!satir.reg.hareketIdleri.length || (await prisma.cariHareketi.count({ where: { id: { in: satir.reg.hareketIdleri } } })))) {
      throw new Error("Önce bu satırın regülasyonunu geri alın.");
    }
    const masraf = await prisma.dosyaMasrafi.findUnique({ where: { id: satir.masrafId }, include: { durum: true } });
    if (!masraf || masraf.durum?.kod === "iptal_edildi") throw new Error("Bu posta masrafı silinmiş ya da iptal edilmiş.");

    let reg: AcilisSatiri["reg"] = null;
    const hareketler: Prisma.CariHareketiCreateManyInput[] = [];
    if (yol === "UETS") {
      if (!gecerliTutar(gercekUcret)) throw new Error("E-tebligat ücretini yazın.");
      const fark = yuvarla(Number(masraf.tutar) - gercekUcret);
      if (fark <= 0) throw new Error("E-tebligat ücreti ayrılan postadan küçük olmalı.");
      reg = { gercek: yuvarla(gercekUcret), fark, avansa: 0, hareketIdleri: [] };
      if (masraf.yansitmaHedefi === "MUVEKKIL") {
        const ozet = await kapsamOzeti({ musteriId, dosyaId });
        const harcama = ozet.hesaplar.find((h) => h.masrafHesabiMi && h.grup === "MUVEKKIL");
        if (!harcama) throw new Error("Harcama hesabı bulunamadı.");
        const avans = ozet.hesaplar.find((h) => h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.tutulanHesapMi && /avans/i.test(h.ad));
        const metin = `MASRAF REGÜLASYONU — ${satir.ad}: posta ${TL(Number(masraf.tutar))}, e-tebligat ${TL(reg.gercek)}`;
        const ortak = { musteriId, dosyaId, tarih: new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" })), olusturmaTarihi: new Date() };
        hareketler.push({ ...ortak, id: randomUUID(), hesapId: harcama.hesapId, yon: "ALACAK", tutar: fark, aciklama: metin });
        // Müvekkil harcamayı zaten ödemişse düzeltmeyle fazla ödeme doğar; o kısım avansa aktarılır.
        const fazla = yuvarla(Math.min(fark, Math.max(0, fark - harcama.bakiye)));
        if (fazla > 0) {
          if (!avans) throw new Error("Avans hesabı bulunamadı; artan tutar aktarılamadı.");
          const virmanId = randomUUID();
          hareketler.push(
            { ...ortak, id: randomUUID(), hesapId: harcama.hesapId, yon: "BORC", tutar: fazla, virmanId, aciklama: `${avans.no}-${avans.ad.toLocaleUpperCase("tr-TR")} VİRMAN — ${metin}` },
            { ...ortak, id: randomUUID(), hesapId: avans.hesapId, yon: "ALACAK", tutar: fazla, virmanId, aciklama: `${harcama.no}-${harcama.ad.toLocaleUpperCase("tr-TR")} VİRMAN — ${metin}` },
          );
          reg.avansa = fazla;
        }
        reg.hareketIdleri = hareketler.map((h) => h.id!);
      }
    }

    const satirlar = parti.satirlar.map((s, i) => (i === sira ? { ...s, yol, reg } : s));
    const iz = izSatiri(kullanici.adSoyad, `${satir.ad}: ${yol === "BELLI" ? "gidiş yolu belli değil" : yol}${reg ? `, ${TL(reg.fark)} regüle edildi` : ""}`);
    await prisma.$transaction(async (tx) => {
      await partiYaz(tx, parti, { satirlar }, iz);
      if (hareketler.length) await tx.cariHareketi.createMany({ data: hareketler });
    });

    const kaynak = gorevKaynagi(parti.id, sira);
    if (yol !== "BELLI") await gorevKapat(kaynak);
    else if (!(await prisma.is.findFirst({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, select: { id: true } }))) {
      await prisma.is.create({
        data: {
          tur: "PARCA",
          baslik: `Tebligat yolunu işle: ${satir.ad}`.slice(0, 180),
          aciklama: `Açılış paketinde bu tebligatın gidiş yolu henüz belli değildi. Dosyanın Harcamalar sekmesinde seçilince görev kendiliğinden kapanır.\nDosya: /kokpit/dava-dosyalari/${dosyaId}?sekme=harcamalar`,
          kaynak,
          dosyaId,
          sorumluId: kullanici.kullaniciId,
          olusturanId: kullanici.kullaniciId,
        },
      });
    }
    yenile();
  });
}

// Avansa geçen para sonradan kullanıldıysa regülasyon geri alınamaz.
async function avansYeterliMi(musteriId: string, dosyaId: string, regler: NonNullable<AcilisSatiri["reg"]>[]) {
  const idler = regler.flatMap((r) => r.hareketIdleri);
  const avansSatirlari = await prisma.cariHareketi.findMany({ where: { id: { in: idler }, yon: "ALACAK", virmanId: { not: null } }, select: { hesapId: true, tutar: true } });
  if (!avansSatirlari.length) return;
  const ozet = await kapsamOzeti({ musteriId, dosyaId });
  const hesapId = avansSatirlari[0].hesapId;
  const duran = aktarilabilirTutar(ozet.hesaplar.find((h) => h.hesapId === hesapId), false);
  const gereken = yuvarla(avansSatirlari.reduce((t, s) => t + Number(s.tutar), 0));
  if (gereken > duran + 0.001) {
    throw new Error(`Avansa aktarılan ${TL(gereken)} tutarın bir kısmı sonradan kullanılmış (avansta ${TL(duran)} var). Önce o mahsubu Dosya Ekonomisi'nden geri alın.`);
  }
}

export async function acilisRegulasyonGeriAl(dosyaId: string, sira: number): Promise<Sonuc> {
  return hataDondur(async () => {
    const { kullanici, musteriId } = await baglam(dosyaId);
    const parti = await partiAl(dosyaId);
    await geriAlmaYetkisi(parti, kullanici.kullaniciId);
    const satir = parti.satirlar[sira];
    if (!satir?.reg) throw new Error("Geri alınacak regülasyon yok.");
    await avansYeterliMi(musteriId, dosyaId, [satir.reg]);
    const satirlar = parti.satirlar.map((s, i) => (i === sira ? { ...s, yol: null, reg: null } : s));
    await prisma.$transaction(async (tx) => {
      await partiYaz(tx, parti, { satirlar }, izSatiri(kullanici.adSoyad, `${satir.ad}: regülasyon geri alındı`));
      await tx.cariHareketi.deleteMany({ where: { id: { in: satir.reg!.hareketIdleri } } });
    });
    yenile();
  });
}

export async function acilisPaketiGeriAl(dosyaId: string): Promise<Sonuc> {
  return hataDondur(async () => {
    const { kullanici, musteriId } = await baglam(dosyaId);
    const parti = await partiAl(dosyaId);
    await geriAlmaYetkisi(parti, kullanici.kullaniciId);
    const masrafIdleri = parti.satirlar.map((s) => s.masrafId);
    if (await prisma.dosyaMasrafi.count({ where: { id: { in: masrafIdleri }, odemeTalebiId: { not: null } } })) {
      throw new Error("Paketteki bir masraf ödeme talebine bağlı. Önce o bağlantıyı kaldırın.");
    }
    const regler = parti.satirlar.flatMap((s) => (s.reg ? [s.reg] : []));
    await avansYeterliMi(musteriId, dosyaId, regler);
    await prisma.$transaction(async (tx) => {
      await partiYaz(tx, parti, { durum: "GERI_ALINDI" }, izSatiri(kullanici.adSoyad, "Paket geri alındı"));
      await tx.cariHareketi.deleteMany({ where: { id: { in: regler.flatMap((r) => r.hareketIdleri) } } });
      await tx.dosyaMasrafi.deleteMany({ where: { id: { in: masrafIdleri }, dosyaId } });
    });
    for (const [i, s] of parti.satirlar.entries()) {
      await harcamaGorevleriniKapat(s.masrafId);
      await gorevKapat(gorevKaynagi(parti.id, i));
    }
    yenile();
  });
}

// UYAP makbuzundaki tutarlar (yalnız karşılaştırma için; cari kayda yazmaz).
export async function acilisUyapKaydet(dosyaId: string, tutarlar: (number | null)[]): Promise<Sonuc> {
  return hataDondur(async () => {
    const { kullanici } = await baglam(dosyaId);
    const parti = await partiAl(dosyaId);
    if (tutarlar.length !== parti.satirlar.length || tutarlar.some((t) => t !== null && !gecerliTutar(t))) throw new Error("UYAP tutarları geçerli değil.");
    const satirlar = parti.satirlar.map((s, i) => ({ ...s, uyap: tutarlar[i] }));
    await prisma.$transaction((tx) => partiYaz(tx, parti, { satirlar }, izSatiri(kullanici.adSoyad, "UYAP makbuz tutarları kaydedildi")));
    yenile();
  });
}
