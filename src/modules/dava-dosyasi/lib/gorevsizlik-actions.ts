"use server";

// Gorevsizlik / yetkisizlik: dava AYNI dosyada surer. Eski mahkeme ve esas
// dosyanin `birimGecmisi` alaninda tutulur; kayit silinmez, geri alinir
// (iptal isareti) ve duzeltilir (eskisi iptal, yenisi eklenir).
import { randomUUID } from "node:crypto";
import { ilkIsGununeUzat } from "@/core/tarih/is-gunu";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { dosyaKimligiHatasi } from "./dosya-kimligi";
import { birimKatalogHatasi } from "./adli-birim";

export type BirimGecmisKaydi = {
  id: string;
  tip: "GOREVSIZLIK" | "YETKISIZLIK";
  kararTarihi: string | null;
  kesinlesmeTarihi: string | null;
  gondermeTalebiTarihi: string | null;
  eskiBirim: string | null;
  eskiDosyaNo: string | null;
  yeniBirim: string | null;
  yeniDosyaNo: string | null;
  // false: kartta yeni mahkeme zaten yaziliydi, yalniz eski bilgi islendi.
  kartDegisti: boolean;
  kim: string;
  tarih: string;
  iptal?: { kim: string; tarih: string; neden: "geri_alindi" | "duzeltildi" };
};

export type GorevsizlikGirdisi = {
  tip: BirimGecmisKaydi["tip"];
  kartDegisti: boolean;
  // kartDegisti ise yeni mahkeme/esas, degilse ESKI mahkeme/esas.
  birim: string;
  dosyaNo: string;
  kararTarihi: string;
  kesinlesmeTarihi: string;
  gondermeTalebiTarihi: string;
};

const gorevKaynagi = (kayitId: string) => `gorevsizlik:${kayitId}`;

function gunVer(deger: string, ad: string): string | null {
  const d = deger.trim();
  if (!d) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || d < "1980" || d > "2100") {
    throw new Error(`${ad} geçerli bir tarih değil.`);
  }
  return d;
}

function gecmisOku(deger: unknown): BirimGecmisKaydi[] {
  return Array.isArray(deger) ? (deger as BirimGecmisKaydi[]) : [];
}

async function dosyaOku(dosyaId: string) {
  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id: dosyaId },
    select: { birimAdi: true, dosyaNo: true, birimGecmisi: true, surum: true, sorumluAvukatId: true },
  });
  if (!dosya) throw new Error("Dosya bulunamadı.");
  return dosya;
}

async function gorevleriKapat(kayitId: string, not: string) {
  const acik = await prisma.is.findMany({
    where: { kaynak: gorevKaynagi(kayitId), durum: { not: "TAMAMLANDI" } },
    select: { id: true, aciklama: true },
  });
  for (const g of acik) {
    await prisma.is.update({
      where: { id: g.id },
      data: {
        durum: "TAMAMLANDI",
        tamamlanmaTarihi: new Date(),
        guncellemeTarihi: new Date(),
        aciklama: [g.aciklama, not].filter(Boolean).join("\n"),
      },
    });
  }
}

// Surum kontrollu yazma: arada baska biri kaydettiyse sessizce ezilmez.
async function dosyaYaz(dosyaId: string, surum: number, data: Prisma.DavaDosyasiUpdateManyMutationInput) {
  const sonuc = await prisma.davaDosyasi.updateMany({
    where: { id: dosyaId, surum },
    data: { ...data, surum: { increment: 1 } },
  });
  if (sonuc.count === 0) throw new Error("Dosya bu sırada başkası tarafından değiştirildi. Sayfayı yenileyip tekrar deneyin.");
}

function yenile(dosyaId: string) {
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/isler");
}

