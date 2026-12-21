import Link from "next/link";
import { notFound } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { talepGetir } from "@/modules/odeme-talebi/lib/queries";
import { talepNo } from "@/modules/odeme-talebi/lib/ortak";
import { odemeHesapSecenekleri } from "@/modules/odeme-talebi/lib/hesaplar";
import { TalepFormu } from "@/modules/odeme-talebi/components/talep-formu";

export const dynamic = "force-dynamic";

export default async function OdemeTalebiDuzeltSayfasi({ params }: { params: Promise<{ id: string }> }) {
  if (!(await mevcutKullanici())) return null;
  const { id } = await params;
  const t = await talepGetir(id);
  if (!t || t.durum === "IPTAL") notFound();
  const hesaplar = await odemeHesapSecenekleri();
  return (
    <div className="max-w-4xl pt-3">
      <Link href={`/kokpit/odeme-talebi/${id}`} className="text-sm text-[#6db8ff] hover:underline">‹ {talepNo(t.no, t.talepTarihi)}</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">Talebi düzelt</h1>
      <p className="mb-4 text-sm text-white/50">Eski toplam işlem izinde saklanır; gönderilmiş talep düzeltilirse müvekkile yeni metni yeniden iletin.</p>
      <TalepFormu
        musteriId={t.musteriId}
        musteriAdi={t.musteriAdi}
        hesaplar={hesaplar}
        duzeltilecek={{ id, deger: { talepTarihi: t.talepTarihi, karsiTaraf: t.karsiTaraf, konu: t.konu, hesapMetni: t.hesapMetni, kalemler: t.kalemler } }}
      />
    </div>
  );
}
