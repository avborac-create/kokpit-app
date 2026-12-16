"use server";

import { sucAlaniHatasi } from "./suc-alani";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import type { CMKDosyaDurumu } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { tcknGecerliMi } from "@/core/metin/tckn";
import { DOSYA_DURUMU_ETIKETLERI } from "@/modules/cmk-dosyalari/lib/sabitler";
import { CMK_TUR_KODU } from "@/modules/cmk-dosyalari/lib/queries";
import { cmkDurumuGunluge } from "@/core/gunluk/islem-gunlugu";

function metinYaAlNull(formData: FormData, alan: string): string | null {
  const deger = String(formData.get(alan) ?? "").trim();
  return deger === "" ? null : deger;
}

function tarihYaAlNull(formData: FormData, alan: string): Date | null {
  const deger = String(formData.get(alan) ?? "").trim();
  if (deger === "") return null;
  // "2027-02-18T11:30" (datetime-local) Istanbul saatidir; yalniz gun olan degerler oldugu gibi kalir.
  return new Date(deger.length === 16 ? `${deger}:00+03:00` : deger);
}

type CMKAlanlari = {
  musteriId: string | null;
  adSoyad: string;
  telefon: string | null;
  tckn: string | null;
  smsGonderilebilirMi: boolean;
  cmkGorevlendirmeVarMi: boolean;
  suc: string;
  birim: string;
  dosyaNo: string;
  durusmaTarihi: Date | null;
  dosyaDurumu: CMKDosyaDurumu;
  hukum: string | null;
  cezaMiktari: string | null;
  sonrakiKontrolTarihi: Date | null;
  notlar: string | null;
};

// Form verisini dogrular ve temizler; hem olustur hem guncelle burayi
// paylasir (bkz. ARCHITECTURE.md "CMK Dosyalari" - tek dogrulama noktasi).
// Kullaniciya asla ham bir veritabani hatasi gostermemek icin butun
// zorunlu/format kontrolleri burada, anlasilir Turkce mesajlarla yapilir.
async function formVerisiniHazirla(formData: FormData): Promise<CMKAlanlari> {
  const musteriId = metinYaAlNull(formData, "musteriId");
  let adSoyad = metinYaAlNull(formData, "adSoyad");
  let telefon = metinYaAlNull(formData, "telefon");
  const suc = metinYaAlNull(formData, "suc");
  const birim = metinYaAlNull(formData, "birim");
  const dosyaNo = metinYaAlNull(formData, "dosyaNo");
  const dosyaDurumu = String(formData.get("dosyaDurumu") ?? "").trim() as CMKDosyaDurumu;

  if (!musteriId && !adSoyad) {
    throw new Error("Müvekkil seçin veya ad soyad girin.");
  }
  if (!suc) {
    throw new Error("Suç alanı zorunludur.");
  }
  const sucHatasi = sucAlaniHatasi(suc);
  if (sucHatasi) {
    throw new Error(sucHatasi);
  }
  if (!birim) {
    throw new Error("Birim alanı zorunludur.");
  }
  if (!dosyaNo) {
    throw new Error("Dosya No alanı zorunludur.");
  }
  if (!dosyaDurumu || !(dosyaDurumu in DOSYA_DURUMU_ETIKETLERI)) {
    throw new Error("Geçerli bir dosya durumu seçin.");
  }

  // Musteri secilip ad soyad/telefon bos birakildiysa, secilen musterinin
  // kendi bilgileriyle otomatik doldurulur (bkz. sema yorumu) - liste ve
  // arama hep bu alandan hizlica calisir, join gerekmez.
  if (musteriId && !adSoyad) {
    const musteri = await prisma.musteri.findUnique({
      where: { id: musteriId },
      select: { adSoyadUnvan: true, telefon: true },
    });
    if (!musteri) {
      throw new Error("Seçilen müvekkil bulunamadı.");
    }
    adSoyad = musteri.adSoyadUnvan;
    if (!telefon) telefon = musteri.telefon;
  }

  // CMK dosyası olabilmesi için CMK'dan (baro) atandığı açıkça onaylanmalıdır; atanmamış dosyalar Dava Dosyaları'na girilir.
  if (formData.get("cmkGorevlendirmeVarMi") !== "on") {
    throw new Error("CMK dosyası olabilmesi için dosyanın CMK'dan atandığını onaylamalısınız. CMK'dan atanmadıysa dosyayı Dava Dosyaları'ndan açın.");
  }

  const tcknHam = (metinYaAlNull(formData, "tckn") ?? "").replace(/\s/g, "");
  if (tcknHam && !tcknGecerliMi(tcknHam)) {
    throw new Error("TCKN geçersiz: 11 haneli olmalı ve kimlik numarası doğrulama kuralına uymalı. Kontrol edin ya da boş bırakın.");
  }

  return {
    musteriId,
    adSoyad: adSoyad!,
    telefon,
    tckn: tcknHam || null,
    smsGonderilebilirMi: formData.get("smsGonderilebilirMi") === "on",
    cmkGorevlendirmeVarMi: formData.get("cmkGorevlendirmeVarMi") === "on",
    suc,
    birim,
    dosyaNo,
    durusmaTarihi: tarihYaAlNull(formData, "durusmaTarihi"),
    dosyaDurumu,
    hukum: metinYaAlNull(formData, "hukum"),
    cezaMiktari: metinYaAlNull(formData, "cezaMiktari"),
    sonrakiKontrolTarihi: tarihYaAlNull(formData, "sonrakiKontrolTarihi"),
    notlar: metinYaAlNull(formData, "notlar"),
  };
}

