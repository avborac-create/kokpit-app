"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

// Yildiz ac/kapat: kisiye ozeldir (adina calisirken hedef kullanicinin listesi degisir).
// Kapatmak yalniz listeden cikarir, dosyaya dokunmaz; tekrar yildizlanarak geri alinir.
export async function hizliDosyaDegistir(dosyaId: string, yildizli: boolean) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Oturum bulunamadı.");
  if (yildizli) {
    const dosya = await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { id: true } });
    if (!dosya) throw new Error("Dosya bulunamadı.");
    await prisma.hizliDosya.upsert({
      where: { kullaniciId_dosyaId: { kullaniciId: kullanici.kullaniciId, dosyaId } },
      create: { kullaniciId: kullanici.kullaniciId, dosyaId },
      update: {},
    });
  } else {
    await prisma.hizliDosya.deleteMany({ where: { kullaniciId: kullanici.kullaniciId, dosyaId } });
  }
  revalidatePath("/kokpit", "layout");
}
