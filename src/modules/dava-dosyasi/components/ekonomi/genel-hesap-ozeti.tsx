import Link from "next/link";
import type { KapsamOzeti } from "@/modules/dava-dosyasi/lib/cari-sistem";

// GENEL HESAP ÖZETİ = müvekkilin tüm cari hesap türlerinin bakiyelerinin toplamı.
// TEK İŞARET KURALI: EKSİ (−) = müvekkil bize borçlu, ARTI (+) = müvekkil bizden alacaklı / bizde duran parası var.
// Virman, borçlandırma gibi işlem adları burada görünmez; yalnız "ne kadar yazıldı, ne kadar karşılandı, ne kaldı".
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const yuvarla = (b: number) => Math.round(b * 100) / 100 + 0;
const isaretli = (b: number) => (b > 0.001 ? "+" : "") + tl.format(b);
const renk = (b: number) => (b < -0.001 ? "text-[#ff7a70]" : b > 0.001 ? "text-[#32d74b]" : "text-white/50");
const cumle = (b: number) =>
  b < -0.001 ? `Müvekkil bize ${tl.format(-b)} borçlu` : b > 0.001 ? `Müvekkil bizden ${tl.format(b)} alacaklı` : "Hesap kapalı: borç da alacak da yok";

export function GenelHesapOzeti({
  ozet,
  hrefYaz,
}: {
  ozet: KapsamOzeti;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
}) {
  // Müvekkil hesapları (1xx): para hesabı hariç "borç hesapları"; para hesabı ayrı satır.
  const borcHesaplari = ozet.hesaplar.filter(
    (h) => h.no < 200 && !h.paraHesabiMi && !h.tutulanHesapMi && (h.borc !== 0 || h.alacak !== 0 || /akdi vekalet|harcama|avans/i.test(h.ad)),
  );
  // Borç hesabında bakiye = Borç − Alacak; müvekkil açısından işareti ters çevrilir.
  const satirlar = borcHesaplari.map((h) => ({ h, kalan: yuvarla(-h.bakiye) }));
  const paraSatiri = ozet.hesaplar.find((h) => h.paraHesabiMi && h.no < 200);
  const para = yuvarla(ozet.paraBakiyesi);
  const toplam = yuvarla(satirlar.reduce((t, s) => t + s.kalan, 0) + para);
  const toplamBorc = satirlar.reduce((t, s) => t + s.h.borc, 0);
  const toplamKarsilanan = satirlar.reduce((t, s) => t + s.h.alacak, 0);

  return (
    <section
      aria-label="Genel hesap özeti"
      className={`mb-5 rounded-2xl border p-4 ${
        toplam < -0.001 ? "border-[#ff7a70]/40 bg-[#ff7a70]/[0.06]" : toplam > 0.001 ? "border-[#32d74b]/40 bg-[#32d74b]/[0.06]" : "border-white/10 bg-white/[0.03]"
      }`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Genel hesap özeti</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums md:text-2xl ${renk(toplam)}`}>{isaretli(toplam)}</p>
      <p className="text-sm text-white/75">{cumle(toplam)}</p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs md:text-sm">
          <thead className="text-white/45">
            <tr>
              <th className="py-1.5 pr-2 font-medium">Hesap</th>
              <th className="px-2 py-1.5 text-right font-medium">Borçlandırılan</th>
              <th className="px-2 py-1.5 text-right font-medium">Karşılanan</th>
              <th className="py-1.5 pl-2 text-right font-medium">Kalan</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map(({ h, kalan }) => {
              // Karşılanan (alacak) borçtan fazlaysa: ya fazla ödeme var ya da borçlandırma kaydı girilmemiş.
              const borcEksik = !h.masrafHesabiMi && h.alacak > h.borc + 0.001;
              return (
                <tr key={h.hesapId} className="border-t border-white/10">
                  <td className="py-2 pr-2 text-white/85">
                    <Link href={hrefYaz({ alt: String(h.no) })} className="hover:underline">
                      {h.no} - {h.ad}
                    </Link>
                    {borcEksik && (
                      <span className="ml-2 rounded-full border border-[#f2b04c]/50 bg-[#f2b04c]/15 px-2 py-0.5 text-[11px] text-[#f3d9a8]">
                        borçlandırma kaydı eksik olabilir
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-white/80">{h.borc ? tl.format(h.borc) : "—"}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-white/80">{h.alacak ? tl.format(h.alacak) : "—"}</td>
                  <td className={`whitespace-nowrap py-2 pl-2 text-right font-medium tabular-nums ${renk(kalan)}`}>{isaretli(kalan)}</td>
                </tr>
              );
            })}
            <tr className="border-t border-white/10">
              <td className="py-2 pr-2 text-white/85">
                {paraSatiri ? (
                  <Link href={hrefYaz({ alt: String(paraSatiri.no) })} className="hover:underline">
                    {paraSatiri.no} - {paraSatiri.ad}
                  </Link>
                ) : (
                  "Para Trafiği"
                )}
                <span className="ml-2 text-[11px] text-white/45">bizde duran müvekkil parası</span>
              </td>
              <td className="px-2 py-2 text-right text-white/40">—</td>
              <td className="px-2 py-2 text-right text-white/40">—</td>
              <td className={`whitespace-nowrap py-2 pl-2 text-right font-medium tabular-nums ${renk(para)}`}>{isaretli(para)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-white/20 font-semibold text-white">
              <td className="py-2 pr-2">GENEL HESAP ÖZETİ</td>
              <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{tl.format(toplamBorc)}</td>
              <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">{tl.format(toplamKarsilanan)}</td>
              <td className={`whitespace-nowrap py-2 pl-2 text-right tabular-nums ${renk(toplam)}`}>{isaretli(toplam)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {(ozet.tutulanToplam !== 0 || ozet.iadeBekleyen !== 0) && (
        <p className="mt-2 text-xs text-white/50">
          Toplama girmeyenler:
          {ozet.tutulanToplam !== 0 && <> adliyede tutulan <b className="font-medium text-[#ffb340]">{tl.format(ozet.tutulanToplam)}</b></>}
          {ozet.tutulanToplam !== 0 && ozet.iadeBekleyen !== 0 && " ·"}
          {ozet.iadeBekleyen !== 0 && <> müvekkile iade edilecek <b className="font-medium text-[#32d74b]">{tl.format(ozet.iadeBekleyen)}</b></>}
        </p>
      )}
      <p className="mt-2 text-[11px] text-white/40">
        Tek kural: − müvekkil bize borçlu, + müvekkil bizden alacaklı. Para, para trafiğinden bir borç hesabına geçirildiğinde (virman) o hesabın &ldquo;Karşılanan&rdquo;ı artar, para trafiği aynı tutarda azalır; toplam değişmez.
      </p>
    </section>
  );
}
