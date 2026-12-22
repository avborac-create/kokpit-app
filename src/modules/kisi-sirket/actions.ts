"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

async function girisYap() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function metin(formData: FormData, alan: string): string | null {
  const d = String(formData.get(alan) ?? "").trim();
  return d || null;
}

// B: bir kaydi (ör. sirket) bir kisiye bagla; kaldirilabilir (bag silinir, kayit silinmez).
export async function bagliKisiAyarla(musteriId: string, formData: FormData) {
  await girisYap();
  const kisiId = metin(formData, "kisiId");
  if (kisiId === musteriId) throw new Error("Bir kayıt kendine bağlanamaz.");
  // Dongu onleme: secilen kisi zaten bu kayda bagliysa kabul etme.
  if (kisiId) {
    const kisi = await prisma.musteri.findUnique({ where: { id: kisiId }, select: { bagliKisiId: true } });
    if (kisi?.bagliKisiId === musteriId) throw new Error("Bu kişi zaten bu kayda bağlı; karşılıklı bağ kurulamaz.");
  }
  await prisma.musteri.update({
    where: { id: musteriId },
    data: { bagliKisiId: kisiId, bagliSifat: kisiId ? metin(formData, "sifat") : null },
  });
  revalidatePath(`/kokpit/musteriler/${musteriId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

// C: dosyaya ilgili kisi ekle (taraf degil; sifat serbest metin).
export async function ilgiliKisiEkle(dosyaId: string, formData: FormData) {
  const k = await girisYap();
  const musteriId = metin(formData, "musteriId");
  if (!musteriId) throw new Error("Kişi seçilmedi.");
  const var_ = await prisma.dosyaIlgiliKisi.findFirst({ where: { dosyaId, musteriId, kaldirmaTarihi: null } });
  if (var_) {
    await prisma.dosyaIlgiliKisi.update({ where: { id: var_.id }, data: { sifat: metin(formData, "sifat") } });
  } else {
    await prisma.dosyaIlgiliKisi.create({ data: { dosyaId, musteriId, sifat: metin(formData, "sifat"), ekleyenId: k.kullaniciId } });
  }
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

// Silmek yerine kaldirma tarihi yazilir (kim/ne zaman izi kalir); "Geri al" ile geri gelir.
export async function ilgiliKisiKaldir(dosyaId: string, kayitId: string) {
  const k = await girisYap();
  await prisma.dosyaIlgiliKisi.update({ where: { id: kayitId }, data: { kaldirmaTarihi: new Date(), kaldiranId: k.kullaniciId } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

export async function ilgiliKisiGeriAl(dosyaId: string, kayitId: string) {
  await girisYap();
  await prisma.dosyaIlgiliKisi.update({ where: { id: kayitId }, data: { kaldirmaTarihi: null, kaldiranId: null } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}
