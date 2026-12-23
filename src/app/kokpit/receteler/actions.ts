"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { TT_RECETESI } from "./sablon";

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function yenile(dosyaId?: string | null) {
  revalidatePath("/kokpit/receteler");
  if (dosyaId) revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Hic sablon yoksa buronun ilk sablonunu (TT Recetesi) kurar.
export async function sablonlariHazirla(): Promise<void> {
  const var_ = await prisma.recete.count({ where: { sablonMu: true } });
  if (var_ > 0) return;
  const r = await prisma.recete.create({ data: { ad: "TT Reçetesi", sablonMu: true } });
  await maddeleriYaz(r.id, TT_RECETESI.map(([kademe, metin]) => ({ kademe, metin })));
}

async function maddeleriYaz(receteId: string, liste: { kademe: number; metin: string; not?: string | null }[]) {
  let ust: string | null = null;
  let sira = 0;
  for (const m of liste) {
    const o: { id: string } = await prisma.receteMaddesi.create({ data: { receteId, ustId: m.kademe === 1 ? ust : null, metin: m.metin, sira: sira++, not: m.not ?? null } });
    if (m.kademe === 0) ust = o.id;
  }
}

// sablonId bos = bos recete; dosyaId bos = serbest recete.
export async function receteOlustur(ad: string, sablonId: string, dosyaId: string): Promise<{ hata?: string; id?: string }> {
  const k = await girisli();
  let kaynak: { ad: string; maddeler: { id: string; ustId: string | null; metin: string }[] } | null = null;
  if (sablonId) {
    kaynak = await prisma.recete.findFirst({ where: { id: sablonId, sablonMu: true }, select: { ad: true, maddeler: { orderBy: { sira: "asc" }, select: { id: true, ustId: true, metin: true } } } });
    if (!kaynak) return { hata: "Şablon bulunamadı." };
  }
  const baslik = ad.trim() || kaynak?.ad || "";
  if (!baslik) return { hata: "Reçete adı boş olamaz." };
  const r = await prisma.recete.create({ data: { ad: baslik, dosyaId: dosyaId || null, kaynakSablonId: sablonId || null, olusturanId: k.kullaniciId } });
  if (kaynak) await maddeleriYaz(r.id, kaynak.maddeler.map((m) => ({ kademe: m.ustId ? 1 : 0, metin: m.metin })));
  yenile(dosyaId);
  return { id: r.id };
}

async function maddeyiGetir(id: string) {
  return prisma.receteMaddesi.findUnique({ where: { id }, include: { recete: { select: { dosyaId: true, sablonMu: true } } } });
}

// Ust maddeyi, alt maddeler hep tamam/uygulanmaz ise tamam yapar; aksi halde acar.
async function ustuGuncelle(ustId: string | null, yapan: string) {
  if (!ustId) return;
  const altlar = await prisma.receteMaddesi.findMany({ where: { ustId }, select: { tamam: true, uygulanmaz: true } });
  const hepsi = altlar.length > 0 && altlar.every((a) => a.tamam || a.uygulanmaz);
  await prisma.receteMaddesi.update({ where: { id: ustId }, data: { tamam: hepsi, isaretleyenAd: yapan, isaretTarihi: new Date() } });
}

export async function maddeIsaretle(id: string, tamam: boolean): Promise<{ hata?: string }> {
  const k = await girisli();
  const m = await maddeyiGetir(id);
  if (!m || m.recete.sablonMu) return { hata: "Madde bulunamadı." };
  const iz = { isaretleyenAd: k.adSoyad, isaretTarihi: new Date() };
  await prisma.receteMaddesi.update({ where: { id }, data: { tamam, ...iz } });
  // Ana maddeyi isaretlemek alt maddeleri de isaretler (geri alinca hepsi acilir).
  await prisma.receteMaddesi.updateMany({ where: { ustId: id, uygulanmaz: false }, data: { tamam, ...iz } });
  await ustuGuncelle(m.ustId, k.adSoyad);
  await prisma.recete.update({ where: { id: m.receteId }, data: { guncellemeTarihi: new Date() } });
  yenile(m.recete.dosyaId);
  return {};
}

export async function maddeUygulanmaz(id: string, uygulanmaz: boolean): Promise<{ hata?: string }> {
  const k = await girisli();
  const m = await maddeyiGetir(id);
  if (!m || m.recete.sablonMu) return { hata: "Madde bulunamadı." };
  await prisma.receteMaddesi.update({ where: { id }, data: { uygulanmaz, isaretleyenAd: k.adSoyad, isaretTarihi: new Date() } });
  await ustuGuncelle(m.ustId, k.adSoyad);
  yenile(m.recete.dosyaId);
  return {};
}

export async function maddeNotu(id: string, not: string): Promise<{ hata?: string }> {
  await girisli();
  const m = await maddeyiGetir(id);
  if (!m) return { hata: "Madde bulunamadı." };
  await prisma.receteMaddesi.update({ where: { id }, data: { not: not.trim() || null } });
  yenile(m.recete.dosyaId);
  return {};
}

// Recete (sablon dahil) icine madde ekler; sablonu yalniz yonetici duzenler.
export async function maddeEkle(receteId: string, metin: string, ustId = ""): Promise<{ hata?: string }> {
  const k = await girisli();
  const r = await prisma.recete.findUnique({ where: { id: receteId }, select: { sablonMu: true, dosyaId: true } });
  if (!r) return { hata: "Reçete bulunamadı." };
  if (r.sablonMu && !silebilirMi(k.rol)) return { hata: "Şablonu yalnız yönetici düzenleyebilir." };
  const b = metin.trim();
  if (!b) return { hata: "Madde boş olamaz." };
  const son = await prisma.receteMaddesi.aggregate({ where: { receteId }, _max: { sira: true } });
  await prisma.receteMaddesi.create({ data: { receteId, ustId: ustId || null, metin: b, sira: (son._max.sira ?? -1) + 1 } });
  yenile(r.dosyaId);
  return {};
}

// Silmek yerine arsive alir; arsivden geri getirilebilir.
export async function receteArsivle(id: string, arsivde: boolean): Promise<{ hata?: string }> {
  const k = await girisli();
  const r = await prisma.recete.findUnique({ where: { id }, select: { sablonMu: true, dosyaId: true } });
  if (!r) return { hata: "Reçete bulunamadı." };
  if (r.sablonMu && !silebilirMi(k.rol)) return { hata: "Şablonu yalnız yönetici kaldırabilir." };
  await prisma.recete.update({ where: { id }, data: { arsivde, guncellemeTarihi: new Date() } });
  yenile(r.dosyaId);
  return {};
}

// Serbest receteyi dosyaya baglar ya da dosyadan ayirir (dosyaId bos).
export async function receteDosyaBagla(id: string, dosyaId: string): Promise<{ hata?: string }> {
  await girisli();
  const r = await prisma.recete.findUnique({ where: { id }, select: { sablonMu: true, dosyaId: true } });
  if (!r || r.sablonMu) return { hata: "Reçete bulunamadı." };
  await prisma.recete.update({ where: { id }, data: { dosyaId: dosyaId || null } });
  yenile(r.dosyaId);
  yenile(dosyaId);
  return {};
}
