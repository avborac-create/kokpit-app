import Link from "next/link";
import { redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { sayi } from "../hesap";
import { kisiAvansDurumu } from "../veri";
import { AvansDefteri, type AvansKarti } from "./avans-defteri";

type Iz = { t: string; kim: string; ozet: string }[];

// Avans Defteri: alinan avanslar tarihleriyle ayri tutulur; foylerdeki harcamalarla otomatik hesaplasir.
export default async function AvansDefteriSayfasi({ searchParams }: { searchParams: Promise<{ kisi?: string }> }) {
  const { kisi } = await searchParams;
  const k = await mevcutKullanici();
  if (!k) redirect("/kokpit");
  const yonetici = silebilirMi(k.rol);
  const hedef = yonetici && kisi ? kisi : k.kullaniciId;
  const kisiler = yonetici
    ? (await prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } })).map((x) => ({ id: x.id, ad: x.adSoyad }))
    : [{ id: k.kullaniciId, ad: k.adSoyad }];
  const kayitlar = await prisma.masrafAvansi.findMany({ where: { kisiId: hedef }, orderBy: [{ tarih: "desc" }, { olusturmaTarihi: "desc" }] });
  const durum = await kisiAvansDurumu(hedef);
  const kartlar: AvansKarti[] = kayitlar.map((a) => ({
    id: a.id, tur: a.tur, tarih: a.tarih.toISOString().slice(0, 10), tutar: sayi(a.tutar), aciklama: a.aciklama, mecra: a.mecra, iptal: !!a.iptalZamani, iptalEden: a.iptalEden, iz: (a.iz as Iz) ?? [],
  }));
  return (
    <div className="pt-3">
      <Link href="/kokpit/masraf-foyu" className="text-xs text-white/50 hover:text-white">← Masraf Föyü Teslimi</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">Avans Defteri</h1>
      <p className="mb-4 text-sm text-white/55">Alınan masraf avansları tarihleriyle burada tutulur. Güncel avans = toplam avans − föylerdeki harcamalar; föy tesliminde otomatik hesaplanır.</p>
      <AvansDefteri kayitlar={kartlar} durum={durum} kisiler={kisiler} hedef={hedef} yonetici={yonetici} />
    </div>
  );
}
