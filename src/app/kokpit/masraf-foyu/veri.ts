import { prisma } from "@/core/db/prisma";
import { sayi, toplam, type FoyDurumu } from "./hesap";

type FoyKimligi = { id: string; kisiId: string | null; donem: string; olusturmaTarihi: Date; durum: string; teslimAvans: unknown; teslimOnceki: unknown; teslimBakiye: unknown };

// Teslim edilmis foyde dondurulmus hesap, taslakta canli hesap doner.
export async function foyDurumu(foy: FoyKimligi, buFoyHarcama: number): Promise<FoyDurumu> {
  if (foy.durum === "TESLIM" && foy.teslimBakiye != null) {
    return { avans: sayi(foy.teslimAvans as number), onceki: sayi(foy.teslimOnceki as number), buFoy: buFoyHarcama, bakiye: sayi(foy.teslimBakiye as number), donduruldu: true };
  }
  const k = foy.kisiId;
  const [avanslar, oncekiFoyler] = await Promise.all([
    prisma.masrafAvansi.findMany({ where: { kisiId: k, tarih: { lte: new Date() } }, select: { tutar: true, iptalZamani: true } }),
    prisma.masrafFoyu.findMany({
      where: { kisiId: k, id: { not: foy.id }, OR: [{ donem: { lt: foy.donem } }, { donem: foy.donem, olusturmaTarihi: { lt: foy.olusturmaTarihi } }] },
      select: { satirlar: { select: { tutar: true, iptalZamani: true } } },
    }),
  ]);
  const avans = toplam(avanslar);
  const onceki = oncekiFoyler.reduce((a, f) => a + toplam(f.satirlar), 0);
  return { avans, onceki, buFoy: buFoyHarcama, bakiye: avans - onceki - buFoyHarcama, donduruldu: false };
}

// Bir kisinin avans defteri durumu: toplam avans, tum foylerin harcamasi, guncel avans.
export async function kisiAvansDurumu(kisiId: string | null) {
  const [avanslar, foyler] = await Promise.all([
    prisma.masrafAvansi.findMany({ where: { kisiId, tarih: { lte: new Date() } }, select: { tutar: true, iptalZamani: true } }),
    prisma.masrafFoyu.findMany({ where: { kisiId }, select: { satirlar: { select: { tutar: true, iptalZamani: true } } } }),
  ]);
  const avans = toplam(avanslar);
  const harcama = foyler.reduce((a, f) => a + toplam(f.satirlar), 0);
  return { avans, harcama, bakiye: avans - harcama };
}

export type AvansSatiri = { id: string; tur: string; tarih: string; tutar: number; mecra: string | null; aciklama: string | null };

// Ozet kartinda acilan avans dokumu: sayilan (iptal edilmemis, tarihi gelmis) avans girisleri, yeniden eskiye.
export async function avansDokumu(kisiId: string | null): Promise<AvansSatiri[]> {
  const l = await prisma.masrafAvansi.findMany({ where: { kisiId, iptalZamani: null, tarih: { lte: new Date() } }, orderBy: [{ tarih: "desc" }, { olusturmaTarihi: "desc" }] });
  return l.map((a) => ({ id: a.id, tur: a.tur, tarih: a.tarih.toISOString().slice(0, 10), tutar: sayi(a.tutar), mecra: a.mecra, aciklama: a.aciklama }));
}
