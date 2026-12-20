"use server";

import { revalidatePath } from "next/cache";
import type { CantaListesi } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

// Canta: dosyayi kisiye ozel listeye ekler/cikarir (adina calisirken hedef kullanicinin listesi degisir).
// Cikarmak yalniz listeden kaldirir, dosyaya dokunmaz; tekrar eklenerek geri alinir.
export async function cantaDegistir(dosyaId: string, liste: CantaListesi, ekli: boolean) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Oturum bulunamadı.");
  if (ekli) {
    const dosya = await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { id: true } });
    if (!dosya) throw new Error("Dosya bulunamadı.");
    await prisma.hizliDosya.upsert({
      where: { kullaniciId_dosyaId_liste: { kullaniciId: kullanici.kullaniciId, dosyaId, liste } },
      create: { kullaniciId: kullanici.kullaniciId, dosyaId, liste },
      update: {},
    });
  } else {
    await prisma.hizliDosya.deleteMany({ where: { kullaniciId: kullanici.kullaniciId, dosyaId, liste } });
  }
  revalidatePath("/kokpit", "layout");
}
