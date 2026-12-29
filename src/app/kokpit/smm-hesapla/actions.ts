"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { smmHesapla, type SmmKalem, type SmmOranlar } from "./hesap";

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function yenile(...dosyaIdler: (string | null | undefined)[]) {
  revalidatePath("/kokpit/smm-hesapla");
  for (const d of new Set(dosyaIdler)) if (d) revalidatePath(`/kokpit/dava-dosyalari/${d}`);
}

type Giris = { ad: string; oranlar: SmmOranlar; kalemler: SmmKalem[]; not: string; dosyaId: string };

function dogrula(g: Giris): string | null {
  if (!g.ad.trim()) return "Hesaba bir ad verin (ör. müvekkil ya da dosya özeti).";
  const o = g.oranlar;
  for (const v of [o.kdv, o.tevkifat, o.stopaj]) if (!Number.isFinite(v) || v < 0 || v > 100) return "Oranlar 0 ile 100 arasında olmalı.";
  if (g.kalemler.length === 0 || g.kalemler.every((k) => !k.kurus)) return "En az bir alacak kaleminin tutarı girilmeli.";
  return null;
}

// Hesabı kaydeder (id boşsa yeni, doluysa düzeltme). Önceki hâli geçmişe yazılır; kimin ne zaman değiştirdiği izlenir.
export async function smmKaydet(id: string, g: Giris): Promise<{ hata?: string; id?: string }> {
  const k = await girisli();
  const hata = dogrula(g);
  if (hata) return { hata };
  const sonuc = smmHesapla(g.kalemler, g.oranlar);
  const veri = { ad: g.ad.trim(), dosyaId: g.dosyaId || null, oranlar: g.oranlar, kalemler: g.kalemler, sonuc, not: g.not.trim() || null, guncellemeTarihi: new Date(), guncelleyenAd: k.adSoyad };
  if (!id) {
    const r = await prisma.smmHesabi.create({ data: { ...veri, olusturanAd: k.adSoyad } });
    yenile(r.dosyaId);
    return { id: r.id };
  }
  const eski = await prisma.smmHesabi.findUnique({ where: { id } });
  if (!eski) return { hata: "Hesap bulunamadı." };
  const gecmis = Array.isArray(eski.gecmis) ? eski.gecmis : [];
  gecmis.push({ kim: k.adSoyad, ne: "Düzeltildi", zaman: new Date().toISOString(), onceki: { ad: eski.ad, dosyaId: eski.dosyaId, oranlar: eski.oranlar, kalemler: eski.kalemler, sonuc: eski.sonuc } } as never);
  await prisma.smmHesabi.update({ where: { id }, data: { ...veri, gecmis } });
  yenile(eski.dosyaId, veri.dosyaId);
  return { id };
}

// Hesabı dosyaya bağlar, başka dosyaya taşır ya da dosyadan ayırır (dosyaId boş).
export async function smmDosyaBagla(id: string, dosyaId: string): Promise<{ hata?: string }> {
  const k = await girisli();
  const eski = await prisma.smmHesabi.findUnique({ where: { id } });
  if (!eski) return { hata: "Hesap bulunamadı." };
  if (dosyaId && !(await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { id: true } }))) return { hata: "Dosya bulunamadı." };
  const gecmis = Array.isArray(eski.gecmis) ? eski.gecmis : [];
  gecmis.push({ kim: k.adSoyad, ne: dosyaId ? "Dosyaya bağlandı" : "Dosyadan ayrıldı", zaman: new Date().toISOString(), onceki: { dosyaId: eski.dosyaId } } as never);
  await prisma.smmHesabi.update({ where: { id }, data: { dosyaId: dosyaId || null, gecmis, guncelleyenAd: k.adSoyad, guncellemeTarihi: new Date() } });
  yenile(eski.dosyaId, dosyaId);
  return {};
}

// Silmek yerine arşive alır; arşivden geri getirilebilir.
export async function smmArsivle(id: string, arsivde: boolean): Promise<{ hata?: string }> {
  const k = await girisli();
  const eski = await prisma.smmHesabi.findUnique({ where: { id } });
  if (!eski) return { hata: "Hesap bulunamadı." };
  const gecmis = Array.isArray(eski.gecmis) ? eski.gecmis : [];
  gecmis.push({ kim: k.adSoyad, ne: arsivde ? "Arşive alındı" : "Arşivden çıkarıldı", zaman: new Date().toISOString() } as never);
  await prisma.smmHesabi.update({ where: { id }, data: { arsivde, gecmis, guncelleyenAd: k.adSoyad, guncellemeTarihi: new Date() } });
  yenile(eski.dosyaId);
  return {};
}

// Dosya arama kutusu için kısa liste.
export async function smmDosyaAra(q: string): Promise<{ id: string; ad: string }[]> {
  await girisli();
  const t = q.trim();
  if (t.length < 2) return [];
  const liste = await prisma.davaDosyasi.findMany({
    where: { OR: [{ dosyaNo: { contains: t, mode: "insensitive" } }, ...(Number.isInteger(Number(t)) ? [{ kayitNo: Number(t) }] : [])] },
    select: { id: true, kayitNo: true, dosyaNo: true },
    orderBy: { kayitNo: "desc" },
    take: 8,
  });
  return liste.map((d) => ({ id: d.id, ad: `KP-${String(d.kayitNo).padStart(4, "0")}${d.dosyaNo ? ` · ${d.dosyaNo}` : ""}` }));
}
