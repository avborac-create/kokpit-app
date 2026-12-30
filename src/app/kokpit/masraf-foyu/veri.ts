import { prisma } from "@/core/db/prisma";
import { sayi, toplam, type FoyDurumu } from "./hesap";

type FoyKimligi = { id: string; kisiId: string | null; donem: string; olusturmaTarihi: Date; durum: string; teslimBakiye: unknown };

const ayBasi = (donem: string) => new Date(`${donem}-01T00:00:00Z`);

// Verilen doneme kadarki en son devir kaydi (yoksa null: butun gecmis hesaba girer).
export async function devirBul(kisiId: string | null, donem = "9999-12") {
  if (!kisiId) return null;
  return prisma.masrafDevri.findFirst({ where: { kisiId, donem: { lte: donem } }, orderBy: { donem: "desc" } });
}

// Excel foyundeki sira: devreden + alinan = mevcut; mevcut - harcama = bakiye. Teslim edilen foyde bakiye donmustur.
export async function foyDurumu(foy: FoyKimligi, buFoyHarcama: number): Promise<FoyDurumu> {
  const k = foy.kisiId;
  const devir = await devirBul(k, foy.donem);
  const [avanslar, foyler] = await Promise.all([
    prisma.masrafAvansi.findMany({
      where: { kisiId: k, tarih: { lte: new Date(), ...(devir ? { gte: ayBasi(devir.donem) } : {}) } },
      select: { tarih: true, tutar: true, iptalZamani: true },
    }),
    prisma.masrafFoyu.findMany({
      where: { kisiId: k, id: { not: foy.id }, ...(devir ? { donem: { gte: devir.donem } } : {}) },
      select: { donem: true, olusturmaTarihi: true, satirlar: { select: { tutar: true, iptalZamani: true } } },
    }),
  ]);
  const onceki = foyler.filter((f) => f.donem < foy.donem || (f.donem === foy.donem && f.olusturmaTarihi < foy.olusturmaTarihi));
  const sonrakiDonem = foyler.map((f) => f.donem).filter((d) => d > foy.donem).sort()[0];
  const alinan = toplam(avanslar.filter((a) => a.tarih >= ayBasi(foy.donem) && (!sonrakiDonem || a.tarih < ayBasi(sonrakiDonem))));
  const devreden = (devir ? sayi(devir.tutar) : 0) + toplam(avanslar.filter((a) => a.tarih < ayBasi(foy.donem))) - onceki.reduce((a, f) => a + toplam(f.satirlar), 0);
  if (foy.durum === "TESLIM" && foy.teslimBakiye != null) {
    const bakiye = sayi(foy.teslimBakiye as number);
    return { devreden: bakiye + buFoyHarcama - alinan, alinan, mevcut: bakiye + buFoyHarcama, buFoy: buFoyHarcama, bakiye, donduruldu: true };
  }
  return { devreden, alinan, mevcut: devreden + alinan, buFoy: buFoyHarcama, bakiye: devreden + alinan - buFoyHarcama, donduruldu: false };
}

// Kisinin guncel durumu: devir (varsa) + sonrasinda alinan avans - sonraki foylerin harcamasi.
export async function kisiAvansDurumu(kisiId: string | null) {
  const devir = await devirBul(kisiId);
  const [avanslar, foyler] = await Promise.all([
    prisma.masrafAvansi.findMany({ where: { kisiId, tarih: { lte: new Date(), ...(devir ? { gte: ayBasi(devir.donem) } : {}) } }, select: { tutar: true, iptalZamani: true } }),
    prisma.masrafFoyu.findMany({ where: { kisiId, ...(devir ? { donem: { gte: devir.donem } } : {}) }, select: { satirlar: { select: { tutar: true, iptalZamani: true } } } }),
  ]);
  const devreden = devir ? sayi(devir.tutar) : 0;
  const avans = toplam(avanslar);
  const harcama = foyler.reduce((a, f) => a + toplam(f.satirlar), 0);
  return { devreden, avans, harcama, bakiye: devreden + avans - harcama };
}
