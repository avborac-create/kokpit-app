import { prisma } from "@/core/db/prisma";

export async function musteriTalepleri(musteriId: string) {
  const l = await prisma.odemeTalebi.findMany({
    where: { musteriId },
    orderBy: { olusturmaTarihi: "desc" },
    include: { kalemler: { select: { tutar: true } } },
    take: 100,
  });
  return l.map((t) => ({
    id: t.id,
    no: t.no,
    tarih: t.talepTarihi.toISOString().slice(0, 10),
    konu: t.konu ?? "",
    durum: t.durum,
    toplam: Math.round(t.kalemler.reduce((s, k) => s + Number(k.tutar), 0) * 100) / 100,
  }));
}

export async function talepGetir(id: string) {
  const t = await prisma.odemeTalebi.findUnique({
    where: { id },
    include: { musteri: { select: { id: true, adSoyadUnvan: true } }, kalemler: { orderBy: { sira: "asc" } }, izler: { orderBy: { tarih: "asc" } } },
  });
  if (!t) return null;
  const isteyen = t.isteyenId ? await prisma.kullanici.findUnique({ where: { id: t.isteyenId }, select: { adSoyad: true } }) : null;
  return {
    id: t.id,
    no: t.no,
    musteriId: t.musteri.id,
    musteriAdi: t.musteri.adSoyadUnvan,
    talepTarihi: t.talepTarihi.toISOString().slice(0, 10),
    karsiTaraf: t.karsiTaraf ?? "",
    konu: t.konu ?? "",
    hesapMetni: t.hesapMetni ?? "",
    durum: t.durum,
    gonderimTarihi: t.gonderimTarihi?.toISOString().slice(0, 10) ?? null,
    gonderimYolu: t.gonderimYolu,
    istenenKisi: t.istenenKisi ?? "",
    isteyenId: t.isteyenId ?? "",
    isteyenAdi: isteyen?.adSoyad ?? "",
    hatirlatmaTarihi: t.hatirlatmaTarihi?.toISOString().slice(0, 10) ?? null,
    geldiTarihi: t.geldiTarihi?.toISOString().slice(0, 10) ?? null,
    geldiBanka: t.geldiBanka,
    iptalNedeni: t.iptalNedeni,
    kalemler: t.kalemler.map((k) => ({ dosyaTuru: k.dosyaTuru, masrafCesidi: k.masrafCesidi, dosyaNo: k.dosyaNo ?? "", iadeVar: k.iadeVar, tutar: Number(k.tutar) })),
    izler: t.izler.map((i) => ({ tarih: i.tarih.toISOString(), kim: i.kim, ozet: i.ozet })),
  };
}
