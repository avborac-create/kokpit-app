import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { donemAdi, sayi, toplam } from "../hesap";
import { avansDokumu, foyDurumu } from "../veri";
import { FoyKartiEkrani, type SatirKarti } from "../foy-karti";

type Iz = { t: string; kim: string; ozet: string }[];

export default async function FoyKartiSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = await mevcutKullanici();
  if (!k) redirect("/kokpit");
  const foy = await prisma.masrafFoyu.findUnique({ where: { id }, include: { satirlar: { orderBy: [{ tarih: "asc" }, { sira: "asc" }] } } });
  if (!foy || (!silebilirMi(k.rol) && foy.kisiId !== k.kullaniciId)) notFound();
  const [durum, avanslar] = await Promise.all([foyDurumu(foy, toplam(foy.satirlar)), avansDokumu(foy.kisiId)]);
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
  }));
  return (
    <div className="pt-3">
      <Link href="/kokpit/masraf-foyu" className="text-xs text-white/50 hover:text-white">← Masraf Föyü Teslimi</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">
        {donemAdi(foy.donem, foy.etiket)} föyü <span className="text-base font-normal text-white/50">· {foy.kisiAdi}</span>
      </h1>
      <p className="mb-4 text-sm text-white/50">Avanslar <Link href="/kokpit/masraf-foyu/avanslar" className="underline">Avans Defteri</Link>&apos;nden gelir; burada yalnız harcama girilir.</p>
      <FoyKartiEkrani
        foy={{ id: foy.id, durum: foy.durum, teslimAlan: foy.teslimAlan, teslimTarihi: foy.teslimTarihi?.toISOString() ?? null, teslimBaglanti: foy.teslimBaglanti, iz: (foy.iz as Iz) ?? [] }}
        satirlar={satirlar}
        durum={durum}
        avanslar={avanslar}
      />
    </div>
  );
}
