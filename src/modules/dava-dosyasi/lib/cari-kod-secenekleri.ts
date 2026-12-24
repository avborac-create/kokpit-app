import { prisma } from "@/core/db/prisma";
import { secenekleriGetir } from "@/core/secenek/secenek-service";

// "Cari kod" açılır listesi, Dosya Ekonomisi'ndeki cari hesapların AYNISIDIR: ad ve sıra hesaptan gelir.
// Kayıtta tutulan değer (cari_kod) değişmez; yalnız görünen ad. Pasif hesaba bağlı kod yeni girişte gizlenir.
export async function cariKodSecenekleri(korunacakId?: string | null) {
  const [kodlar, hesaplar] = await Promise.all([
    secenekleriGetir("cari_kod"),
    prisma.cariHesap.findMany({ where: { eskiKod: { not: null } }, orderBy: { no: "asc" }, select: { eskiKod: true, ad: true, aktifMi: true, no: true } }),
  ]);
  const hesapOf = new Map(hesaplar.map((h) => [h.eskiKod!, h]));
  return kodlar
    .filter((k) => k.id === korunacakId || hesapOf.get(k.kod)?.aktifMi !== false)
    .map((k) => ({ ...k, etiket: hesapOf.get(k.kod)?.ad ?? k.etiket }))
    .sort((a, b) => (hesapOf.get(a.kod)?.no ?? 999) - (hesapOf.get(b.kod)?.no ?? 999));
}
