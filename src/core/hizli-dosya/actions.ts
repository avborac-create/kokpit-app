"use server";

import { revalidatePath } from "next/cache";
import type { CantaListesi } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { hizliDosyaGunluge } from "@/core/gunluk/islem-gunlugu";

// Canta: dosyayi kisiye ozel listeye ekler/cikarir (adina calisirken hedef kullanicinin listesi degisir).
// Cikarmak yalniz listeden kaldirir, dosyaya dokunmaz; tekrar eklenerek geri alinir.
export async function cantaDegistir(dosyaId: string, liste: CantaListesi, ekli: boolean) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Oturum bulunamadı.");
  const anahtar = { kullaniciId: kullanici.kullaniciId, dosyaId, liste };
  const once = (await prisma.hizliDosya.findFirst({ where: anahtar, select: { id: true } })) !== null;
  const bilgi = await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { id: true, dosyaNo: true, birimAdi: true } });
  if (ekli) {
    const dosya = bilgi;
    if (!dosya) throw new Error("Dosya bulunamadı.");
    await prisma.hizliDosya.upsert({
      where: { kullaniciId_dosyaId_liste: { kullaniciId: kullanici.kullaniciId, dosyaId, liste } },
      create: { kullaniciId: kullanici.kullaniciId, dosyaId, liste },
      update: {},
    });
  } else {
    await prisma.hizliDosya.deleteMany({ where: { kullaniciId: kullanici.kullaniciId, dosyaId, liste } });
  }
  // Islem gunlugune yazilir: ust cubuktaki Geri al / Son islemler ile yildiz geri alinabilir.
  const etiket = [bilgi?.dosyaNo, bilgi?.birimAdi].filter(Boolean).join(" ") || "Dosya";
  const listeAdi = liste === "HIZLI" ? "Hızlı Dosya" : "Sık Kullanılan";
  await hizliDosyaGunluge(ekli ? `${etiket} Çanta'ya (${listeAdi}) eklendi` : `${etiket} Çanta'dan (${listeAdi}) çıkarıldı`, kullanici.kullaniciId, dosyaId, liste, once, ekli);
  revalidatePath("/kokpit", "layout");
}
