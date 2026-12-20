import { prisma } from "@/core/db/prisma";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";

export type HizliDosyaOgesi = { id: string; no: string; ad: string };

export async function hizliDosyalariGetir(kullaniciId: string): Promise<HizliDosyaOgesi[]> {
  const kayitlar = await prisma.hizliDosya.findMany({
    where: { kullaniciId },
    orderBy: { olusturmaTarihi: "asc" },
    select: {
      dosya: {
        select: {
          id: true,
          kayitNo: true,
          altSiraNo: true,
          dosyaNo: true,
          birimAdi: true,
          konu: true,
          anaDosya: { select: { kayitNo: true } },
          muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } }, take: 1 },
          cmkEki: { select: { muvekkilAdi: true } },
        },
      },
    },
  });
  return kayitlar.map(({ dosya: d }) => ({
    id: d.id,
    no: kokpitNoGoster(d),
    ad: d.muvekkiller[0]?.musteri.adSoyadUnvan || d.cmkEki?.muvekkilAdi || d.dosyaNo || d.birimAdi || d.konu,
  }));
}

export async function dosyaYildizliMi(kullaniciId: string, dosyaId: string): Promise<boolean> {
  return (await prisma.hizliDosya.count({ where: { kullaniciId, dosyaId } })) > 0;
}
