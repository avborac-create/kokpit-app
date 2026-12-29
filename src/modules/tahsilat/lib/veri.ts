import type { BankaSatiri } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { adKelimeleri, oneriBul, type EslesmeVerisi } from "./eslestir";
import { sade } from "./oku";
import type { Oneri } from "./tipler";

const gun = (t: Date) => t.toISOString().slice(0, 10);
const GUN_MS = 86400000;

// Taslak satırların önerileri kaydedilmez, her seferinde güncel dosya ve hesap durumuna göre hesaplanır.
export async function onerileriHesapla(satirlar: BankaSatiri[]): Promise<Map<string, Oneri>> {
  if (satirlar.length === 0) return new Map();
  const zamanlar = satirlar.map((s) => s.tarih.getTime());
  const aralik = { gte: new Date(Math.min(...zamanlar) - 3 * GUN_MS), lt: new Date(Math.max(...zamanlar) + 4 * GUN_MS) };
  const tutarlar = [...new Set(satirlar.map((s) => s.tutar.toFixed(2)))];

  const [dosyalar, gecmis, bildirimler, hareketler, havuz, bagliSatirlar] = await Promise.all([
    prisma.davaDosyasi.findMany({
      select: { id: true, dosyaNo: true, birimAdi: true, muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } }, karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } } } },
    }),
    prisma.gelenOdemeKaydi.findMany({ where: { durum: "TEYIT_EDILDI", dosyaId: { not: null }, odeyenAdi: { not: null } }, select: { odeyenAdi: true, dosyaId: true } }),
    prisma.gelenOdemeKaydi.findMany({ where: { durum: "TEYIT_BEKLIYOR", tutar: { in: tutarlar } }, select: { id: true, tutar: true, tarih: true, odeyenAdi: true, dosyaId: true } }),
    prisma.cariHareketi.findMany({
      where: { yon: "ALACAK", tarih: aralik, tutar: { in: tutarlar }, hesap: { paraHesabiMi: true, grup: "MUVEKKIL" } },
      select: { id: true, tutar: true, tarih: true, aciklama: true, dosyaId: true, musteri: { select: { adSoyadUnvan: true } } },
    }),
    prisma.paraHavuzuGirisi.findMany({ where: { tarih: aralik, tutar: { in: tutarlar } }, select: { id: true, tutar: true, tarih: true, kaynak: true, aciklama: true } }),
    prisma.bankaSatiri.findMany({ where: { OR: [{ gelenOdemeId: { not: null } }, { mevcutKayit: { not: null } }] }, select: { gelenOdemeId: true, mevcutKayit: true } }),
  ]);

  // Başka bir banka satırına zaten bağlı kayıtlar ikinci kez "mevcut kayıt" sayılmaz.
  const bagliOdemeIdleri = new Set(bagliSatirlar.map((b) => b.gelenOdemeId).filter((x): x is string => !!x));
  const bagliOdemeler = await prisma.gelenOdemeKaydi.findMany({
    where: { id: { in: [...bagliOdemeIdleri] } },
    select: { cariHareketId: true, havuzGirisiId: true },
  });
  const bagli = new Set(bagliSatirlar.map((b) => b.mevcutKayit).filter((x): x is string => !!x));
  for (const b of bagliOdemeler) {
    if (b.cariHareketId) bagli.add(`cari:${b.cariHareketId}`);
    if (b.havuzGirisiId) bagli.add(`havuz:${b.havuzGirisiId}`);
  }
  const bagliHavuz = [...bagli].filter((x) => x.startsWith("havuz:")).map((x) => x.slice(6));
  // Havuzdan dağıtılan para havuz girişinin devamıdır; ayrıca sayılmaz.
  const dagitimlar = await prisma.paraHavuzuDagitimi.findMany({ where: { girisId: { in: [...bagliHavuz, ...havuz.map((h) => h.id)] } }, select: { cariHareketId: true } });
  for (const d of dagitimlar) if (d.cariHareketId) bagli.add(`cari:${d.cariHareketId}`);

  const gecmisHarita = new Map<string, string[]>();
  for (const g of gecmis) {
    const k = sade(g.odeyenAdi);
    if (k) gecmisHarita.set(k, [...(gecmisHarita.get(k) ?? []), g.dosyaId!]);
  }
  const veri: EslesmeVerisi = {
    dosyalar: dosyalar.map((d) => ({
      id: d.id,
      dosyaNo: d.dosyaNo,
      birimAdi: d.birimAdi,
      adlar: [...d.karsiTaraflar.map((x) => x.karsiTaraf.ad), ...d.muvekkiller.map((x) => x.musteri.adSoyadUnvan)].map((a) => adKelimeleri(a ?? "")),
    })),
    gecmis: gecmisHarita,
    bildirimler: bildirimler.filter((b) => !bagliOdemeIdleri.has(b.id)).map((b) => ({ ...b, tutar: Number(b.tutar), tarih: gun(b.tarih) })),
    mevcutlar: [
      ...hareketler.map((h) => ({ anahtar: `cari:${h.id}`, dosyaId: h.dosyaId, tutar: Number(h.tutar), tarih: gun(h.tarih), ozet: `${h.musteri.adSoyadUnvan} · ${h.aciklama ?? "açıklama yok"}` })),
      ...havuz.map((h) => ({ anahtar: `havuz:${h.id}`, dosyaId: null, tutar: Number(h.tutar), tarih: gun(h.tarih), ozet: `Para Havuzu · ${h.kaynak ?? "gönderen yok"}${h.aciklama ? ` · ${h.aciklama}` : ""}` })),
    ].filter((m) => !bagli.has(m.anahtar)),
  };

  const sonuc = new Map(
    satirlar.map((s) => [s.id, oneriBul({ tarih: gun(s.tarih), tutar: Number(s.tutar), gonderen: s.gonderen, aciklama: s.aciklama }, veri)] as const),
  );
  // Aynı bildirim ya da mevcut kayıt iki satıra uyuyorsa hangisi olduğuna kullanıcı karar verir.
  const say = new Map<string, number>();
  for (const o of sonuc.values()) if (o.bildirimId) say.set(o.bildirimId, (say.get(o.bildirimId) ?? 0) + 1);
  for (const [id, o] of sonuc) if (o.tur === "KESIN" && o.bildirimId && (say.get(o.bildirimId) ?? 0) > 1) sonuc.set(id, { ...o, tur: "ONERI" });
  return sonuc;
}
