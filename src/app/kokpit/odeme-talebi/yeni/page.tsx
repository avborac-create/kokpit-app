import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { Alan, Etiket, Secim } from "@/core/ui/form";
import { Dugme } from "@/core/ui/button";
import { TalepFormu } from "@/modules/odeme-talebi/components/talep-formu";
import { odemeHesapSecenekleri } from "@/modules/odeme-talebi/lib/hesaplar";
import { formSecenekleri } from "@/modules/odeme-talebi/lib/form-verisi";

export const dynamic = "force-dynamic";

// Dosya açılmadan önce, dosyadan bağımsız Müvekkil Ödeme Talebi oluşturma.
export default async function YeniOdemeTalebiSayfasi({ searchParams }: { searchParams: Promise<{ musteriId?: string }> }) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return null;
  const { musteriId } = await searchParams;
  const musteri = musteriId ? await prisma.musteri.findUnique({ where: { id: musteriId }, select: { id: true, adSoyadUnvan: true } }) : null;

  if (!musteri) {
    const musteriler = await prisma.musteri.findMany({ select: { id: true, adSoyadUnvan: true }, orderBy: { adSoyadUnvan: "asc" }, take: 3000 });
    return (
      <div className="max-w-xl pt-3">
        <Link href="/kokpit/finans/odeme-iste" className="text-sm text-[#6db8ff] hover:underline">‹ Müvekkilden Ödeme İste</Link>
        <h1 className="mb-4 mt-1 text-2xl font-semibold tracking-tight text-white">Ödeme Talebi Oluştur</h1>
        <form method="get" className="glass rounded-2xl p-5">
          <Alan>
            <Etiket htmlFor="musteriId">Müvekkil</Etiket>
            <Secim id="musteriId" name="musteriId" defaultValue="" required>
              <option value="">Seçiniz…</option>
              {musteriler.map((m) => <option key={m.id} value={m.id}>{m.adSoyadUnvan}</option>)}
            </Secim>
          </Alan>
          <Dugme type="submit">Devam</Dugme>
        </form>
      </div>
    );
  }

  const [hesaplar, secenekler] = await Promise.all([odemeHesapSecenekleri(), formSecenekleri(musteri.id)]);
  return (
    <div className="max-w-4xl pt-3">
      <Link href={`/kokpit/musteriler/${musteri.id}`} className="text-sm text-[#6db8ff] hover:underline">‹ {musteri.adSoyadUnvan}</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">Müvekkil Ödeme Talebi</h1>
      <p className="mb-4 text-sm text-white/50">Dosya açılmadan önce, dosyadan bağımsız olarak müvekkilden para istemek için. Cari kayıtlara yazılmaz; yalnız takip edilir.</p>
      <TalepFormu musteriId={musteri.id} musteriAdi={musteri.adSoyadUnvan} hesaplar={hesaplar} kullanicilar={secenekler.kullanicilar} irtibatlar={secenekler.irtibatlar} varsayilanIsteyenId={kullanici.kullaniciId} />
    </div>
  );
}
