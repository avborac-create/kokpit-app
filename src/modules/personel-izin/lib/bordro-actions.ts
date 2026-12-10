"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { izYaz, type Iz } from "./hesap";

type Sonuc = { hata?: string; tamam?: boolean };
const SAYFA = "/kokpit/personel-izin";
const DONEM = /^\d{4}-(0[1-9]|1[0-2])$/;

async function yonetici() {
  const k = await mevcutKullanici();
  if (!k || k.rol !== "YONETICI") throw new Error("Bordroları yalnız yönetici görebilir.");
  return k;
}
const hata = (e: unknown): Sonuc => ({ hata: e instanceof Error ? e.message : "İşlem yapılamadı." });

export async function bordroYukle(fd: FormData): Promise<Sonuc> {
  try {
    const k = await yonetici();
    const donem = String(fd.get("donem") ?? "");
    const dosya = fd.get("dosya");
    if (!DONEM.test(donem)) throw new Error("Bordronun ayını seçin.");
    if (!(dosya instanceof File) || dosya.size === 0) throw new Error("Bir dosya seçin.");
    if (dosya.size > 4 * 1024 * 1024) throw new Error("Dosya 4 MB'tan büyük olamaz.");
    if (!["application/pdf", "image/jpeg", "image/png"].includes(dosya.type)) throw new Error("Yalnız PDF, JPG ya da PNG yüklenebilir.");
    await prisma.bordro.create({
      data: {
        donem,
        dosyaAd: dosya.name.slice(0, 150),
        dosyaTur: dosya.type,
        icerik: Buffer.from(await dosya.arrayBuffer()),
        yukleyenId: k.kullaniciId,
        gecmis: [izYaz(k.adSoyad, "Bordro yüklendi")] as never,
      },
      select: { id: true },
    });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return hata(e);
  }
}

// Yanlis ay duzeltme, kaldirma ve geri alma. Kayit hic silinmez.
export async function bordroDegistir(id: string, degisiklik: { donem?: string; kaldirildi?: boolean }): Promise<Sonuc> {
  try {
    const k = await yonetici();
    if (degisiklik.donem !== undefined && !DONEM.test(degisiklik.donem)) throw new Error("Geçerli bir ay seçin.");
    const b = await prisma.bordro.findUnique({ where: { id }, select: { donem: true, gecmis: true } });
    if (!b) throw new Error("Kayıt bulunamadı.");
    const ozet = degisiklik.donem !== undefined ? `Ay düzeltildi: ${b.donem} → ${degisiklik.donem}` : degisiklik.kaldirildi ? "Kaldırıldı" : "Geri alındı";
    await prisma.bordro.update({
      where: { id },
      data: {
        ...(degisiklik.donem !== undefined ? { donem: degisiklik.donem } : {}),
        ...(degisiklik.kaldirildi !== undefined ? { kaldirildi: degisiklik.kaldirildi } : {}),
        gecmis: [...(Array.isArray(b.gecmis) ? (b.gecmis as Iz[]) : []), izYaz(k.adSoyad, ozet)] as never,
      },
      select: { id: true },
    });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return hata(e);
  }
}
