import { prisma } from "@/core/db/prisma";
import { dosyaEtiketiYaz } from "@/modules/dava-dosyasi/lib/cari-sistem";

// Muvekkil ile buro arasindaki ucret anlasmalari. Bir kapsamda BIRDEN FAZLA olabilir.
//  - dosyaId BOS: muvekkil GENELI (o muvekkilin dosyalari icin)
//  - dosyaId DOLU: o dosyaya OZEL
// Iptal edilen anlasma silinmez (iptalTarihi), geri alinabilir.

export type AnlasmaVerisi = {
  id: string;
  dosyaId: string | null;
  konu: string | null;
  hizmetBedeli: number | null;
  yuzde: number | null;
  matrah: number | null;
  kdvDahilMi: boolean | null;
  kdvOrani: number;
  odemeSekliId: string | null;
  odemeSekli: string | null;
  odemeKanaliId: string | null;
  odemeKanali: string | null;
  odemePlani: string | null;
  basariPrimi: string | null;
  masrafSorumlusuId: string | null;
  masrafSorumlusu: string | null;
  anlasmaTarihi: Date | null;
  belgeReferansi: string | null;
  notlar: string | null;
  borcHareketiId: string | null;
  iptalTarihi: Date | null;
  kaydedenAdi: string | null;
  guncellemeTarihi: Date;
};

const sayi = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const yuvarla = (n: number) => Math.round(n * 100) / 100;

function veriyeCevir(
  a: NonNullable<Awaited<ReturnType<typeof prisma.muvekkilAnlasma.findFirst>>> & {
    odemeSekli: { etiket: string } | null;
    odemeKanali: { etiket: string } | null;
    masrafSorumlusu: { etiket: string } | null;
  },
): AnlasmaVerisi {
  return {
    id: a.id,
    dosyaId: a.dosyaId,
    konu: a.konu,
    hizmetBedeli: sayi(a.hizmetBedeli),
    yuzde: sayi(a.yuzde),
    matrah: sayi(a.matrah),
    kdvDahilMi: a.kdvDahilMi,
    kdvOrani: Number(a.kdvOrani),
    odemeSekliId: a.odemeSekliId,
    odemeSekli: a.odemeSekli?.etiket ?? null,
    odemeKanaliId: a.odemeKanaliId,
    odemeKanali: a.odemeKanali?.etiket ?? null,
    odemePlani: a.odemePlani,
    basariPrimi: a.basariPrimi,
    masrafSorumlusuId: a.masrafSorumlusuId,
    masrafSorumlusu: a.masrafSorumlusu?.etiket ?? null,
    anlasmaTarihi: a.anlasmaTarihi,
    belgeReferansi: a.belgeReferansi,
    notlar: a.notlar,
    borcHareketiId: a.borcHareketiId,
    iptalTarihi: a.iptalTarihi,
    kaydedenAdi: a.kaydedenAdi,
    guncellemeTarihi: a.guncellemeTarihi,
  };
}

const iliski = { odemeKanali: { select: { etiket: true } }, odemeSekli: { select: { etiket: true } }, masrafSorumlusu: { select: { etiket: true } } } as const;

// Tam olarak bu kapsamin (muvekkil geneli ya da dosya) kendi anlasmalari, iptaller dahil, eskiden yeniye.
export async function anlasmaListesi(musteriId: string, dosyaId: string | null): Promise<AnlasmaVerisi[]> {
  const liste = await prisma.muvekkilAnlasma.findMany({ where: { musteriId, dosyaId }, include: iliski, orderBy: { olusturmaTarihi: "asc" } });
  return liste.map(veriyeCevir);
}

// Muvekkil ekraninda: dosyalara ozel (iptal edilmemis) anlasmalarin listesi.
export async function dosyaAnlasmalari(musteriId: string) {
  const liste = await prisma.muvekkilAnlasma.findMany({
    where: { musteriId, dosyaId: { not: null }, iptalTarihi: null },
    include: {
      ...iliski,
      dosya: { select: { id: true, kayitNo: true, altSiraNo: true, buroNo: true, dosyaNo: true, anaDosya: { select: { kayitNo: true } } } },
    },
    orderBy: { olusturmaTarihi: "asc" },
  });
  return liste.map((a) => ({
    ...veriyeCevir(a),
    dosyaEtiketi: a.dosya ? dosyaEtiketiYaz(a.dosya) : "—",
  }));
}

