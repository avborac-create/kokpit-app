"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ASAMA_RENKLERI } from "@/modules/dava-dosyasi/lib/asama-rengi";

// Aşama rengi (büro standardı): yalnız yönetici belirler. renk=null varsayılana döndürür. Yalnız görünüm; veri değişmez.
// Eski renk iz kaydına yazılır; "geri al" eski rengi yeniden kaydetmektir.
export async function asamaRengiYaz(kod: string, renk: string | null): Promise<{ ok: true; onceki: string | null } | { ok: false; hata: string }> {
  const k = await mevcutKullanici();
  if (!k) return { ok: false, hata: "Oturum bulunamadı." };
  if (k.rol !== "YONETICI") return { ok: false, hata: "Aşama renklerini yalnız yönetici belirler." };
  if (!kod.trim()) return { ok: false, hata: "Aşama bulunamadı." };
  if (renk !== null && !(ASAMA_RENKLERI as readonly string[]).includes(renk)) return { ok: false, hata: "Renk geçersiz." };

  const mevcut = await prisma.asamaRengi.findUnique({ where: { kod }, select: { renk: true } });
  if (renk === null) {
    if (mevcut) await prisma.asamaRengi.delete({ where: { kod } });
  } else {
    await prisma.asamaRengi.upsert({ where: { kod }, create: { kod, renk, guncelleyen: k.adSoyad }, update: { renk, guncelleyen: k.adSoyad } });
  }
  await prisma.genelDuzenIzi.create({
    data: { islem: "asama-rengi", nesne: kod, onceki: mevcut?.renk ?? null, yeni: renk, kullaniciAdi: k.adSoyad },
  });
  revalidatePath("/kokpit/dava-dosyalari", "layout");
  return { ok: true, onceki: mevcut?.renk ?? null };
}
