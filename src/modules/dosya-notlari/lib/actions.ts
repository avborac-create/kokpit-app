"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { bolumGorunur } from "./veri";

export type NotSurumu = { id: string; metin: string; kim: string; tarih: string };

async function yetki() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Bu işlem için oturum açmalısınız.");
  return k;
}

function yenile(dosyaId: string) {
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Bölümün bu kullanıcıya görünür olduğunu doğrular (başkasının özel bölümüne dokunulamaz).
async function bolumuBul(bolumId: string, kullaniciId: string) {
  const b = await prisma.dosyaNotBolumu.findFirst({ where: { id: bolumId, ...bolumGorunur(kullaniciId) } });
  if (!b) throw new Error("Bölüm bulunamadı ya da erişiminiz yok.");
  return b;
}

async function notuBul(notId: string, kullaniciId: string) {
  const n = await prisma.dosyaNotKaydi.findFirst({ where: { id: notId, bolum: bolumGorunur(kullaniciId) }, include: { bolum: true } });
  if (!n) throw new Error("Not bulunamadı ya da erişiminiz yok.");
  return n;
}

export async function notBolumuEkle(dosyaId: string, ad: string, ozel: boolean): Promise<string> {
  const k = await yetki();
  const son = await prisma.dosyaNotBolumu.findFirst({ where: { davaDosyasiId: dosyaId }, orderBy: { sira: "desc" }, select: { sira: true } });
  const b = await prisma.dosyaNotBolumu.create({
    data: { davaDosyasiId: dosyaId, ad: ad.trim().slice(0, 60) || "Yeni bölüm", sira: (son?.sira ?? -1) + 1, olusturanId: k.kullaniciId, ozelKullaniciId: ozel ? k.kullaniciId : null },
  });
  yenile(dosyaId);
  return b.id;
}

export async function notBolumuAdiDegistir(bolumId: string, ad: string) {
  const k = await yetki();
  const b = await bolumuBul(bolumId, k.kullaniciId);
  const yeni = ad.trim().slice(0, 60);
  if (!yeni || yeni === b.ad) return;
  await prisma.dosyaNotBolumu.update({ where: { id: bolumId }, data: { ad: yeni } });
  yenile(b.davaDosyasiId);
}

// Silmek yerine arşivler; arsiv=false geri alır.
export async function notBolumuArsivle(bolumId: string, arsiv: boolean) {
  const k = await yetki();
  const b = await bolumuBul(bolumId, k.kullaniciId);
  await prisma.dosyaNotBolumu.update({ where: { id: bolumId }, data: { arsivTarihi: arsiv ? new Date() : null } });
  yenile(b.davaDosyasiId);
}

// Yalnız bölümün sahibi "avukata özel" durumunu değiştirebilir.
export async function notBolumuOzelYap(bolumId: string, ozel: boolean) {
  const k = await yetki();
  const b = await bolumuBul(bolumId, k.kullaniciId);
  const sahip = b.ozelKullaniciId === k.kullaniciId || (b.ozelKullaniciId === null && b.olusturanId === k.kullaniciId);
  if (!sahip) throw new Error("Bölümün özel/ortak durumunu yalnız bölümü açan kişi değiştirebilir.");
  await prisma.dosyaNotBolumu.update({ where: { id: bolumId }, data: { ozelKullaniciId: ozel ? k.kullaniciId : null } });
  yenile(b.davaDosyasiId);
}

// Bölümü görünür sıradaki komşusuyla yer değiştirir.
export async function notBolumuTasi(bolumId: string, yon: -1 | 1) {
  const k = await yetki();
  const b = await bolumuBul(bolumId, k.kullaniciId);
  const liste = await prisma.dosyaNotBolumu.findMany({
    where: { davaDosyasiId: b.davaDosyasiId, arsivTarihi: null, ...bolumGorunur(k.kullaniciId) },
    orderBy: [{ sira: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = liste.findIndex((x) => x.id === bolumId);
  const j = i + yon;
  if (i < 0 || j < 0 || j >= liste.length) return;
  const yeniSira = liste.map((x) => x.id);
  [yeniSira[i], yeniSira[j]] = [yeniSira[j], yeniSira[i]];
  await prisma.$transaction(yeniSira.map((id, s) => prisma.dosyaNotBolumu.update({ where: { id }, data: { sira: s } })));
  yenile(b.davaDosyasiId);
}

export async function notEkle(bolumId: string, metin: string, ustNotId?: string | null): Promise<string> {
  const k = await yetki();
  const b = await bolumuBul(bolumId, k.kullaniciId);
  const m = metin.trim().slice(0, 20000);
  if (!m) throw new Error("Not metni boş olamaz.");
  if (ustNotId) {
    const ust = await prisma.dosyaNotKaydi.findFirst({ where: { id: ustNotId, bolumId } });
    if (!ust) throw new Error("Üst not bulunamadı.");
  }
  const son = await prisma.dosyaNotKaydi.findFirst({ where: { bolumId, ustNotId: ustNotId ?? null }, orderBy: { sira: "desc" }, select: { sira: true } });
  const n = await prisma.dosyaNotKaydi.create({
    data: { bolumId, ustNotId: ustNotId ?? null, metin: m, sira: (son?.sira ?? -1) + 1, olusturanId: k.kullaniciId, guncelleyenId: k.kullaniciId },
  });
  yenile(b.davaDosyasiId);
  return n.id;
}

// Düzeltme: önceki metin, düzelten kişi ve zamanla birlikte sürüm olarak saklanır, sonra yeni metin yazılır.
export async function notDuzelt(notId: string, metin: string) {
  const k = await yetki();
  const n = await notuBul(notId, k.kullaniciId);
  const m = metin.trim().slice(0, 20000);
  if (!m) throw new Error("Not metni boş olamaz; notu kaldırmak için arşivleyin.");
  if (m === n.metin) return;
  await prisma.$transaction([
    prisma.dosyaNotSurumu.create({ data: { notId, metin: n.metin, kimId: k.kullaniciId } }),
    prisma.dosyaNotKaydi.update({ where: { id: notId }, data: { metin: m, guncelleyenId: k.kullaniciId } }),
  ]);
  yenile(n.bolum.davaDosyasiId);
}

export async function notArsivle(notId: string, arsiv: boolean) {
  const k = await yetki();
  const n = await notuBul(notId, k.kullaniciId);
  await prisma.dosyaNotKaydi.update({ where: { id: notId }, data: { arsivTarihi: arsiv ? new Date() : null, arsivleyenId: arsiv ? k.kullaniciId : null } });
  yenile(n.bolum.davaDosyasiId);
}

export async function notSurumleriniGetir(notId: string): Promise<NotSurumu[]> {
  const k = await yetki();
  await notuBul(notId, k.kullaniciId);
  const l = await prisma.dosyaNotSurumu.findMany({ where: { notId }, orderBy: { createdAt: "desc" } });
  const adlar = new Map(
    (await prisma.kullanici.findMany({ where: { id: { in: l.map((s) => s.kimId).filter((x): x is string => !!x) } }, select: { id: true, adSoyad: true } })).map((x) => [x.id, x.adSoyad]),
  );
  return l.map((s) => ({ id: s.id, metin: s.metin, kim: (s.kimId && adlar.get(s.kimId)) || "—", tarih: s.createdAt.toISOString() }));
}

// Notu aynı düzeydeki (aynı üst not altındaki) görünür komşusuyla yer değiştirir; numaralar sıradan yeniden hesaplanır.
export async function notTasi(notId: string, yon: -1 | 1) {
  const k = await yetki();
  const n = await notuBul(notId, k.kullaniciId);
  const kardesler = await prisma.dosyaNotKaydi.findMany({
    where: { bolumId: n.bolumId, ustNotId: n.ustNotId, arsivTarihi: null },
    orderBy: [{ sira: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = kardesler.findIndex((x) => x.id === notId);
  const j = i + yon;
  if (i < 0 || j < 0 || j >= kardesler.length) return;
  const idler = kardesler.map((x) => x.id);
  [idler[i], idler[j]] = [idler[j], idler[i]];
  await prisma.$transaction(idler.map((id, s) => prisma.dosyaNotKaydi.update({ where: { id }, data: { sira: s } })));
  yenile(n.bolum.davaDosyasiId);
}
