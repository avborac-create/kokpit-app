import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { donemAdi, sayi, toplam } from "../hesap";
import { GORUNUM_ANAHTARI, ISLEMCI_ANAHTARI, type Gorunum } from "../sabitler";
import { foyDurumu } from "../veri";
import { FoyKartiEkrani, type SatirKarti } from "../foy-karti";

type Iz = { t: string; kim: string; ozet: string }[];

export default async function FoyKartiSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = await mevcutKullanici();
  if (!k) redirect("/kokpit");
  const foy = await prisma.masrafFoyu.findUnique({ where: { id }, include: { satirlar: { orderBy: [{ tarih: "asc" }, { sira: "asc" }] } } });
  if (!foy) notFound();
  const finans = await ekonomiDuzenleyebilirMi();
  const sahip = silebilirMi(k.rol) || foy.kisiId === k.kullaniciId;
  if (!sahip && !finans && foy.islemciId !== k.kullaniciId) notFound();
  const durum = await foyDurumu(foy, toplam(foy.satirlar));
  const satirlar: SatirKarti[] = foy.satirlar.map((s) => ({
    id: s.id,
    tarih: s.tarih ? s.tarih.toISOString().slice(0, 10) : null,
    aciklama: s.aciklama,
    tutar: sayi(s.tutar),
    siklik: s.siklik,
    isTuru: s.isTuru,
    dokum: Array.isArray(s.dokum) ? (s.dokum as { kalem: string; tutar: number; not: string | null }[]) : [],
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
      where: { kisiId: foy.kisiId, ...(sahip || finans ? {} : { islemciId: k.kullaniciId }) },
      select: { id: true, donem: true, etiket: true, durum: true },
      orderBy: [{ donem: "asc" }, { olusturmaTarihi: "asc" }],
    }),
  ]);
  const tercih = (a: string) => tercihler.find((t) => t.anahtar === a)?.deger ?? null;
  return (
    <div className="pt-3">
      <Link href="/kokpit/masraf-foyu" className="text-xs text-white/50 hover:text-white">← Masraf Föyü Teslimi</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">
        {donemAdi(foy.donem, foy.etiket)} föyü <span className="text-base font-normal text-white/50">· {foy.kisiAdi}</span>
      </h1>
      <FoyKartiEkrani
        foy={{ id: foy.id, durum: foy.durum, kisiAdi: foy.kisiAdi, teslimAlan: foy.teslimAlan, teslimTarihi: foy.teslimTarihi?.toISOString() ?? null, teslimBaglanti: foy.teslimBaglanti, finansOnaylayan: foy.finansOnayZamani ? foy.finansOnaylayan : null, iz: (foy.iz as Iz) ?? [] }}
        satirlar={satirlar}
        durum={durum}
        avanslar={avanslar.map((v) => ({ id: v.id, tur: v.tur, tarih: v.tarih.toISOString().slice(0, 10), tutar: sayi(v.tutar), mecra: v.mecra, aciklama: v.aciklama }))}
        yetki={{ sahip, finans, islemci: finans || foy.islemciId === k.kullaniciId }}
        gorunum={(tercih(GORUNUM_ANAHTARI) as Gorunum | null) ?? "TABLO"}
        kisiler={kisiler.map((x) => ({ id: x.id, ad: x.adSoyad }))}
        varsayilanIslemci={foy.islemciId ?? tercih(ISLEMCI_ANAHTARI) ?? ""}
        donemler={kardesler.map((x) => ({ id: x.id, ad: donemAdi(x.donem, x.etiket), teslim: x.durum === "TESLIM" }))}
      />
    </div>
  );
}
