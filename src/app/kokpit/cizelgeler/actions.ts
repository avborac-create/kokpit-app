"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { basHarfler, pazartesiyeCek, satirlariOku, tarihEkle, type CizelgeSatiri } from "./ortak";

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function yenile() {
  revalidatePath("/kokpit/cizelgeler");
}

// Sorumlular sırayla dönüşümlü atanır (ör. Bora, Oğuzhan, Bora, Oğuzhan…).
export async function cizelgeOlustur(ad: string, baslangic: string, haftaSayisi: number, sorumluMetni: string, gunSayisi: number): Promise<{ hata?: string; id?: string }> {
  const k = await girisli();
  const baslik = ad.trim();
  if (!baslik) return { hata: "Çizelge adı boş olamaz." };
  const pzt = pazartesiyeCek(baslangic);
  if (!pzt) return { hata: "Başlangıç tarihi geçersiz." };
  if (!Number.isInteger(haftaSayisi) || haftaSayisi < 1 || haftaSayisi > 52) return { hata: "Hafta sayısı 1 ile 52 arasında olmalı." };
  const kisiler = sorumluMetni.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12);
  if (kisiler.length === 0) return { hata: "En az bir sorumlu adı yazın." };
  const satirlar: CizelgeSatiri[] = Array.from({ length: haftaSayisi }, (_, i) => ({ id: randomUUID(), sorumlu: kisiler[i % kisiler.length].slice(0, 60) }));
  const c = await prisma.cizelge.create({ data: { ad: baslik, baslangic: tarihEkle(pzt, 0), gunSayisi: gunSayisi === 7 ? 7 : 5, satirlar, olusturanId: k.kullaniciId } });
  yenile();
  return { id: c.id };
}

// Hücreye tıklama: boşsa işaretler (işaretleyenin baş harfleri), doluysa geri alır.
export async function hucreIsaretle(cizelgeId: string, satirId: string, gun: number): Promise<{ hata?: string }> {
  const k = await girisli();
  const c = await prisma.cizelge.findUnique({ where: { id: cizelgeId }, select: { gunSayisi: true, satirlar: true } });
  if (!c) return { hata: "Çizelge bulunamadı." };
  if (!satirlariOku(c.satirlar).some((s) => s.id === satirId)) return { hata: "Satır bulunamadı." };
  if (!Number.isInteger(gun) || gun < 0 || gun >= c.gunSayisi) return { hata: "Gün geçersiz." };
  const anahtar = { cizelgeId_satirId_gun: { cizelgeId, satirId, gun } };
  if (await prisma.cizelgeHucresi.findUnique({ where: anahtar })) {
    await prisma.cizelgeHucresi.delete({ where: anahtar });
  } else {
    await prisma.cizelgeHucresi.create({ data: { cizelgeId, satirId, gun, deger: basHarfler(k.adSoyad), isaretleyenAd: k.adSoyad } });
  }
  await prisma.cizelge.update({ where: { id: cizelgeId }, data: { guncellemeTarihi: new Date() } });
  yenile();
  return {};
}

async function satirlariDegistir(id: string, degistir: (s: CizelgeSatiri[]) => CizelgeSatiri[] | string) {
  const c = await prisma.cizelge.findUnique({ where: { id }, select: { satirlar: true } });
  if (!c) return { hata: "Çizelge bulunamadı." };
  const sonuc = degistir(satirlariOku(c.satirlar));
  if (typeof sonuc === "string") return { hata: sonuc };
  await prisma.cizelge.update({ where: { id }, data: { satirlar: sonuc, guncellemeTarihi: new Date() } });
  yenile();
  return {};
}

// Sonraki haftayı ekler; sorumlu, mevcut sorumluların sırasıyla dönüşümlü gelir.
export async function haftaEkle(id: string, adet = 1): Promise<{ hata?: string }> {
  await girisli();
  const n = Math.min(Math.max(Math.trunc(adet) || 1, 1), 12);
  return satirlariDegistir(id, (s) => {
    if (s.length + n > 104) return "En fazla 104 hafta eklenebilir.";
    const kisiler = [...new Set(s.map((x) => x.sorumlu))];
    if (kisiler.length === 0) return "Önce en az bir hafta olmalı.";
    const yeni = Array.from({ length: n }, (_, i) => ({ id: randomUUID(), sorumlu: kisiler[(s.length + i) % kisiler.length] }));
    return [...s, ...yeni];
  });
}

// Bu haftadan sonraki tüm haftalarda sırayı bir kaydırır (iki kişide: herkesin yeri değişir).
// İki kişide tekrar uygulamak eski düzene döndürür.
export async function sonrasiniTersCevir(id: string, satirId: string): Promise<{ hata?: string }> {
  await girisli();
  return satirlariDegistir(id, (s) => {
    const bas = s.findIndex((x) => x.id === satirId);
    if (bas < 0) return "Hafta bulunamadı.";
    const kisiler = [...new Set(s.map((x) => x.sorumlu))];
    if (kisiler.length < 2) return "Sırayı çevirmek için en az iki sorumlu gerekir.";
    return s.map((x, i) => (i >= bas ? { ...x, sorumlu: kisiler[(kisiler.indexOf(x.sorumlu) + 1) % kisiler.length] } : x));
  });
}

export async function sorumluDegistir(id: string, satirId: string, sorumlu: string): Promise<{ hata?: string }> {
  await girisli();
  const b = sorumlu.trim().slice(0, 60);
  if (!b) return { hata: "Sorumlu adı boş olamaz." };
  return satirlariDegistir(id, (s) => s.map((x) => (x.id === satirId ? { ...x, sorumlu: b } : x)));
}

// Silmek yerine gizler; işaretler korunur, "Gizlileri göster" ile geri açılır.
export async function haftaGizle(id: string, satirId: string, gizli: boolean): Promise<{ hata?: string }> {
  await girisli();
  return satirlariDegistir(id, (s) => s.map((x) => (x.id === satirId ? { ...x, gizli } : x)));
}

export async function cizelgeAdiDegistir(id: string, ad: string): Promise<{ hata?: string }> {
  await girisli();
  const b = ad.trim();
  if (!b) return { hata: "Çizelge adı boş olamaz." };
  await prisma.cizelge.update({ where: { id }, data: { ad: b, guncellemeTarihi: new Date() } });
  yenile();
  return {};
}

// Silmek yerine arşive alır; arşivden geri getirilebilir.
export async function cizelgeArsivle(id: string, arsivde: boolean): Promise<{ hata?: string }> {
  await girisli();
  await prisma.cizelge.update({ where: { id }, data: { arsivde, guncellemeTarihi: new Date() } });
  yenile();
  return {};
}
