import { prisma } from "@/core/db/prisma";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";

export type HizliDosyaOgesi = { id: string; no: string; ad: string; liste: "HIZLI" | "SIK" };

// Canta yardimci bir ozelliktir: tablo/sorgu hatasi tum kabugu (menu, alt sekmeler, sayfalar) cokertmemeli.
// Hata olursa bos liste doner ve sunucu gunlugune yazilir.
export async function hizliDosyalariGetir(kullaniciId: string): Promise<HizliDosyaOgesi[]> {
  try {
    return await hizliDosyalariGetirAsil(kullaniciId);
  } catch (e) {
    console.error("[hizli-dosya] liste okunamadi:", e);
    return [];
  }
}

async function hizliDosyalariGetirAsil(kullaniciId: string): Promise<HizliDosyaOgesi[]> {
  const kayitlar = await prisma.hizliDosya.findMany({
    where: { kullaniciId },
    orderBy: { olusturmaTarihi: "asc" },
    select: {
      liste: true,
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
  return kayitlar.map(({ dosya: d, liste }) => ({
    id: d.id,
    liste,
    no: kokpitNoGoster(d),
    ad: d.muvekkiller[0]?.musteri.adSoyadUnvan || d.cmkEki?.muvekkilAdi || d.dosyaNo || d.birimAdi || d.konu,
  }));
}

export async function dosyaCantaListeleri(kullaniciId: string, dosyaId: string): Promise<("HIZLI" | "SIK")[]> {
  try {
    const kayitlar = await prisma.hizliDosya.findMany({ where: { kullaniciId, dosyaId }, select: { liste: true } });
    return kayitlar.map((k) => k.liste);
  } catch (e) {
    console.error("[hizli-dosya] dosya listeleri okunamadi:", e);
    return [];
  }
}
