"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

// Dosya Kümesi lideri: kümenin gündemdeki dosyasını seçer, değiştirir ya da (dosyaId boş) seçimi kaldırır.
// Yalnız kümenin kendi üyesi lider olabilir. Hiçbir dosya ya da cari kayda dokunmaz; her değişiklik iz kaydı bırakır,
// geri alma da aynı işlemdir (eski lider yeniden seçilir) ve ayrıca iz yazar.
export async function kumeLideriniBelirle(
  grupId: string,
  dosyaId: string | null,
  not?: string,
): Promise<{ ok: true; eskiLiderId: string | null } | { ok: false; hata: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { ok: false, hata: "Oturum bulunamadı." };

  const grup = await prisma.uyusmazlikGrubu.findUnique({ where: { id: grupId }, select: { id: true, liderDosyaId: true } });
  if (!grup) return { ok: false, hata: "Küme bulunamadı." };

  if (dosyaId) {
    const dosya = await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { uyusmazlikGrubuId: true } });
    if (!dosya || dosya.uyusmazlikGrubuId !== grupId) return { ok: false, hata: "Bu dosya kümenin üyesi değil." };
  }
  if (grup.liderDosyaId === dosyaId) return { ok: true, eskiLiderId: grup.liderDosyaId };

  await prisma.$transaction([
    prisma.uyusmazlikGrubu.update({ where: { id: grupId }, data: { liderDosyaId: dosyaId } }),
    prisma.kumeLiderGecmisi.create({
      data: {
        uyusmazlikGrubuId: grupId,
        eskiLiderId: grup.liderDosyaId,
        yeniLiderId: dosyaId,
        kullaniciAdi: kullanici.adSoyad,
        not: not ?? null,
      },
    }),
  ]);
  revalidatePath("/kokpit", "layout");
  return { ok: true, eskiLiderId: grup.liderDosyaId };
}