// KDV haric/dahil ayrimindan onceki bedel: yuzde girilmisse matrah x yuzde (matrah yoksa henuz belli degil).
export function anlasmaBedeli(a: Pick<AnlasmaVerisi, "hizmetBedeli" | "yuzde" | "matrah">): number | null {
  if (a.yuzde !== null) return a.matrah === null ? null : yuvarla((a.matrah * a.yuzde) / 100);
  return a.hizmetBedeli;
}

// KDV'li (toplam) tutar: bedel KDV dahilse kendisi, haricse bedel + KDV.
export function kdvliTutar(a: Pick<AnlasmaVerisi, "hizmetBedeli" | "yuzde" | "matrah" | "kdvDahilMi" | "kdvOrani">): number | null {
  const bedel = anlasmaBedeli(a);
  if (bedel === null) return null;
  return yuvarla(a.kdvDahilMi === false ? bedel * (1 + a.kdvOrani / 100) : bedel);
}

export type BorcDurumu = {
  borcTarihi: Date;
  tutar: number;
  tahsil: number;
  tahsilTarihi: Date | null; // tamamı tahsil edildiyse son tahsilatın tarihi
};

// Hesaba gelen tahsilatlari (ALACAK) borclara eskiden yeniye dagitir; hareketler tarih sirasinda verilir.
export function tahsilatDagit(hareketler: { id: string; yon: string; tarih: Date; tutar: unknown }[]) {
  const tahsilatlar = hareketler.filter((h) => h.yon === "ALACAK").map((h) => ({ tarih: h.tarih, kalan: Number(h.tutar) }));
  const odeme = new Map<string, { tahsil: number; tahsilTarihi: Date | null }>();
  let sira = 0;
  for (const b of hareketler.filter((h) => h.yon === "BORC")) {
    let acik = Number(b.tutar);
    let son: Date | null = null;
    while (acik > 0.005 && sira < tahsilatlar.length) {
      const t = tahsilatlar[sira];
      const pay = Math.min(acik, t.kalan);
      acik = yuvarla(acik - pay);
      t.kalan = yuvarla(t.kalan - pay);
      son = t.tarih;
      if (t.kalan <= 0.005) sira++;
    }
    odeme.set(b.id, { tahsil: yuvarla(Number(b.tutar) - acik), tahsilTarihi: acik <= 0.005 ? son : null });
  }
  return odeme;
}

// Dosyanin Akdi Vekalet hesabindan her anlasmanin "borclandirildi mi, tahsil edildi mi" cevabi.
// Borc: anlasmaya bagli kayit; yoksa ayni tutarda, elle yazilmis ve baska anlasmaya sayilmamis kayit.
export async function akdiVekaletDurumu(musteriId: string, dosyaId: string, anlasmalar: AnlasmaVerisi[]) {
  const hareketler = await prisma.cariHareketi.findMany({
    where: { musteriId, dosyaId, hesap: { eskiKod: "akdi_vekalet_hesabi" } },
    select: { id: true, yon: true, tarih: true, tutar: true, hesap: { select: { no: true } } },
    orderBy: [{ tarih: "asc" }, { olusturmaTarihi: "asc" }],
  });
  const borclar = hareketler.filter((h) => h.yon === "BORC");
  const odeme = tahsilatDagit(hareketler);

  const gecerli = anlasmalar.filter((a) => !a.iptalTarihi);
  const eslesen = new Map<string, (typeof borclar)[number]>();
  const sayilan = new Set<string>();
  const esle = (anlasmaId: string, b: (typeof borclar)[number] | undefined) => {
    if (!b) return;
    eslesen.set(anlasmaId, b);
    sayilan.add(b.id);
  };
  for (const a of gecerli) esle(a.id, borclar.find((b) => b.id === a.borcHareketiId));
  for (const a of gecerli) {
    if (!eslesen.has(a.id)) esle(a.id, borclar.find((b) => !sayilan.has(b.id) && Number(b.tutar) === kdvliTutar(a)));
  }

  const durumlar = new Map<string, BorcDurumu>();
  for (const [id, b] of eslesen) durumlar.set(id, { borcTarihi: b.tarih, tutar: Number(b.tutar), ...odeme.get(b.id)! });
  const sahipsizBorc = yuvarla(borclar.filter((b) => !sayilan.has(b.id)).reduce((t, b) => t + Number(b.tutar), 0));
  return { durumlar, sahipsizBorc };
}
