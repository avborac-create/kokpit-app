import Link from "next/link";
import { cmkDosyasiOlustur } from "@/modules/cmk-dosyalari/lib/actions";
import { musterileriCMKIcinListele, cmkBirimleriListele } from "@/modules/cmk-dosyalari/lib/queries";
import { durumSecenekleri, durumListesiniDuzenlemeIcin } from "@/modules/cmk-dosyalari/lib/durumlar";
import { CMK_ASAMA_LISTESI, CMK_DURUM_KODU_LISTESI } from "@/modules/cmk-dosyalari/lib/sabitler";
import { CMKFormu } from "@/modules/cmk-dosyalari/components/cmk-formu";

export default async function YeniCMKDosyasiSayfasi() {
  const [musteriler, birimOnerileri, durumKodlari, asamalar, durumKoduListesi, asamaListesi] = await Promise.all([
    musterileriCMKIcinListele(),
    cmkBirimleriListele(),
    durumSecenekleri(CMK_DURUM_KODU_LISTESI),
    durumSecenekleri(CMK_ASAMA_LISTESI),
    durumListesiniDuzenlemeIcin(CMK_DURUM_KODU_LISTESI),
    durumListesiniDuzenlemeIcin(CMK_ASAMA_LISTESI),
  ]);

  return (
    <div className="pt-3">
      <Link href="/kokpit/cmk-dosyalari" className="text-sm text-[#6db8ff] hover:underline">
        ‹ CMK Dosyaları
      </Link>
      <h1 className="mb-6 mt-1 text-2xl font-semibold tracking-tight text-white">Yeni CMK Dosyası</h1>
      <CMKFormu
        action={cmkDosyasiOlustur}
        musteriler={musteriler}
        birimOnerileri={birimOnerileri}
        durumKodlari={durumKodlari}
        asamalar={asamalar}
        durumKoduListesi={durumKoduListesi}
        asamaListesi={asamaListesi}
        gonderButonuMetni="Oluştur"
      />
    </div>
  );
}