// Hata, sunucu aksiyonundan metin olarak doner (yayinda firlatilan mesaj gizlenir).
export async function gorevsizlikKaydet(
  dosyaId: string,
  girdi: GorevsizlikGirdisi,
  duzeltilenId: string | null,
): Promise<{ hata?: string }> {
  try {
    const kullanici = await mevcutKullanici();
    if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
    const dosya = await dosyaOku(dosyaId);
    const gecmis = gecmisOku(dosya.birimGecmisi);
    const aktifler = gecmis.filter((k) => !k.iptal);
    const duzeltilen = duzeltilenId ? aktifler.at(-1) : undefined;
    if (duzeltilenId && duzeltilen?.id !== duzeltilenId) throw new Error("Yalnız son kayıt düzeltilebilir.");

    const birim = girdi.birim.trim() || null;
    const dosyaNo = girdi.dosyaNo.trim() || null;
    if (girdi.tip !== "GOREVSIZLIK" && girdi.tip !== "YETKISIZLIK") throw new Error("Karar türünü seçin.");
    if (!birim) throw new Error(girdi.kartDegisti ? "Yeni mahkemeyi seçin." : "Eski mahkemeyi seçin.");

    // Duzeltmede kartin onceki (kayittan onceki) hali esas alinir.
    const kartOnce =
      duzeltilen?.kartDegisti
        ? { birimAdi: duzeltilen.eskiBirim, dosyaNo: duzeltilen.eskiDosyaNo }
        : { birimAdi: dosya.birimAdi, dosyaNo: dosya.dosyaNo };
    if (duzeltilen?.kartDegisti) kartAyniMi(dosya, duzeltilen);

    const katalog = await birimKatalogHatasi(birim, girdi.kartDegisti ? kartOnce.birimAdi : null);
    // Eski birim katalogda olmayabilir ama duzeltmede onceden kayitli deger korunur.
    if (katalog && birim !== duzeltilen?.eskiBirim && birim !== duzeltilen?.yeniBirim) throw new Error(katalog);
    const kimlik = dosyaKimligiHatasi(birim, dosyaNo);
    if (kimlik) throw new Error(kimlik);
    if (girdi.kartDegisti && birim === kartOnce.birimAdi) throw new Error("Yeni mahkeme, karttaki mahkemeyle aynı olamaz.");
    if (!girdi.kartDegisti && birim === kartOnce.birimAdi) throw new Error("Eski mahkeme, karttaki mahkemeyle aynı olamaz.");

    const kayit: BirimGecmisKaydi = {
      id: randomUUID(),
      tip: girdi.tip,
      kararTarihi: gunVer(girdi.kararTarihi, "Karar tarihi"),
      kesinlesmeTarihi: gunVer(girdi.kesinlesmeTarihi, "Kesinleşme / tebliğ tarihi"),
      gondermeTalebiTarihi: gunVer(girdi.gondermeTalebiTarihi, "Gönderme talebi tarihi"),
      eskiBirim: girdi.kartDegisti ? kartOnce.birimAdi : birim,
      eskiDosyaNo: girdi.kartDegisti ? kartOnce.dosyaNo : dosyaNo,
      yeniBirim: girdi.kartDegisti ? birim : kartOnce.birimAdi,
      yeniDosyaNo: girdi.kartDegisti ? dosyaNo : kartOnce.dosyaNo,
      kartDegisti: girdi.kartDegisti,
      kim: kullanici.adSoyad,
      tarih: new Date().toISOString(),
    };

    const yeniGecmis = [
      ...gecmis.map((k) =>
        k.id === duzeltilen?.id ? { ...k, iptal: { kim: kullanici.adSoyad, tarih: kayit.tarih, neden: "duzeltildi" as const } } : k,
      ),
      kayit,
    ];

    // Karta yazilacak deger: yeni kayit karti degistiriyorsa yenisi; degilse
    // duzeltilen kayit karti degistirmisse eski hale donulur.
    const kart = girdi.kartDegisti
      ? { birimAdi: birim, dosyaNo }
      : duzeltilen?.kartDegisti
        ? kartOnce
        : {};

    await dosyaYaz(dosyaId, dosya.surum, { ...kart, birimGecmisi: yeniGecmis as unknown as Prisma.InputJsonValue });
    if (duzeltilen) await gorevleriKapat(duzeltilen.id, "Kayıt düzeltildi.");

    // Dosya yeni mahkemede esas aldiysa gonderme isi bitmistir.
    const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
    const ortak = {
      dosyaId,
      kaynak: gorevKaynagi(kayit.id),
      sorumluId: dosya.sorumluAvukatId ?? kullanici.kullaniciId,
      olusturanId: kullanici.kullaniciId,
      tur: "PARCA",
      sinif: "ANA",
    };
    if (girdi.kartDegisti && !dosyaNo) {
      if (!kayit.gondermeTalebiTarihi && kayit.kesinlesmeTarihi) {
        const son = new Date(`${kayit.kesinlesmeTarihi}T00:00:00.000Z`);
        son.setUTCDate(son.getUTCDate() + 14);
        await prisma.is.create({
          data: {
            ...ortak,
            baslik: "Dosyanın görevli/yetkili mahkemeye gönderilmesini talep et (HMK m.20)",
            aciklama:
              "Süre iki haftadır; yapılmazsa dava açılmamış sayılır. Son gün, girilen kesinleşme/tebliğ tarihine 14 gün eklenerek hesaplandı (son gün tatilse ilk iş gününe uzatıldı): tarihi ve adli tatil etkisini ayrıca kontrol edin. Talep yapılınca dosyadaki kaydı “Düzelt” ile güncelleyin; görev kendiliğinden kapanır.",
            zamanBaskisi: "SON_GUN",
            vade: ilkIsGununeUzat(son),
          },
        });
      } else if (!kayit.gondermeTalebiTarihi) {
        await prisma.is.create({
          data: {
            ...ortak,
            baslik: "Görevsizlik/yetkisizlik: kesinleşme tarihini ve gönderme talebi süresini takip et",
            aciklama:
              "Kesinleşme / tebliğ tarihi henüz girilmedi. HMK m.20 uyarınca iki hafta içinde gönderme talebi yapılmazsa dava açılmamış sayılır. Tarih belli olunca dosyadaki kaydı “Düzelt” ile güncelleyin.",
            zamanBaskisi: "TESLIM",
            vade: new Date(bugun),
          },
        });
      } else {
        await prisma.is.create({
          data: {
            ...ortak,
            baslik: "Yeni mahkemedeki esas numarasını dosyaya işle",
            aciklama: "Gönderme talebi yapıldı. Esas numarası belli olunca dosyadaki kaydı “Düzelt” ile güncelleyin; görev kendiliğinden kapanır.",
            zamanBaskisi: "TESLIM",
            vade: new Date(bugun),
          },
        });
      }
    }
    yenile(dosyaId);
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

// Kart, kayittan sonra elle degistirildiyse uzerine yazilmaz.
function kartAyniMi(dosya: { birimAdi: string | null; dosyaNo: string | null }, kayit: BirimGecmisKaydi) {
  if (dosya.birimAdi !== kayit.yeniBirim || dosya.dosyaNo !== kayit.yeniDosyaNo) {
    throw new Error("Karttaki mahkeme veya dosya numarası bu kayıttan sonra değiştirilmiş. Künyeden düzeltin.");
  }
}

export async function gorevsizlikGeriAl(dosyaId: string, kayitId: string): Promise<{ hata?: string }> {
  try {
    const kullanici = await mevcutKullanici();
    if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
    const dosya = await dosyaOku(dosyaId);
    const gecmis = gecmisOku(dosya.birimGecmisi);
    const son = gecmis.filter((k) => !k.iptal).at(-1);
    if (!son || son.id !== kayitId) throw new Error("Yalnız son kayıt geri alınabilir.");
    if (son.kartDegisti) kartAyniMi(dosya, son);

    const yeniGecmis = gecmis.map((k) =>
      k.id === son.id
        ? { ...k, iptal: { kim: kullanici.adSoyad, tarih: new Date().toISOString(), neden: "geri_alindi" as const } }
        : k,
    );
    await dosyaYaz(dosyaId, dosya.surum, {
      ...(son.kartDegisti ? { birimAdi: son.eskiBirim, dosyaNo: son.eskiDosyaNo } : {}),
      birimGecmisi: yeniGecmis as unknown as Prisma.InputJsonValue,
    });
    await gorevleriKapat(son.id, "Kayıt geri alındı.");
    yenile(dosyaId);
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Geri alınamadı." };
  }
}
