import Link from "next/link";
import { notFound } from "next/navigation";
import { cmkDosyasiGuncelle } from "@/modules/cmk-dosyalari/lib/actions";
import {
  cmkDosyasiGetir,
  musterileriCMKIcinListele,
  cmkBirimleriListele,
} from "@/modules/cmk-dosyalari/lib/queries";
import { durumSecenekleri, durumListesiniDuzenlemeIcin } from "@/modules/cmk-dosyalari/lib/durumlar";
import { CMK_ASAMA_LISTESI, CMK_DURUM_KODU_LISTESI } from "@/modules/cmk-dosyalari/lib/sabitler";
import { CMKFormu } from "@/modules/cmk-dosyalari/components/cmk-formu";

export default async function CMKDosyasiDuzenlemeSayfasi({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [dosya, musteriler, birimOnerileri, durumKoduListesi, asamaListesi] = await Promise.all([
    cmkDosyasiGetir(id),
    musterileriCMKIcinListele(),
    cmkBirimleriListele(),
    durumListesiniDuzenlemeIcin(CMK_DURUM_KODU_LISTESI),
    durumListesiniDuzenlemeIcin(CMK_ASAMA_LISTESI),
  ]);
  if (!dosya) notFound();
  const [durumKodlari, asamalar] = await Promise.all([
    durumSecenekleri(CMK_DURUM_KODU_LISTESI, [dosya.durumKoduId]),
    durumSecenekleri(CMK_ASAMA_LISTESI, [dosya.asamaId]),
  ]);

  return (
    <div className="pt-3">
      <Link href="/kokpit/cmk-dosyalari" className="text-sm text-[#6db8ff] hover:underline">
        ‹ CMK Dosyaları
      </Link>
      <h1 className="mb-6 mt-1 text-2xl font-semibold tracking-tight text-white">
        {dosya.adSoyad} — CMK Dosyasını Düzenle
      </h1>
      <CMKFormu
        action={cmkDosyasiGuncelle.bind(null, id)}
        dosya={dosya}
        musteriler={musteriler}
        birimOnerileri={birimOnerileri}
        durumKodlari={durumKodlari}
        asamalar={asamalar}
        durumKoduListesi={durumKoduListesi}
        asamaListesi={asamaListesi}
        gonderButonuMetni="Güncelle"
      />
    </div>
  );
}
