"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { tcknGecerliMi } from "@/core/metin/tckn";
import { CMK_ASAMA_LISTESI, CMK_DURUM_KODU_LISTESI, CMK_KAPALI_DURUM_KODU } from "@/modules/cmk-dosyalari/lib/sabitler";
import { CMK_TUR_KODU } from "@/modules/cmk-dosyalari/lib/queries";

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
  atamaTarihi: Date | null;
  cmkGorevlendirmeVarMi: boolean;
  suc: string;
  birim: string;
  dosyaNo: string;
  durusmaTarihi: Date | null;
  durumKoduId: string; // Durum Kodu (dis durum: Acik/Kapali)
  durumKoduKod: string;
  asamaId: string | null; // Asama (ic durum: durum cizgisi); bos olabilir
  hukum: string | null;
  cezaMiktari: string | null;
  sonrakiKontrolTarihi: Date | null;
  notlar: string | null;
};

// Form verisini dogrular ve temizler; hem olustur hem guncelle burayi
// paylasir (bkz. ARCHITECTURE.md "CMK Dosyalari" - tek dogrulama noktasi).
// Kullaniciya asla ham bir veritabani hatasi gostermemek icin butun
// zorunlu/format kontrolleri burada, anlasilir Turkce mesajlarla yapilir.
async function formVerisiniHazirla(formData: FormData, mevcutDurumKoduId?: string | null, mevcutAsamaId?: string | null): Promise<CMKAlanlari> {
  const musteriId = metinYaAlNull(formData, "musteriId");
  let adSoyad = metinYaAlNull(formData, "adSoyad");
  let telefon = metinYaAlNull(formData, "telefon");
  const suc = metinYaAlNull(formData, "suc");
  const birim = metinYaAlNull(formData, "birim");
  const dosyaNo = metinYaAlNull(formData, "dosyaNo");
  const durumKoduId = String(formData.get("durumKoduId") ?? "").trim();
  const asamaId = String(formData.get("asamaId") ?? "").trim();

  if (!musteriId && !adSoyad) {
    throw new Error("Müvekkil seçin veya ad soyad girin.");
  }
  if (!suc) {
    throw new Error("Suç alanı zorunludur.");
  }
  if (!birim) {
    throw new Error("Birim alanı zorunludur.");
  }
  if (!dosyaNo) {
    throw new Error("Dosya No alanı zorunludur.");
  }
  // Listeler duzenlenebilir: Pasife alinmis bir secenek yeni secilemez; ancak dosyanin MEVCUT degeri
  // pasif olsa bile (kayit bozulmasin diye) korunabilir.
  const durum = durumKoduId ? await secenekCoz(durumKoduId, CMK_DURUM_KODU_LISTESI, mevcutDurumKoduId) : null;
  if (!durum) {
    throw new Error("Geçerli bir durum kodu seçin.");
  }
  const asama = asamaId ? await secenekCoz(asamaId, CMK_ASAMA_LISTESI, mevcutAsamaId) : null;
  if (asamaId && !asama) {
    throw new Error("Geçerli bir aşama seçin.");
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
    atamaTarihi: tarihYaAlNull(formData, "atamaTarihi"),
    cmkGorevlendirmeVarMi: formData.get("cmkGorevlendirmeVarMi") === "on",
    suc,
    birim,
    dosyaNo,
    durusmaTarihi: tarihYaAlNull(formData, "durusmaTarihi"),
    durumKoduId: durum.id,
    durumKoduKod: durum.kod,
    asamaId: asama?.id ?? null,
    hukum: metinYaAlNull(formData, "hukum"),
    cezaMiktari: metinYaAlNull(formData, "cezaMiktari"),
    sonrakiKontrolTarihi: tarihYaAlNull(formData, "sonrakiKontrolTarihi"),
    notlar: metinYaAlNull(formData, "notlar"),
  };
}

function ayniDosyaHatasiMi(hata: unknown): boolean {
  return hata instanceof Prisma.PrismaClientKnownRequestError && hata.code === "P2002";
}

async function secenekCoz(id: string, liste: string, mevcutId?: string | null) {
  const d = await prisma.secenekDegeri.findFirst({
    where: { id, liste: { anahtar: liste } },
    select: { id: true, kod: true, etiket: true, aktifMi: true },
  });
  if (!d || (!d.aktifMi && d.id !== mevcutId)) return null;
  return { id: d.id, kod: d.kod, etiket: d.etiket };
}

async function secenekId(liste: string, kod: string): Promise<string | null> {
  const d = await prisma.secenekDegeri.findFirst({ where: { kod, liste: { anahtar: liste } }, select: { id: true } });
  return d?.id ?? null;
}

async function ortakDegerler() {
  const [turId, yargiKoluId] = await Promise.all([secenekId("dosya_turu", CMK_TUR_KODU), secenekId("yargi_kolu", "ceza")]);
  if (!turId) {
    throw new Error("CMK dosya türü sistemde tanımlı değil. Sayfayı yenileyip tekrar deneyin; sürerse yöneticiye bildirin.");
  }
  return { turId, yargiKoluId };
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
    atamaTarihi: v.atamaTarihi,
    cmkGorevlendirmeVarMi: v.cmkGorevlendirmeVarMi,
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
  const o = await ortakDegerler();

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
        durumId: veri.durumKoduId,
        durumKoduId: veri.asamaId,
        acilisTarihi: new Date(),
        kapanisTarihi: veri.durumKoduKod === CMK_KAPALI_DURUM_KODU ? new Date() : null,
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
  const mevcut = await prisma.davaDosyasi.findFirst({
    where: { id, tur: { is: { kod: CMK_TUR_KODU } } },
    select: { id: true, durumId: true, durumKoduId: true, kapanisTarihi: true, muvekkiller: { select: { id: true, musteriId: true } } },
  });
  if (!mevcut) throw new Error("CMK dosyası bulunamadı.");
  const veri = await formVerisiniHazirla(formData, mevcut.durumId, mevcut.durumKoduId);
  if (await ayniDosyaVarMi(veri.birim, veri.dosyaNo, id)) {
    throw new Error(`"${veri.birim}" biriminde "${veri.dosyaNo}" numaralı başka bir CMK dosyası zaten kayıtlı.`);
  }
  const durumDegisti = mevcut.durumId !== veri.durumKoduId;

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
          durumId: veri.durumKoduId,
          durumKoduId: veri.asamaId,
          // Kapanis tarihi yalniz Durum Kodu degistiyse guncellenir.
          ...(durumDegisti ? { kapanisTarihi: veri.durumKoduKod === CMK_KAPALI_DURUM_KODU ? new Date() : null } : {}),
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

