import Link from "next/link";
import {
  cmkDosyalariniListele,
  cmkBirimleriListele,
  cmkOzetSayilariniHesapla,
} from "@/modules/cmk-dosyalari/lib/queries";
import { durumSecenekleri, durumListesiniDuzenlemeIcin } from "@/modules/cmk-dosyalari/lib/durumlar";
import { CMK_ASAMA_LISTESI, CMK_DURUM_KODU_LISTESI } from "@/modules/cmk-dosyalari/lib/sabitler";
import { SecenekDuzenleyiciPenceresi } from "@/core/secenek/secenek-duzenleyici-penceresi";
import { CMKOzetSeridi } from "@/modules/cmk-dosyalari/components/cmk-ozet-seridi";
import { CMKDosyalarTablosu } from "./cmk-dosyalar-tablosu";
import { Dugme } from "@/core/ui/button";
import { CanliFiltreFormu } from "@/core/ui/canli-filtre-formu";
import { Girdi, Secim } from "@/core/ui/form";
import { muvekkilAdiniAyir } from "@/modules/cmk-dosyalari/lib/muvekkil-sifati";

const tarihFormatlayici = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" });
const tarihSaatFormatlayici = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

// Ana ekran: arama + filtreler + liste, bilerek tek sayfa (bkz.
// ARCHITECTURE.md "CMK Dosyalari" - sade, hizli, gunluk kullanim odakli).
export default async function CMKDosyalariSayfasi({
  searchParams,
}: {
  searchParams: Promise<{
    arama?: string;
    durumKodu?: string;
    asama?: string;
    birim?: string;
    durusmaTarihi?: string;
    sonrakiKontrolTarihi?: string;
    vurgu?: string;
  }>;
}) {
  const params = await searchParams;
  const [dosyalar, birimler, ozet, durumKoduListesi, asamaListesi, durumKodlari, asamalar] = await Promise.all([
    cmkDosyalariniListele({
      arama: params.arama,
      durumKoduId: params.durumKodu,
      asamaId: params.asama,
      birim: params.birim,
      durusmaTarihi: params.durusmaTarihi,
      sonrakiKontrolTarihiKadar: params.sonrakiKontrolTarihi,
    }),
    cmkBirimleriListele(),
    cmkOzetSayilariniHesapla(),
    durumListesiniDuzenlemeIcin(CMK_DURUM_KODU_LISTESI),
    durumListesiniDuzenlemeIcin(CMK_ASAMA_LISTESI),
    durumSecenekleri(CMK_DURUM_KODU_LISTESI),
    durumSecenekleri(CMK_ASAMA_LISTESI),
  ]);
  // Pasife alinmis ama dosyalarda hala kayitli degerler satir menusunde (pasif) olarak gorunur.
  const satirDurumKodlari = await durumSecenekleri(CMK_DURUM_KODU_LISTESI, dosyalar.map((d) => d.durumKoduId));
  const satirAsamalari = await durumSecenekleri(CMK_ASAMA_LISTESI, dosyalar.map((d) => d.asamaId));

  const simdi = new Date();
  const yediGunSonra = new Date(simdi);
  yediGunSonra.setDate(yediGunSonra.getDate() + 7);
  const bugunBaslangici = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());

  return (
    <div className="pt-3">
      <div className="mb-3 flex items-center justify-between gap-3 md:mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">CMK Dosyaları</h1>
        <Link href="/kokpit/cmk-dosyalari/yeni" className="shrink-0">
          <Dugme>
            + Yeni<span className="hidden md:inline">&nbsp;CMK Dosyası</span>
          </Dugme>
        </Link>
      </div>

      {(durumKoduListesi || asamaListesi) && (
        <div className="mb-2 flex justify-end gap-4">
          {durumKoduListesi && (
            <span className="flex items-center gap-1 text-xs text-white/50">
              Durum Kodu: <SecenekDuzenleyiciPenceresi listeId={durumKoduListesi.id} baslik="Durum Kodu" degerler={durumKoduListesi.degerler} />
            </span>
          )}
          {asamaListesi && (
            <span className="flex items-center gap-1 text-xs text-white/50">
              Aşama: <SecenekDuzenleyiciPenceresi listeId={asamaListesi.id} baslik="Aşama" degerler={asamaListesi.degerler} />
            </span>
          )}
        </div>
      )}

      <CMKOzetSeridi yaklasanDurusma={ozet.yaklasanDurusma} gecikmisKontrol={ozet.gecikmisKontrol} />

      {/* Telefonda iki sütunlu sıkı ızgara; tarih kutuları boşken ne oldukları anlaşılsın diye başlıklı. */}
      <CanliFiltreFormu className="max-md:!mb-3 max-md:!grid max-md:grid-cols-2 max-md:!gap-2 md:!items-end [&_.alan-bmw]:max-md:!min-h-10 [&_.alan-bmw]:max-md:!py-1.5">
        <Girdi
          type="search"
          name="arama"
          placeholder="Müvekkil, dosya no, birim, suç ara…"
          aria-label="Ara"
          defaultValue={params.arama}
          className="max-md:col-span-2 max-md:!h-12 max-md:max-w-none max-md:!rounded-full md:max-w-[15rem]"
        />
        <Secim name="durumKodu" aria-label="Durum kodu" defaultValue={params.durumKodu ?? ""} className="min-w-0 md:max-w-[11rem]">
          <option value="">Tüm durum kodları</option>
          {durumKodlari.map((s) => (
            <option key={s.deger} value={s.deger}>
              {s.etiket}
            </option>
          ))}
        </Secim>
        <Secim name="asama" aria-label="Aşama" defaultValue={params.asama ?? ""} className="min-w-0 md:max-w-[11rem]">
          <option value="">Tüm aşamalar</option>
          {asamalar.map((s) => (
            <option key={s.deger} value={s.deger}>
              {s.etiket}
            </option>
          ))}
        </Secim>
        <Secim name="birim" aria-label="Birim" defaultValue={params.birim ?? ""} className="min-w-0 md:max-w-[11rem]">
          <option value="">Tüm birimler</option>
          {birimler.map((birim) => (
            <option key={birim} value={birim}>
              {birim}
            </option>
          ))}
        </Secim>
        <label className="min-w-0 text-xs text-white/50 md:w-40">
          Duruşma günü
          <Girdi type="date" name="durusmaTarihi" defaultValue={params.durusmaTarihi} />
        </label>
        <label className="min-w-0 text-xs text-white/50 md:w-40">
          Kontrol (en geç)
          <Girdi type="date" name="sonrakiKontrolTarihi" defaultValue={params.sonrakiKontrolTarihi} />
        </label>
      </CanliFiltreFormu>

      <CMKDosyalarTablosu
        durumKodlari={satirDurumKodlari}
        asamalar={satirAsamalari}
        simdiMs={simdi.getTime()}
        satirlar={dosyalar.map((d) => ({
          id: d.id,
          adSoyad: muvekkilAdiniAyir(d.adSoyad).ad,
          sifat: muvekkilAdiniAyir(d.adSoyad).sifat,
          suc: d.suc,
          vekilAdlari: d.vekilAdlari,
          birim: d.birim,
          dosyaNo: d.dosyaNo,
          durusma: d.durusmaTarihi ? tarihSaatFormatlayici.format(d.durusmaTarihi) : null,
          atama: d.atamaTarihi ? tarihSaatFormatlayici.format(d.atamaTarihi) : null,
          atamaMs: d.atamaTarihi ? d.atamaTarihi.getTime() : null,
          durusmaMs: d.durusmaTarihi ? d.durusmaTarihi.getTime() : null,
          durusmaIsareti: !d.durusmaTarihi
            ? null
            : d.durusmaTarihi < simdi
              ? "gecmis"
              : d.durusmaTarihi <= yediGunSonra
                ? "yaklasiyor"
                : null,
          durumKoduId: d.durumKoduId,
          durumKoduEtiketi: d.durumKoduEtiketi,
          asamaId: d.asamaId ?? "",
          asamaEtiketi: d.asamaEtiketi,
          kapali: d.durumKodu === "kapali",
          hukum: d.hukum ?? null,
          cezaMiktari: d.cezaMiktari ?? null,
          sonrakiKontrol: d.sonrakiKontrolTarihi ? tarihFormatlayici.format(d.sonrakiKontrolTarihi) : null,
          kontrolGecikti: d.sonrakiKontrolTarihi ? d.sonrakiKontrolTarihi < bugunBaslangici : false,
          smsVar: d.smsGonderilebilirMi,
          cmkVar: d.cmkGorevlendirmeVarMi,
          vurgulu: d.id === params.vurgu,
        }))}
      />
    </div>
  );
}
