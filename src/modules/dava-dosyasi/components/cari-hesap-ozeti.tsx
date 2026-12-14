import type { dosyaCariHesapOzeti } from "@/modules/dava-dosyasi/lib/queries";

type Ozet = Awaited<ReturnType<typeof dosyaCariHesapOzeti>>;

const paraFormatlayici = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const sayiFormatlayici = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Akdi vekalet ucreti kesin/geri donusu olmayan bir gelirdir (buronun
// kazancidir, tasnif edildigi an harcanmis sayilir) - bu yuzden "muvekkilin
// bize borcu/alacagi ne kadar" net hesabina dahil edilmez. Diger tum cari
// kodlar (Bloke Paralar, Masraf Hesabi, Ticari Hesap) muvekkile ait olup
// gerektiginde iade edilebilir/kullanilabilir tutarlardir.
const NET_HESABA_DAHIL_OLMAYAN_KODLAR = ["akdi_vekalet_hesabi"];

export function CariHesapOzeti({
  ozet,
  dagitimBekleyen,
}: {
  ozet: Ozet;
  // Sadece musteri seviyesindeki Cari Hesap sayfasinda anlamli (bkz.
  // dagitilmamisParaToplami) - henuz hicbir Dosya Kumesine tahsis
  // edilmemis "Muvekkilden Para Geldi" tutarlarinin toplami. Dosya/kume
  // seviyesinde gosterilmez (o kalem hicbir kumeye ait degildir).
  dagitimBekleyen?: number;
}) {
  if (ozet.length === 0 && !dagitimBekleyen) {
    return <p className="text-sm text-white/40">Henüz tasnif veya masraf kaydı yok.</p>;
  }

  const netBakiye = ozet
    .filter((satir) => !NET_HESABA_DAHIL_OLMAYAN_KODLAR.includes(satir.cariKod.kod))
    .reduce((toplam, satir) => toplam + satir.bakiye, 0);
  const toplamHarcanan = ozet.reduce((toplam, satir) => toplam + satir.masrafToplami, 0);
  const toplamAlinan = ozet.reduce((toplam, satir) => toplam + satir.tasnifToplami, 0);

  return (
    <div>
      {/* Basit ozet: sadece 3 soruya cevap - musteriden ne kadar para
          alindi, onun adina ne kadar harcandi, ve net olarak kim kime
          ne kadar borclu. Detayli cari-kod kirilimi asagida ayrica durur. */}
      <div className={`mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3 ${dagitimBekleyen !== undefined ? "md:grid-cols-4" : ""}`}>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-white/45">Müvekkilden Alınan Paralar</p>
          <p className="mt-1 text-lg font-semibold text-white">{paraFormatlayici.format(toplamAlinan)}</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-white/45">Müvekkil Adına Yapılan Harcamalar</p>
          <p className="mt-1 text-lg font-semibold text-white">{paraFormatlayici.format(toplamHarcanan)}</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-white/45">
            {netBakiye < 0 ? "Müvekkilin Bize Borcu (Eksi Avans)" : "Müvekkil Bakiye Avans Miktarı"}
          </p>
          <p
            className={`mt-1 text-lg font-semibold ${
              netBakiye > 0 ? "text-[#32d74b]" : netBakiye < 0 ? "text-[#ff7a70]" : "text-white/60"
            }`}
          >
            {paraFormatlayici.format(Math.abs(netBakiye))}
          </p>
        </div>
        {dagitimBekleyen !== undefined && (
          <div className="glass rounded-2xl p-4">
            <p className="text-xs text-white/45">Dağıtım Bekleyen Paralar</p>
            <p
              className={`mt-1 text-lg font-semibold ${
                dagitimBekleyen > 0 ? "text-[#f5c451]" : "text-white/60"
              }`}
            >
              {paraFormatlayici.format(dagitimBekleyen)}
            </p>
            {dagitimBekleyen > 0 && (
              <p className="mt-1 text-xs text-white/35">
                Henüz bir Dosya Kümesine/kaleme tahsis edilmemiş, müvekkilden gelen para.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="glass mb-3 max-h-[70vh] overflow-auto rounded-2xl">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-[1] bg-[var(--yuzey)] text-white/50 shadow-[0_1px_0_var(--glass-cizgi)]">
            <tr>
              <th className="px-4 py-1.5 font-medium">Cari Kod</th>
              <th className="px-4 py-1.5 text-right font-medium">Tasnif Edilen (₺)</th>
              <th className="px-4 py-1.5 text-right font-medium">Aktarılan Giriş (₺)</th>
              <th className="px-4 py-1.5 text-right font-medium">Aktarılan Çıkış (₺)</th>
              <th className="px-4 py-1.5 text-right font-medium">Masraf Edilen (₺)</th>
              <th className="px-4 py-1.5 text-right font-medium text-[#ff7a70]/85">Borç (₺)</th>
              <th className="px-4 py-1.5 text-right font-medium text-[#32d74b]/85">Alacak (₺)</th>
              <th className="px-4 py-1.5 text-right font-medium">Bakiye (₺)</th>
            </tr>
          </thead>
          <tbody>
            {ozet.map((satir) => {
              // Borç/Alacak, mevcut sütunların cari defterdeki karşılığıdır:
              // Alacak = tasnif + gelen aktarım, Borç = giden aktarım + masraf; Bakiye = Alacak − Borç.
              const alacak = satir.tasnifToplami + satir.gelenAktarim;
              const borc = satir.gidenAktarim + satir.masrafToplami;
              return (
                <tr key={satir.cariKod.id} className="border-t border-white/[0.06]">
                  <td className="px-4 py-1.5 text-white/85">
                    {satir.cariKod.etiket}
                    {NET_HESABA_DAHIL_OLMAYAN_KODLAR.includes(satir.cariKod.kod) && (
                      <span className="ml-2 text-xs text-white/35">(kesin gelir)</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right tabular-nums text-white/70">{sayiFormatlayici.format(satir.tasnifToplami)}</td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right tabular-nums text-white/70">
                    {satir.gelenAktarim > 0 ? sayiFormatlayici.format(satir.gelenAktarim) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right tabular-nums text-white/70">
                    {satir.gidenAktarim > 0 ? sayiFormatlayici.format(satir.gidenAktarim) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right tabular-nums text-white/70">{sayiFormatlayici.format(satir.masrafToplami)}</td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right tabular-nums text-white/85">{sayiFormatlayici.format(borc)}</td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right tabular-nums text-white/85">{sayiFormatlayici.format(alacak)}</td>
                  <td
                    className={`whitespace-nowrap px-4 py-1.5 text-right font-medium tabular-nums ${
                      satir.bakiye > 0
                        ? "text-[#32d74b]"
                        : satir.bakiye < 0
                          ? "text-[#ff7a70]"
                          : "text-white/50"
                    }`}
                  >
                    {sayiFormatlayici.format(satir.bakiye)}
                  </td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-white/25 bg-white/[0.04] font-bold text-white">
              <td className="px-4 py-1.5">Toplam (₺)</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(ozet.reduce((t, s) => t + s.tasnifToplami, 0))}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(ozet.reduce((t, s) => t + s.gelenAktarim, 0))}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(ozet.reduce((t, s) => t + s.gidenAktarim, 0))}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(toplamHarcanan)}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(ozet.reduce((t, s) => t + s.gidenAktarim + s.masrafToplami, 0))}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(ozet.reduce((t, s) => t + s.tasnifToplami + s.gelenAktarim, 0))}</td>
              <td className="px-4 py-1.5 text-right tabular-nums">{sayiFormatlayici.format(ozet.reduce((t, s) => t + s.bakiye, 0))}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        className={`glass rounded-2xl p-4 text-sm ${
          netBakiye > 0 ? "border-[#32d74b]/30" : netBakiye < 0 ? "border-[#ff7a70]/30" : ""
        }`}
      >
        {netBakiye > 0 && (
          <p className="text-[#32d74b]">
            <span className="font-semibold">Müvekkilin bu dosyada {paraFormatlayici.format(netBakiye)} alacağı/avansı var.</span>{" "}
            (Bloke Paralar, Masraf Hesabı, Ticari Hesap ve Emanet Hesabı&apos;ndaki kullanılmamış/iade edilebilir
            tutarların toplamı.)
          </p>
        )}
        {netBakiye < 0 && (
          <p className="text-[#ff7a70]">
            <span className="font-semibold">
              Müvekkilin bu dosyada {paraFormatlayici.format(Math.abs(netBakiye))} borcu var.
            </span>{" "}
            (Avans/tasnif edilen tutar, yapılan masrafları karşılamıyor; müvekkilden ek tutar talep edilmeli ya da
            müvekkilin avansı bulunan başka bir dosyasından avans aktarılmalı.)
          </p>
        )}
        {netBakiye === 0 && <p className="text-white/60">Mutabık — tasnif edilen tutar ile masraflar eşit.</p>}
        <p className="mt-2 text-xs text-white/35">
          Akdi Vekalet Hesabı büronun kesin/geri dönüşü olmayan geliridir, bu hesaba dahil edilmez. Yalnızca
          müvekkile yansıtılan masraflar &quot;Masraf Edilen&quot;e girer; büroya/borçluya yansıtılanlar dahil değildir.
        </p>
      </div>
    </div>
  );
}
