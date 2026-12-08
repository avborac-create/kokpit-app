import Link from "next/link";
import {
  cmkDosyalariniListele,
  cmkBirimleriListele,
  cmkOzetSayilariniHesapla,
} from "@/modules/cmk-dosyalari/lib/queries";
import { DOSYA_DURUMU_ETIKETLERI, CMK_DOSYA_DURUMLARI } from "@/modules/cmk-dosyalari/lib/sabitler";
import { CMKOzetSeridi } from "@/modules/cmk-dosyalari/components/cmk-ozet-seridi";
import { CMKDurumSecici } from "@/modules/cmk-dosyalari/components/cmk-durum-secici";
import { Dugme } from "@/core/ui/button";
import { CanliFiltreFormu } from "@/core/ui/canli-filtre-formu";
import { Girdi, Secim } from "@/core/ui/form";
import type { CMKDosyaDurumu } from "@prisma/client";

const tarihFormatlayici = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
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
  const dosyaDurumu = params.durum && params.durum in DOSYA_DURUMU_ETIKETLERI ? (params.durum as CMKDosyaDurumu) : undefined;

  const [dosyalar, birimler, ozet] = await Promise.all([
    cmkDosyalariniListele({
      arama: params.arama,
      dosyaDurumu,
      birim: params.birim,
      durusmaTarihi: params.durusmaTarihi,
      sonrakiKontrolTarihiKadar: params.sonrakiKontrolTarihi,
    }),
    cmkBirimleriListele(),
    cmkOzetSayilariniHesapla(),
  ]);

  const simdi = new Date();
  const yediGunSonra = new Date(simdi);
  yediGunSonra.setDate(yediGunSonra.getDate() + 7);
  const bugunBaslangici = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());

  return (
    <div className="pt-3">
      <div className="mb-3 flex items-center justify-between gap-3 md:mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-white md:text-2xl">CMK Dosyaları</h1>
        <Link href="/kokpit/cmk-dosyalari/yeni" className="shrink-0">
          <Dugme>
            + Yeni<span className="hidden md:inline">&nbsp;CMK Dosyası</span>
          </Dugme>
        </Link>
      </div>

      <CMKOzetSeridi yaklasanDurusma={ozet.yaklasanDurusma} gecikmisKontrol={ozet.gecikmisKontrol} />

      {/* Telefonda iki sütunlu sıkı ızgara; tarih kutuları boşken ne oldukları anlaşılsın diye başlıklı. */}
      <CanliFiltreFormu className="max-md:!mb-3 max-md:!grid max-md:grid-cols-2 max-md:!gap-2 md:!items-end [&_.alan-bmw]:max-md:!min-h-10 [&_.alan-bmw]:max-md:!py-1.5">
        <Girdi
          type="search"
          name="arama"
          placeholder="Müvekkil, dosya no, birim, suç ara…"
          aria-label="Ara"
          defaultValue={params.arama}
          className="max-md:col-span-2 md:max-w-[15rem]"
        />
        <Secim name="durum" aria-label="Dosya durumu" defaultValue={params.durum ?? ""} className="min-w-0 md:max-w-[11rem]">
          <option value="">Tüm durumlar</option>
          {CMK_DOSYA_DURUMLARI.map((s) => (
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
        <label className="min-w-0 text-[11px] text-white/50 md:w-40">
          Duruşma günü
          <Girdi type="date" name="durusmaTarihi" defaultValue={params.durusmaTarihi} />
        </label>
        <label className="min-w-0 text-[11px] text-white/50 md:w-40">
          Kontrol (en geç)
          <Girdi type="date" name="sonrakiKontrolTarihi" defaultValue={params.sonrakiKontrolTarihi} />
        </label>
      </CanliFiltreFormu>

      <div className="space-y-2 md:hidden">
        {dosyalar.map((dosya) => (
          <div
            key={dosya.id}
            className={`glass rounded-2xl p-3 ${dosya.id === params.vurgu ? "ring-1 ring-[var(--accent)]" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <Link href={`/kokpit/dava-dosyalari/${dosya.id}`} className="min-w-0 text-base font-semibold leading-snug text-white">
                {dosya.adSoyad}
              </Link>
              <CMKDurumSecici id={dosya.id} durum={dosya.dosyaDurumu} />
            </div>
            <p className="mt-0.5 text-[13px] leading-snug text-white/60">
              {dosya.birim} · {dosya.dosyaNo}
            </p>
            {dosya.suc && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-white/75">{dosya.suc}</p>}
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div className="min-w-0 text-xs leading-snug text-white/55">
                {dosya.durusmaTarihi ? (
                  <p>
                    {dosya.durusmaTarihi < simdi ? "Geçmiş duruşma" : "Duruşma"}
                    <span className={`block text-[13px] ${dosya.durusmaTarihi < simdi ? "text-white/50" : "font-medium text-white"}`}>
                      {tarihSaatFormatlayici.format(dosya.durusmaTarihi)}
                    </span>
                  </p>
                ) : (
                  <p>Duruşma günü yok</p>
                )}
                {dosya.sonrakiKontrolTarihi && <p>Kontrol: {tarihFormatlayici.format(dosya.sonrakiKontrolTarihi)}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Link href={`/kokpit/cmk-dosyalari/${dosya.id}/duzenle`} className="inline-flex min-h-9 items-center px-2.5 text-[13px] text-[var(--link)]">
                  Düzenle
                </Link>
                <Link
                  href={`/kokpit/dava-dosyalari/${dosya.id}?sekme=evrak`}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-white"
                >
                  Evraklar ›
                </Link>
              </div>
            </div>
          </div>
        ))}
        {dosyalar.length === 0 && <p className="py-8 text-center text-white/40">Kayıt bulunamadı.</p>}
      </div>

      <div className="glass hidden overflow-x-auto rounded-2xl md:block">
        <table className="w-full text-left text-sm">
          <thead className="text-white/50">
            <tr>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Dosya</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">SMS</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">CMK</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Müvekkil</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Suç</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Birim</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Dosya No</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Duruşma Tarihi</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Dosya Durumu</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Hüküm</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Ceza Miktarı</th>
              <th className="whitespace-nowrap px-4 py-3 font-medium">Sonraki Kontrol</th>
            </tr>
          </thead>
          <tbody>
            {dosyalar.map((dosya) => {
              const durusmaGecmisMi = dosya.durusmaTarihi ? dosya.durusmaTarihi < simdi : false;
              const durusmaYaklasiyorMu = dosya.durusmaTarihi
                ? dosya.durusmaTarihi >= simdi && dosya.durusmaTarihi <= yediGunSonra
                : false;
              const kontrolGecikmisMi = dosya.sonrakiKontrolTarihi
                ? dosya.sonrakiKontrolTarihi < bugunBaslangici
                : false;

              return (
                <tr
                  key={dosya.id}
                  className={`border-t border-white/[0.06] hover:bg-white/[0.04] ${
                    dosya.id === params.vurgu ? "bg-[var(--accent-soft)]" : ""
                  }`}
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/kokpit/dava-dosyalari/${dosya.id}?sekme=evrak`}
                      className="whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[#6db8ff] hover:bg-[var(--accent)] hover:text-white"
                    >
                      Aç · Evraklar ›
                    </Link>
                    <Link
                      href={`/kokpit/cmk-dosyalari/${dosya.id}/duzenle`}
                      className="mt-2 block text-center text-xs text-[#6db8ff] hover:underline"
                    >
                      Düzenle
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={dosya.smsGonderilebilirMi ? "text-[#32d74b]" : "text-white/25"}>
                      {dosya.smsGonderilebilirMi ? "✓" : "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={dosya.cmkGorevlendirmeVarMi ? "text-[#32d74b]" : "text-white/25"}>
                      {dosya.cmkGorevlendirmeVarMi ? "✓" : "—"}
                    </span>
                  </td>
                  <td className="min-w-[11rem] px-4 py-3">
                    <Link
                      href={`/kokpit/dava-dosyalari/${dosya.id}`}
                      className="font-medium text-white hover:text-[#6db8ff] hover:underline"
                    >
                      {dosya.adSoyad}
                    </Link>
                    {dosya.musteri && (
                      <p className="text-xs text-white/35">Müvekkil fihristinde bağlı</p>
                    )}
                  </td>
                  <td className="min-w-[16rem] max-w-[22rem] px-4 py-3 text-white/85"><span title={dosya.suc} className="line-clamp-2">{dosya.suc}</span></td>
                  <td className="min-w-[10rem] px-4 py-3 text-white/60">{dosya.birim}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-white/60">{dosya.dosyaNo}</td>
                  <td className="px-4 py-3 text-white/60">
                    {dosya.durusmaTarihi ? (
                      <span className="whitespace-nowrap">
                        {tarihSaatFormatlayici.format(dosya.durusmaTarihi)}
                        {durusmaYaklasiyorMu && (
                          <span className="ml-2 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[#6db8ff]">
                            Yaklaşıyor
                          </span>
                        )}
                        {durusmaGecmisMi && (
                          <span className="ml-2 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/40">
                            Geçmiş
                          </span>
                        )}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <CMKDurumSecici id={dosya.id} durum={dosya.dosyaDurumu} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-white/60">{dosya.hukum ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-white/60">{dosya.cezaMiktari ?? "—"}</td>
                  <td className="px-4 py-3 text-white/60">
                    {dosya.sonrakiKontrolTarihi ? (
                      <span className="whitespace-nowrap">
                        {tarihFormatlayici.format(dosya.sonrakiKontrolTarihi)}
                        {kontrolGecikmisMi && (
                          <span className="ml-2 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] font-medium text-[#ff7a70]">
                            Gecikti
                          </span>
                        )}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
            {dosyalar.length === 0 && (
              <tr>
                <td colSpan={12} className="px-4 py-8 text-center text-white/40">
                  Kayıt bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
