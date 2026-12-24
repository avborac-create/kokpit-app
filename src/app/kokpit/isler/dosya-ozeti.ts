import { prisma } from "@/core/db/prisma";
import { dosyaEtiketiYaz } from "@/modules/dava-dosyasi/lib/cari-sistem";

// Gorev ekraninda dosyayi tanimak icin gereken kisa bilgiler.
export type DosyaOzeti = { id: string; etiket: string; muvekkil: string; karsi: string; birim: string; konu: string };

export async function dosyaOzetleri(idler: string[]): Promise<Map<string, DosyaOzeti>> {
  if (idler.length === 0) return new Map();
  const dosyalar = await prisma.davaDosyasi.findMany({
    where: { id: { in: [...new Set(idler)] } },
    select: {
      id: true, kayitNo: true, altSiraNo: true, buroNo: true, dosyaNo: true, birimAdi: true, davaKonusu: true, konu: true,
      anaDosya: { select: { kayitNo: true } },
      muvekkiller: { orderBy: { olusturmaTarihi: "asc" }, select: { musteri: { select: { adSoyadUnvan: true } } } },
      karsiTaraflar: { orderBy: { olusturmaTarihi: "asc" }, select: { karsiTaraf: { select: { ad: true } } } },
    },
  });
  const adlar = (l: string[]) => (l.length > 1 ? `${l[0]} +${l.length - 1}` : (l[0] ?? ""));
  return new Map(
    dosyalar.map((d) => [
      d.id,
      {
        id: d.id,
        etiket: dosyaEtiketiYaz(d),
        muvekkil: adlar(d.muvekkiller.map((m) => m.musteri.adSoyadUnvan)),
        karsi: adlar(d.karsiTaraflar.map((k) => k.karsiTaraf.ad)),
        birim: d.birimAdi ?? "",
        konu: d.davaKonusu || d.konu,
      },
    ]),
  );
}