function ayniDosyaHatasiMi(hata: unknown): boolean {
  return hata instanceof Prisma.PrismaClientKnownRequestError && hata.code === "P2002";
}

// Eski CMK durumunun, ortak dosya kartindaki "Dosya Durum Kodu" karsiligi (tasima ile ayni esleme).
const DURUM_KODU: Record<CMKDosyaDurumu, string | null> = {
  AKTIF: "derdest",
  DURUSMASI_BEKLENIYOR: "derdest",
  DERDEST: "derdest",
  KARAR_VERILDI: "karara_cikmis",
  ISTINAF_BASVURUSU: "istinafta",
  TEMYIZ: "yargitayda",
  KESINLESTI: "kesinlesme_serhi",
  KAPANDI: null,
};

async function secenekId(liste: string, kod: string): Promise<string | null> {
  const d = await prisma.secenekDegeri.findFirst({ where: { kod, liste: { anahtar: liste } }, select: { id: true } });
  return d?.id ?? null;
}

async function ortakDegerler(durumu: CMKDosyaDurumu) {
  const [turId, yargiKoluId, acikId, kapaliId, durumKoduId] = await Promise.all([
    secenekId("dosya_turu", CMK_TUR_KODU),
    secenekId("yargi_kolu", "ceza"),
    secenekId("dava_dosyasi_durumu", "acik"),
    secenekId("dava_dosyasi_durumu", "kapali"),
    DURUM_KODU[durumu] ? secenekId("dosya_durum_kodu", DURUM_KODU[durumu]!) : Promise.resolve(null),
  ]);
  if (!turId || !acikId || !kapaliId) {
    throw new Error("CMK dosya türü sistemde tanımlı değil. Sayfayı yenileyip tekrar deneyin; sürerse yöneticiye bildirin.");
  }
  return { turId, yargiKoluId, durumId: durumu === "KAPANDI" ? kapaliId : acikId, durumKoduId };
}

// Ayni birim + dosya no ikinci kez kaydedilmesin (eski tablodaki benzersizlik kurali).
async function ayniDosyaVarMi(birim: string, dosyaNo: string, haricId?: string) {
  const var_ = await prisma.davaDosyasi.findFirst({
    where: { tur: { is: { kod: CMK_TUR_KODU } }, birimAdi: birim, dosyaNo, ...(haricId ? { id: { not: haricId } } : {}) },
    select: { id: true },
  });
  return Boolean(var_);
}

function ekVerisi(v: CMKAlanlari) {
  return {
    muvekkilAdi: v.adSoyad,
    telefon: v.telefon,
    tckn: v.tckn,
    smsGonderilebilirMi: v.smsGonderilebilirMi,
    cmkGorevlendirmeVarMi: v.cmkGorevlendirmeVarMi,
    cmkDurumu: v.dosyaDurumu,
    hukum: v.hukum,
    cezaMiktari: v.cezaMiktari,
    notlar: v.notlar,
  };
}

export async function cmkDosyasiOlustur(formData: FormData) {
  const veri = await formVerisiniHazirla(formData);
  if (await ayniDosyaVarMi(veri.birim, veri.dosyaNo)) {
    throw new Error(`"${veri.birim}" biriminde "${veri.dosyaNo}" numaralı bir CMK dosyası zaten kayıtlı.`);
  }
  const o = await ortakDegerler(veri.dosyaDurumu);

  let yeniDosya;
  try {
    yeniDosya = await prisma.davaDosyasi.create({
      data: {
        konu: veri.suc,
        davaKonusu: veri.suc,
        birimAdi: veri.birim,
        dosyaNo: veri.dosyaNo,
        turId: o.turId,
        yargiKoluId: o.yargiKoluId,
        durumId: o.durumId,
        durumKoduId: o.durumKoduId,
        acilisTarihi: new Date(),
        kapanisTarihi: veri.dosyaDurumu === "KAPANDI" ? new Date() : null,
        durusmaTarihi: veri.durusmaTarihi,
        sonrakiKontrolTarihi: veri.sonrakiKontrolTarihi,
        cmkEki: { create: ekVerisi(veri) },
        ...(veri.musteriId ? { muvekkiller: { create: { musteriId: veri.musteriId } } } : {}),
      },
      select: { id: true },
    });
  } catch {
    throw new Error("Dosya kaydedilemedi. Bilgileri kontrol edip tekrar deneyin.");
  }

  revalidatePath("/kokpit/cmk-dosyalari");
  revalidatePath("/kokpit/dava-dosyalari");
  redirect(`/kokpit/dava-dosyalari/${yeniDosya.id}`);
}

