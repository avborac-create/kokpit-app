import Link from "next/link";
import {
  cmkDosyalariniListele,
  cmkBirimleriListele,
  cmkOzetSayilariniHesapla,
} from "@/modules/cmk-dosyalari/lib/queries";
import { cmkDurumSecenekleri, cmkDurumListesiniDuzenlemeIcin } from "@/modules/cmk-dosyalari/lib/durumlar";
import { SecenekDuzenleyiciPenceresi } from "@/core/secenek/secenek-duzenleyici-penceresi";
import { CMKOzetSeridi } from "@/modules/cmk-dosyalari/components/cmk-ozet-seridi";
import { DosyaTuruSecici } from "../dosya-turu-secici";
import { CMKDosyalarTablosu } from "./cmk-dosyalar-tablosu";
import { Dugme } from "@/core/ui/button";
import { CanliFiltreFormu } from "@/core/ui/canli-filtre-formu";
import { Girdi, Secim } from "@/core/ui/form";
import { muvekkilAdiniAyir } from "@/modules/cmk-dosyalari/lib/muvekkil-sifati";
import { CMK_KAPALI_DURUM_KODU } from "@/modules/cmk-dosyalari/lib/sabitler";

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
    durum?: string;
    birim?: string;
    durusmaTarihi?: string;
    sonrakiKontrolTarihi?: string;
    vurgu?: string;
  }>;
}) {
  const params = await searchParams;
  // Eski baglantilardaki buyuk harfli durum adi (ör. KARAR_VERILDI) kucuk harfli koda denk gelir.
  const dosyaDurumu = params.durum ? params.durum.toLowerCase() : undefined;

  const [dosyalar, birimler, ozet, durumListesi] = await Promise.all([
    cmkDosyalariniListele({
      arama: params.arama,
      dosyaDurumu,
      birim: params.birim,
      durusmaTarihi: params.durusmaTarihi,
      sonrakiKontrolTarihiKadar: params.sonrakiKontrolTarihi,
    }),
    cmkBirimleriListele(),
    cmkOzetSayilariniHesapla(),
    cmkDurumListesiniDuzenlemeIcin(),
  ]);
  const durumlar = await cmkDurumSecenekleri(dosyalar.map((d) => d.dosyaDurumu));

  const simdi = new Date();
  const yediGunSonra = new Date(simdi);
  yediGunSonra.setDate(yediGunSonra.getDate() + 7);
  const bugunBaslangici = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());

  return (
    <div className="pt-3">
      <DosyaTuruSecici secili="cmk-dosyalari" />
      <div className="mb-3 flex items-center justify-between gap-3 md:mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">CMK Dosyaları</h1>
        <Link href="/kokpit/cmk-dosyalari/yeni" className="shrink-0">
          <Dugme>
            + Yeni<span className="hidden md:inline">&nbsp;CMK Dosyası</span>
          </Dugme>
        </Link>
      </div>

      {durumListesi && (
        <div className="mb-2 text-right">
          <SecenekDuzenleyiciPenceresi listeId={durumListesi.id} baslik="Dosya Durumu" degerler={durumListesi.degerler} />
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
        <Secim name="durum" aria-label="Dosya durumu" defaultValue={dosyaDurumu ?? ""} className="min-w-0 md:max-w-[11rem]">
          <option value="">Tüm durumlar</option>
          {durumlar.map((s) => (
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
        durumlar={durumlar}
        simdiMs={simdi.getTime()}
        satirlar={dosyalar.map((d) => ({
          id: d.id,
          adSoyad: muvekkilAdiniAyir(d.adSoyad).ad,
          sifat: muvekkilAdiniAyir(d.adSoyad).sifat,
          suc: d.suc,
          birim: d.birim,
          dosyaNo: d.dosyaNo,
          durusma: d.durusmaTarihi ? tarihSaatFormatlayici.format(d.durusmaTarihi) : null,
          durusmaMs: d.durusmaTarihi ? d.durusmaTarihi.getTime() : null,
          durusmaIsareti: !d.durusmaTarihi
            ? null
            : d.durusmaTarihi < simdi
              ? "gecmis"
              : d.durusmaTarihi <= yediGunSonra
                ? "yaklasiyor"
                : null,
          durum: d.dosyaDurumu,
          kapali: d.dosyaDurumu === CMK_KAPALI_DURUM_KODU,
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
