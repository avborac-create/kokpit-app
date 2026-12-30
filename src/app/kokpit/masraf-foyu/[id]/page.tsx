import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { sayi, toplam } from "../hesap";
import { GORUNUM_ANAHTARI, ISLEMCI_ANAHTARI, type Gorunum } from "../sabitler";
import { foyDurumu } from "../veri";
import { FoyKartiEkrani, type SatirKarti } from "../foy-karti";
import { Sekmeler } from "../sekmeler";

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
  // Once "kimin foyu": yonetici herkesi, finans yetkilisi kendisine verilen foylerin sahiplerini secebilir.
  const kisiFoyleri = silebilirMi(k.rol) || finans
    ? await prisma.masrafFoyu.findMany({
        where: silebilirMi(k.rol) ? {} : { OR: [{ kisiId: k.kullaniciId }, { durum: "TESLIM" }] },
        distinct: ["kisiId"],
        select: { kisiId: true, kisiAdi: true },
        orderBy: { kisiAdi: "asc" },
      })
    : [];
  const kisiSecimi = kisiFoyleri.flatMap((x) => (x.kisiId ? [{ id: x.kisiId, ad: x.kisiAdi }] : []))
    .sort((a, b) => Number(b.id === k.kullaniciId) - Number(a.id === k.kullaniciId)); // once kendim
  const tercih = (a: string) => tercihler.find((t) => t.anahtar === a)?.deger ?? null;
  const simdi = new Date();
  const bugunDonem = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}`;
  return (
    <div className="pt-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight text-white">Masraf Föyü</h1>
        <Link href="/kokpit/masraf-foyu?tum=1" className="whitespace-nowrap text-xs text-white/50 underline hover:text-white">Tüm föyler</Link>
      </div>
      {/* 1. kimin, 2. hangi donem */}
      <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Kimin föyü">
        {(kisiSecimi.length > 1 ? kisiSecimi : [{ id: foy.kisiId ?? "", ad: foy.kisiAdi }]).map((x) => (
          <Link
            key={x.id}
            href={x.id === foy.kisiId ? `/kokpit/masraf-foyu/${foy.id}` : `/kokpit/masraf-foyu?kisi=${x.id}`}
            aria-current={x.id === foy.kisiId ? "true" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${x.id === foy.kisiId ? "border-white/50 bg-white/15 font-semibold text-white" : "border-white/15 text-white/55 hover:text-white"}`}
          >
            {x.ad}
          </Link>
        ))}
      </div>
      <Sekmeler
        sekmeler={kardesler.map((x) => ({ id: x.id, donem: x.donem, etiket: x.etiket, verildi: x.durum === "TESLIM" }))}
        acikId={foy.id}
        kisiId={foy.kisiId}
        bugunDonem={bugunDonem}
        acabilir={sahip}
      />
      <div className="rounded-xl bg-white/10 p-2 sm:p-3">
      <FoyKartiEkrani
        foy={{ id: foy.id, durum: foy.durum, kisiAdi: foy.kisiAdi, teslimAlan: foy.teslimAlan, teslimTarihi: foy.teslimTarihi?.toISOString() ?? null, teslimBaglanti: foy.teslimBaglanti, finansOnaylayan: foy.finansOnayZamani ? foy.finansOnaylayan : null, iz: (foy.iz as Iz) ?? [] }}
        satirlar={satirlar}
        durum={durum}
        avanslar={avanslar.map((v) => ({ id: v.id, tur: v.tur, tarih: v.tarih.toISOString().slice(0, 10), tutar: sayi(v.tutar), mecra: v.mecra, aciklama: v.aciklama }))}
        yetki={{ sahip, finans, islemci: finans || foy.islemciId === k.kullaniciId }}
        gorunum={(tercih(GORUNUM_ANAHTARI) as Gorunum | null) ?? "TABLO"}
        kisiler={kisiler.map((x) => ({ id: x.id, ad: x.adSoyad }))}
        varsayilanIslemci={foy.islemciId ?? tercih(ISLEMCI_ANAHTARI) ?? ""}
      />
      </div>
    </div>
  );
}
