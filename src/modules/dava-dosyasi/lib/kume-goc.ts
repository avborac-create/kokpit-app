import { prisma } from "@/core/db/prisma";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { torbaKumeMi } from "@/modules/dava-dosyasi/lib/kume-torba";

// Eski ana/alt dosya düzeninden Dosya Kümesi'ne geçiş PLANI. Yalnız hesaplar, hiçbir şey yazmaz.
// Kural: ana dosyanın kümesi korunur; alt dosyalar o kümeye üye olur; kümenin lideri boşsa ana dosya lider olur.
// Ana/alt bağı (anaDosyaId, KN-57A numaraları) DEĞİŞMEZ. Tek dosyalı kümelerde lider boşsa o dosya lider olur.
export type GocAgaci = {
  yeniKume: boolean; // ana dosya müvekkil torbasındaysa: yeni olay kümesi kurulur
  musteriId: string;
  anaId: string;
  anaNo: string;
  anaKonu: string;
  kumeId: string;
  kumeAdi: string;
  liderAtanacak: boolean;
  liderMevcut: string | null;
  altlar: { id: string; no: string; konu: string; mevcutKume: string | null; tasinacak: boolean; atlanir: string | null }[];
};
export type GocTekliKume = { kumeId: string; kumeAdi: string; dosyaId: string; dosyaNo: string; konu: string };
export type GocPlani = { agaclar: GocAgaci[]; tekliKumeler: GocTekliKume[] };

export async function kumeGocPlani(): Promise<GocPlani> {
  const analar = await prisma.davaDosyasi.findMany({
    where: { anaDosyaId: null, altDosyalar: { some: {} } },
    select: {
      id: true, kayitNo: true, konu: true, uyusmazlikGrubuId: true,
      uyusmazlikGrubu: { select: { id: true, ad: true, liderDosyaId: true, musteriId: true, musteri: { select: { adSoyadUnvan: true } } } },
      karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } }, take: 1 },
      muvekkiller: { select: { musteriId: true } },
      altDosyalar: {
        orderBy: { altSiraNo: "asc" },
        select: {
          id: true, kayitNo: true, altSiraNo: true, konu: true, uyusmazlikGrubuId: true,
          uyusmazlikGrubu: { select: { ad: true } },
          muvekkiller: { select: { musteriId: true } },
        },
      },
    },
    orderBy: { kayitNo: "asc" },
  });

  const agaclar: GocAgaci[] = [];
  for (const a of analar) {
    if (!a.uyusmazlikGrubu) continue; // kümesiz ana dosya: bu geçişte atlanır (otomatik küme zaten atanır)
    const anaMusteriler = new Set(a.muvekkiller.map((m) => m.musteriId));
    const altlar = a.altDosyalar.map((x) => {
      const ortak = x.muvekkiller.some((m) => anaMusteriler.has(m.musteriId));
      const yeniKume = torbaKumeMi(a.uyusmazlikGrubu!.ad, a.uyusmazlikGrubu!.musteri.adSoyadUnvan);
      const zatenAyni = !yeniKume && x.uyusmazlikGrubuId === a.uyusmazlikGrubuId;
      return {
        id: x.id,
        no: kokpitNoGoster({ kayitNo: x.kayitNo, altSiraNo: x.altSiraNo, anaDosya: { kayitNo: a.kayitNo } }),
        konu: x.konu,
        mevcutKume: x.uyusmazlikGrubu?.ad ?? null,
        tasinacak: !zatenAyni && ortak,
        atlanir: !ortak ? "Müvekkil ana dosyayla uyuşmuyor" : null,
      };
    });
    const yeniKume = torbaKumeMi(a.uyusmazlikGrubu.ad, a.uyusmazlikGrubu.musteri.adSoyadUnvan);
    const liderAtanacak = yeniKume || !a.uyusmazlikGrubu.liderDosyaId;
    const isVar = liderAtanacak || altlar.some((x) => x.tasinacak);
    if (!isVar && altlar.every((x) => !x.atlanir)) continue; // zaten geçmiş
    const kumeAdi = yeniKume ? `${a.karsiTaraflar[0]?.karsiTaraf.ad ?? a.konu} olayı` : a.uyusmazlikGrubu.ad;
    agaclar.push({
      yeniKume,
      musteriId: a.uyusmazlikGrubu.musteriId,
      anaId: a.id,
      anaNo: kokpitNoGoster({ kayitNo: a.kayitNo }),
      anaKonu: a.konu,
      kumeId: a.uyusmazlikGrubu.id,
      kumeAdi,
      liderAtanacak,
      liderMevcut: a.uyusmazlikGrubu.liderDosyaId,
      altlar,
    });
  }

  const anaKumeler = new Set(agaclar.map((x) => x.kumeId));
  const adaylar = await prisma.uyusmazlikGrubu.findMany({
    where: { liderDosyaId: null, dosyalar: { some: {} } },
    select: { id: true, ad: true, musteri: { select: { adSoyadUnvan: true } }, dosyalar: { select: { id: true, kayitNo: true, altSiraNo: true, konu: true, anaDosya: { select: { kayitNo: true } } } } },
  });
  const tekliKumeler: GocTekliKume[] = adaylar
    .filter((k) => k.dosyalar.length === 1 && !anaKumeler.has(k.id) && !torbaKumeMi(k.ad, k.musteri.adSoyadUnvan))
    .map((k) => ({ kumeId: k.id, kumeAdi: k.ad, dosyaId: k.dosyalar[0].id, dosyaNo: kokpitNoGoster(k.dosyalar[0]), konu: k.dosyalar[0].konu }));

  return { agaclar, tekliKumeler };
}
