"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { kimlikNoAdi, kimlikNoHatasi } from "@/core/metin/kimlik-no";
import { eksikBilgiGoreviOlustur, eksikBilgiGoreviniKapat } from "@/core/unvan/unvan-gorevi";
import { telefonBosMu } from "@/core/unvan/eksik-bilgi-kontrol";

async function musteriBilgisi(id: string) {
  return prisma.musteri.findUnique({
    where: { id },
    select: { adSoyadUnvan: true, kimlikNo: true, telefon: true, adres: true, il: true, ilce: true, tip: { select: { kod: true } }, _count: { select: { telefonlar: true } } },
  });
}

function eksikler(m: NonNullable<Awaited<ReturnType<typeof musteriBilgisi>>>): string[] {
  const e: string[] = [];
  if (m._count.telefonlar === 0 && telefonBosMu(m.telefon ?? "")) e.push("Telefon");
  if (!m.adres || !m.il || !m.ilce) e.push("Adres");
  if (!m.kimlikNo) e.push(kimlikNoAdi(m.tip.kod === "tuzel_kisi"));
  return e;
}

function yenile(id: string) {
  revalidatePath(`/kokpit/musteriler/${id}`);
  revalidatePath("/kokpit/isler");
}

// Numarayi yazar ya da (bos gonderilirse) siler; eksik bilgi gorevi buna gore guncellenir/kapanir.
export async function musteriKimlikNoKaydet(id: string, ham: string): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  const mevcut = await musteriBilgisi(id);
  if (!mevcut) return { hata: "Müvekkil bulunamadı." };
  const deger = ham.replace(/\s+/g, "");
  const hata = kimlikNoHatasi(deger, mevcut.tip.kod === "tuzel_kisi");
  if (hata) return { hata };
  const tarih = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul" }).format(new Date());
  await prisma.musteri.update({ where: { id }, data: { kimlikNo: deger || null, kimlikNoIzi: `${kullanici.adSoyad} · ${tarih}` } });
  const kalan = eksikler({ ...mevcut, kimlikNo: deger || null });
  if (kalan.length === 0) {
    await eksikBilgiGoreviniKapat(id);
  } else if (await prisma.is.findFirst({ where: { kaynak: `eksik:${id}`, durum: { not: "TAMAMLANDI" } }, select: { id: true } })) {
    await eksikBilgiGoreviOlustur({ ad: mevcut.adSoyadUnvan, eksikler: kalan, kayitId: id, kullaniciId: kullanici.kullaniciId });
  }
  yenile(id);
  return {};
}

export async function musteriKimlikGoreviAc(id: string): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  const m = await musteriBilgisi(id);
  if (!m) return { hata: "Müvekkil bulunamadı." };
  const kalan = eksikler(m);
  if (kalan.length > 0) await eksikBilgiGoreviOlustur({ ad: m.adSoyadUnvan, eksikler: kalan, kayitId: id, kullaniciId: kullanici.kullaniciId });
  yenile(id);
  return {};
}
