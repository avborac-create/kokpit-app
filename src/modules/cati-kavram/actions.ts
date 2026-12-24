"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

async function girisYap() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function yenile() {
  revalidatePath("/kokpit/cati-kavram");
  revalidatePath("/kokpit/dava-dosyalari");
}

function adOku(formData: FormData): string {
  const ad = String(formData.get("ad") ?? "").trim();
  if (!ad) throw new Error("Çatı Kavram adı boş olamaz.");
  return ad;
}

export async function catiOlustur(formData: FormData) {
  const k = await girisYap();
  await prisma.catiKavram.create({ data: { ad: adOku(formData), olusturanId: k.kullaniciId } });
  yenile();
}

export async function catiAdDegistir(catiId: string, formData: FormData) {
  const k = await girisYap();
  await prisma.catiKavram.update({
    where: { id: catiId },
    data: { ad: adOku(formData), guncelleyenId: k.kullaniciId, guncellemeTarihi: new Date() },
  });
  yenile();
}

// Silme yok: kaldirma tarihi yazilir (iz kalir), "Geri al" ile geri gelir.
export async function catiDurumDegistir(catiId: string, kaldir: boolean) {
  const k = await girisYap();
  await prisma.catiKavram.update({
    where: { id: catiId },
    data: { kaldirmaTarihi: kaldir ? new Date() : null, kaldiranId: kaldir ? k.kullaniciId : null },
  });
  yenile();
}

export async function catiUyeEkle(catiId: string, formData: FormData) {
  const k = await girisYap();
  const musteriId = String(formData.get("musteriId") ?? "");
  if (!musteriId) throw new Error("Üye seçilmedi.");
  await prisma.catiKavramUyesi.upsert({
    where: { catiId_musteriId: { catiId, musteriId } },
    create: { catiId, musteriId, ekleyenId: k.kullaniciId },
    update: { kaldirmaTarihi: null, kaldiranId: null, ekleyenId: k.kullaniciId },
  });
  yenile();
}

export async function catiUyeDurumDegistir(uyeId: string, kaldir: boolean) {
  const k = await girisYap();
  await prisma.catiKavramUyesi.update({
    where: { id: uyeId },
    data: { kaldirmaTarihi: kaldir ? new Date() : null, kaldiranId: kaldir ? k.kullaniciId : null },
  });
  yenile();
}