export async function cmkDosyasiGuncelle(id: string, formData: FormData) {
  const veri = await formVerisiniHazirla(formData);
  const mevcut = await prisma.davaDosyasi.findFirst({
    where: { id, tur: { is: { kod: CMK_TUR_KODU } } },
    select: { id: true, cmkEki: { select: { cmkDurumu: true } }, muvekkiller: { select: { id: true, musteriId: true } } },
  });
  if (!mevcut) throw new Error("CMK dosyası bulunamadı.");
  if (await ayniDosyaVarMi(veri.birim, veri.dosyaNo, id)) {
    throw new Error(`"${veri.birim}" biriminde "${veri.dosyaNo}" numaralı başka bir CMK dosyası zaten kayıtlı.`);
  }
  const o = await ortakDegerler(veri.dosyaDurumu);
  const durumDegisti = (mevcut.cmkEki?.cmkDurumu ?? "AKTIF") !== veri.dosyaDurumu;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.davaDosyasi.update({
        where: { id },
        data: {
          konu: veri.suc,
          davaKonusu: veri.suc,
          birimAdi: veri.birim,
          dosyaNo: veri.dosyaNo,
          durusmaTarihi: veri.durusmaTarihi,
          sonrakiKontrolTarihi: veri.sonrakiKontrolTarihi,
          // Durum yalnizca CMK durumu degistiyse ortak alanlara yansir (elle ayarlanmis durum kodu ezilmesin).
          ...(durumDegisti
            ? { durumId: o.durumId, durumKoduId: o.durumKoduId ?? undefined, kapanisTarihi: veri.dosyaDurumu === "KAPANDI" ? new Date() : null }
            : {}),
          surum: { increment: 1 },
        },
      });
      await tx.cMKDosyaEki.upsert({ where: { davaDosyasiId: id }, create: { davaDosyasiId: id, ...ekVerisi(veri) }, update: ekVerisi(veri) });

      // Muvekkil baglantisi: tek bagli kisi varsa yeni secime cevrilir; birden fazlaysa yalniz yeni secim eklenir (digerleri korunur).
      const bagli = mevcut.muvekkiller;
      if (veri.musteriId && !bagli.some((m) => m.musteriId === veri.musteriId)) {
        if (bagli.length === 1) await tx.dosyaMuvekkili.delete({ where: { id: bagli[0].id } });
        await tx.dosyaMuvekkili.create({ data: { dosyaId: id, musteriId: veri.musteriId } });
      } else if (!veri.musteriId && bagli.length === 1) {
        await tx.dosyaMuvekkili.delete({ where: { id: bagli[0].id } });
      }
    });
  } catch (hata) {
    if (ayniDosyaHatasiMi(hata)) throw new Error("Bu müvekkil dosyada zaten kayıtlı.");
    throw new Error("Dosya güncellenemedi. Bilgileri kontrol edip tekrar deneyin.");
  }

  revalidatePath("/kokpit/cmk-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${id}`);
  redirect(`/kokpit/dava-dosyalari/${id}`);
}

// Listeden tek tikla durum degistirme. Ust cubuktaki "geri al" ile geri alinabilir.
export async function cmkDurumDegistir(id: string, durum: CMKDosyaDurumu): Promise<{ hata?: string }> {
  if (!(durum in DOSYA_DURUMU_ETIKETLERI)) return { hata: "Geçerli bir dosya durumu seçin." };
  const mevcut = await prisma.davaDosyasi.findFirst({
    where: { id, tur: { is: { kod: CMK_TUR_KODU } } },
    select: { dosyaNo: true, durumId: true, durumKoduId: true, kapanisTarihi: true, cmkEki: { select: { cmkDurumu: true, muvekkilAdi: true } } },
  });
  if (!mevcut) return { hata: "CMK dosyası bulunamadı." };
  const eski = mevcut.cmkEki?.cmkDurumu ?? "AKTIF";
  if (eski === durum) return {};
  const o = await ortakDegerler(durum);
  const durumKoduId = o.durumKoduId ?? mevcut.durumKoduId;
  const kapanisTarihi = durum === "KAPANDI" ? new Date() : null;

  await prisma.$transaction([
    prisma.davaDosyasi.update({ where: { id }, data: { durumId: o.durumId, durumKoduId, kapanisTarihi, surum: { increment: 1 } } }),
    prisma.cMKDosyaEki.upsert({ where: { davaDosyasiId: id }, create: { davaDosyasiId: id, cmkDurumu: durum }, update: { cmkDurumu: durum } }),
  ]);
  await cmkDurumuGunluge(
    `CMK durumu: ${mevcut.cmkEki?.muvekkilAdi ?? mevcut.dosyaNo} → ${DOSYA_DURUMU_ETIKETLERI[durum]}`,
    id,
    { cmkDurumu: eski, durumId: mevcut.durumId, durumKoduId: mevcut.durumKoduId, kapanisTarihi: mevcut.kapanisTarihi?.toISOString() ?? null },
    { cmkDurumu: durum, durumId: o.durumId, durumKoduId, kapanisTarihi: kapanisTarihi?.toISOString() ?? null },
  );

  revalidatePath("/kokpit/cmk-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${id}`);
  return {};
}
