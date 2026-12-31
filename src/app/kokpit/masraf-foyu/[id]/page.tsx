import { notFound, redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { masrafTuruDuzenleyici } from "@/modules/dava-dosyasi/components/masraf-turu-duzenleyici";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { prisma } from "@/core/db/prisma";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { sayi, toplam } from "../hesap";
import { GORUNUM_ANAHTARI, ISLEMCI_ANAHTARI, type Gorunum } from "../sabitler";
import { devirBul, foyDurumu } from "../veri";
import { FoyKartiEkrani, type SatirKarti } from "../foy-karti";
import { DonemSecici } from "../donem-secici";
import { Kabuk } from "../kabuk";

type Iz = { t: string; kim: string; ozet: string }[];

export default async function FoyKartiSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = await mevcutKullanici();
  if (!k) redirect("/kokpit");
  const foy = await prisma.masrafFoyu.findUnique({ where: { id }, include: { satirlar: { orderBy: [{ tarih: "asc" }, { sira: "asc" }] } } });
  if (!foy) notFound();
  const finans = await ekonomiDuzenleyebilirMi();
  const sahip = finans || foy.kisiId === k.kullaniciId;
  if (!sahip && foy.islemciId !== k.kullaniciId) notFound();
  const durum = await foyDurumu(foy, toplam(foy.satirlar));
  const satirlar: SatirKarti[] = foy.satirlar.map((s) => ({
    id: s.id,
    tarih: s.tarih ? s.tarih.toISOString().slice(0, 10) : null,
    aciklama: s.aciklama,
    tutar: sayi(s.tutar),
    siklik: s.siklik,
    isTuru: s.isTuru,
    dokum: Array.isArray(s.dokum) ? (s.dokum as { kalem: string; tutar: number; not: string | null }[]) : [],
    anaTur: s.anaTur,
    altTur: s.altTur,
    isKonusu: s.isKonusu,
    muvekkil: s.muvekkil,
    karsiTaraf: s.karsiTaraf,
    dosyaBilgisi: s.dosyaBilgisi,
    teyitGerekli: s.teyitGerekli,
    iptal: !!s.iptalZamani,
    iptalEden: s.iptalEden,
    iz: (s.iz as Iz) ?? [],
    finansSorunu: s.finansSorunu,
    finansSorunEden: s.finansSorunEden,
    islendiEden: s.islendiZamani ? s.islendiEden : null,
  }));
  const [avanslar, tercihler, kisiler, kardesler] = await Promise.all([
    // Teslim edilmis foyde dondurulan toplamin dokumu: teslimden sonra girilen kayitlar listeye girmez.
    prisma.masrafAvansi.findMany({
      where: { kisiId: foy.kisiId, iptalZamani: null, tarih: { lte: foy.teslimTarihi ?? new Date() }, ...(foy.durum === "TESLIM" && foy.teslimTarihi ? { olusturmaTarihi: { lte: foy.teslimTarihi } } : {}) },
      orderBy: [{ tarih: "desc" }, { olusturmaTarihi: "desc" }],
    }),
    prisma.ekranTercihi.findMany({ where: { sahip: k.kullaniciId, anahtar: { in: [GORUNUM_ANAHTARI, ISLEMCI_ANAHTARI] } } }),
    prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } }),
    prisma.masrafFoyu.findMany({
      where: { kisiId: foy.kisiId, ...(sahip ? {} : { islemciId: k.kullaniciId }) },
      select: { id: true, donem: true, etiket: true, durum: true },
      orderBy: [{ donem: "asc" }, { olusturmaTarihi: "asc" }],
    }),
  ]);
  const turler = (await secenekleriGetir("masraf_turu")).map((t) => ({ id: t.id, ad: t.etiket, ustId: t.ustId ?? null }));
  const turDuzenleyici = await masrafTuruDuzenleyici();
  const tercih = (a: string) => tercihler.find((t) => t.anahtar === a)?.deger ?? null;
  const simdi = new Date();
  const bugunDonem = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}`;
  const devir = await devirBul(foy.kisiId);
  const donemler = kardesler.filter((x) => !devir || x.donem >= devir.donem || x.id === foy.id);
  return (
    <Kabuk k={k} kisiId={foy.kisiId ?? ""} sekme="harcama" harcamaYolu={`/kokpit/masraf-foyu/${foy.id}`} avansGorur={sahip}>
      <DonemSecici
        donemler={donemler.map((x) => ({ id: x.id, donem: x.donem, etiket: x.etiket, verildi: x.durum === "TESLIM" }))}
        acikId={foy.id}
        kisiId={foy.kisiId ?? ""}
        bugunDonem={bugunDonem}
        acabilir={sahip}
      />
      <FoyKartiEkrani
        donem={foy.donem}
        turler={turler}
        turDuzenleyici={turDuzenleyici}
        foy={{ id: foy.id, durum: foy.durum, kisiAdi: foy.kisiAdi, teslimAlan: foy.teslimAlan, teslimTarihi: foy.teslimTarihi?.toISOString() ?? null, teslimBaglanti: foy.teslimBaglanti, finansOnaylayan: foy.finansOnayZamani ? foy.finansOnaylayan : null, iz: (foy.iz as Iz) ?? [] }}
        satirlar={satirlar}
        durum={durum}
        avanslar={avanslar.map((v) => ({ id: v.id, tur: v.tur, tarih: v.tarih.toISOString().slice(0, 10), tutar: sayi(v.tutar), mecra: v.mecra, aciklama: v.aciklama }))}
        yetki={{ sahip, finans, islemci: finans || foy.islemciId === k.kullaniciId }}
        gorunum={(tercih(GORUNUM_ANAHTARI) as Gorunum | null) ?? "TABLO"}
        kisiler={kisiler.map((x) => ({ id: x.id, ad: x.adSoyad }))}
        varsayilanIslemci={foy.islemciId ?? tercih(ISLEMCI_ANAHTARI) ?? ""}
      />
    </Kabuk>
  );
}
