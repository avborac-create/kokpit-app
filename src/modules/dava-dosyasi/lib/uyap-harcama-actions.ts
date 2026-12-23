"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

export type UyapKayit = { tarih: string; turId: string; tutar: number; aciklama: string };

// Masraf türü listesinde yoksa ekler (Ayarlar > Seçenek Listeleri'nden değiştirilebilir).
async function turEkle(etiket: string): Promise<string> {
  const liste = await prisma.secenekListesi.findUniqueOrThrow({ where: { anahtar: "masraf_turu" }, select: { id: true } });
  const var_ = await prisma.secenekDegeri.findFirst({ where: { listeId: liste.id, etiket }, select: { id: true } });
  if (var_) return var_.id;
  const son = await prisma.secenekDegeri.aggregate({ where: { listeId: liste.id }, _max: { siraNo: true } });
  const kod = etiket.toLocaleLowerCase("tr-TR").replace(/[^a-z0-9çğıöşü]+/g, "_").slice(0, 50);
  const yeni = await prisma.secenekDegeri.create({ data: { listeId: liste.id, kod, etiket, siraNo: (son._max.siraNo ?? 0) + 1 }, select: { id: true } });
  return yeni.id;
}

// Onaylanan UYAP satırlarını harcama olarak yazar. Aynı tarih+tutar+açıklama zaten varsa atlanır.
export async function uyapHarcamalariKaydet(dosyaId: string, satirlar: UyapKayit[]): Promise<{ idler: string[]; atlanan: number } | { hata: string }> {
  const k = await mevcutKullanici();
  if (!k) return { hata: "Oturum bulunamadı." };
  const cariKodlar = await prisma.secenekDegeri.findMany({ where: { liste: { anahtar: "cari_kod" }, aktifMi: true }, orderBy: { siraNo: "asc" }, select: { id: true, kod: true } });
  const cariKodId = (cariKodlar.find((c) => c.kod === "masraf_hesabi") ?? cariKodlar[0])?.id;
  if (!cariKodId) return { hata: "Cari kod listesi boş." };
  const mevcut = await prisma.dosyaMasrafi.findMany({ where: { dosyaId }, select: { tarih: true, tutar: true, aciklama: true } });
  const anahtar = (t: string, tutar: number, a: string) => `${t}|${tutar.toFixed(2)}|${a}`;
  const var_ = new Set(mevcut.map((m) => anahtar(m.tarih.toISOString().slice(0, 10), Number(m.tutar), m.aciklama)));
  const idler: string[] = [];
  let atlanan = 0;
  for (const s of satirlar.slice(0, 100)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.tarih) || !s.turId || !(s.tutar > 0) || !s.aciklama) return { hata: "Satırlarda eksik tarih, tür ya da tutar var." };
    if (var_.has(anahtar(s.tarih, s.tutar, s.aciklama))) {
      atlanan++;
      continue;
    }
    const turId = s.turId.startsWith("yeni:") ? await turEkle(s.turId.slice(5).trim()) : s.turId;
    const m = await prisma.dosyaMasrafi.create({
      data: { dosyaId, cariKodId, turId, tarih: new Date(s.tarih), aciklama: s.aciklama, tutar: s.tutar, mecra: "UYAP", personel: k.adSoyad },
      select: { id: true },
    });
    idler.push(m.id);
  }
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  return { idler, atlanan };
}

// "Geri al": yalnız az önce (30 dk içinde) UYAP'tan okunarak yazılan satırlar silinir.
export async function uyapHarcamalariGeriAl(dosyaId: string, idler: string[]): Promise<void> {
  if (!(await mevcutKullanici())) throw new Error("Oturum bulunamadı.");
  await prisma.dosyaMasrafi.deleteMany({ where: { id: { in: idler }, dosyaId, mecra: "UYAP", olusturmaTarihi: { gte: new Date(Date.now() - 30 * 60 * 1000) } } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}
