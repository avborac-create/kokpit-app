"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { MENU_BLOKLARI } from "@/core/menu/siralama";

// Yalniz oturumdaki kullanicinin kendi sirasi degisir (baskasininki degil).
// sira = null: varsayilan siraya donus (geri alma yolu).
export async function menuSirasiKaydet(sira: string[] | null) {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Bu işlem için yetkiniz yok.");
  let veri: string | null = null;
  if (sira) {
    const gecerli = new Set(MENU_BLOKLARI.map((b) => b.anahtar));
    const temiz = [...new Set(sira)].filter((a) => gecerli.has(a));
    veri = JSON.stringify(temiz);
  }
  await prisma.kullanici.update({ where: { id: k.kullaniciId }, data: { menuSirasi: veri } });
  revalidatePath("/kokpit", "layout");
}
