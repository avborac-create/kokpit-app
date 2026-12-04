import { hesapDefteri, type Kapsam, type KapsamOzeti, type hesaplariGetir } from "@/modules/dava-dosyasi/lib/cari-sistem";

// MÜVEKKİL EKSTRESİ — klasik ön muhasebe görünümü: tek, tarih sıralı liste.
//  • Borçlandırma: müvekkili borçlandıran işlem (akdi vekalet, harcama…). Yanında ne kadarı ödendi / kalan.
//  • Gelen para: müvekkilden gelen tahsilat. Yanında ne kadarı dağıtıldı (mahsup/virman) / kalan.
//  • Bakiye = gelen paralar − borçlandırmalar (EKSİ: müvekkil borçlu, ARTI: müvekkilin bizdeki parası).
// Mahsup ve virman satırları listede görünmez; yalnız ilgili satırın "ödenen / dağıtılan" bilgisini doldurur.
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const yuvarla = (b: number) => Math.round(b * 100) / 100 + 0;
const isaretli = (b: number) => (b > 0.001 ? "+" : "") + tl.format(b);
const renk = (b: number) => (b < -0.001 ? "text-[#ff7a70]" : b > 0.001 ? "text-[#32d74b]" : "text-white/50");
const gun = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
const hareketMi = (a: string) => !/^(VİRMAN|MAHSUP|BORÇLANDIRICI İŞLEM:|ÖDEME \(Para Trafiğinden\))/.test(a);
// Satırdaki açıklamanın ilk satırı (ayrıntı satırları ekstrede gösterilmez).
const ilkSatir = (a: string) => a.split("\n")[0];

type EkstreSatiri = {
  anahtar: string;
  tarih: Date;
  tur: "BORC" | "GELEN";
  hesapAdi: string;
  aciklama: string;
  dosya: string | null;
  tutar: number;
  kapanan: number; // borçlandırmada ödenen, gelen parada dağıtılan
};

export async function MusteriEkstresi({
  kapsam,
  ozet,
  hesapNesneleri,
}: {
  kapsam: Kapsam;
  ozet: KapsamOzeti;
  hesapNesneleri: Awaited<ReturnType<typeof hesaplariGetir>>;
}) {
  const aktif = hesapNesneleri.filter((h) => h.aktifMi);
  const borcHesaplari = aktif.filter((h) => h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.tutulanHesapMi && !/avans/i.test(h.ad));
  const paraHesabi = aktif.find((h) => h.paraHesabiMi && h.grup === "MUVEKKIL");

  const satirlar: EkstreSatiri[] = [];

  for (const h of borcHesaplari) {
    const defter = await hesapDefteri(kapsam, { ...h, no: h.no, ad: h.ad });
    const borclar = defter
      .filter((s) => s.borc > 0.001 && hareketMi(s.aciklama))
      .sort((a, b) => a.tarih.getTime() - b.tarih.getTime());
    // Bu hesaba yazılan tüm alacaklar (mahsup / ödeme) ödenen sayılır; eskiden yeniye borçlara uygulanır.
    let odenecek = defter.reduce((t, s) => t + s.alacak, 0);
    for (const b of borclar) {
      const pay = Math.min(b.borc, Math.max(0, odenecek));
      odenecek -= pay;
      satirlar.push({
        anahtar: `b-${h.id}-${b.id}`,
        tarih: b.tarih,
        tur: "BORC",
        hesapAdi: h.ad,
        aciklama: ilkSatir(b.aciklama),
        dosya: b.dosyaEtiketi,
        tutar: b.borc,
        kapanan: yuvarla(pay),
      });
    }
  }

  if (paraHesabi) {
    const defter = await hesapDefteri(kapsam, { ...paraHesabi, no: paraHesabi.no, ad: paraHesabi.ad });
    for (const g of defter) {
      if (g.alacak <= 0.001 || !hareketMi(g.aciklama)) continue;
      satirlar.push({
        anahtar: `g-${g.id}`,
        tarih: g.tarih,
        tur: "GELEN",
        hesapAdi: "Para Trafiği",
        aciklama: ilkSatir(g.aciklama),
        dosya: g.dosyaEtiketi,
        tutar: g.alacak,
        kapanan: yuvarla(g.mahsupEdilen ?? 0),
      });
    }
  }

  // Aynı gün: önce gelen para, sonra borçlandırma (bakiye gün içinde eksiye düşüp çıkmasın).
  satirlar.sort((a, b) => a.tarih.getTime() - b.tarih.getTime() || (a.tur === b.tur ? 0 : a.tur === "GELEN" ? -1 : 1));

  const gelenToplam = yuvarla(satirlar.filter((s) => s.tur === "GELEN").reduce((t, s) => t + s.tutar, 0));
  const borcToplam = yuvarla(satirlar.filter((s) => s.tur === "BORC").reduce((t, s) => t + s.tutar, 0));
  const odenenToplam = yuvarla(satirlar.filter((s) => s.tur === "BORC").reduce((t, s) => t + s.kapanan, 0));
  const dagitilmayan = yuvarla(satirlar.filter((s) => s.tur === "GELEN").reduce((t, s) => t + (s.tutar - s.kapanan), 0));
  const kalanBorc = yuvarla(borcToplam - odenenToplam);
  const bakiye = yuvarla(gelenToplam - borcToplam);

  // Hesap hesap (akdi vekalet, harcama…) borçlandırma / ödenen / kalan.
  const hesapOzeti = new Map<string, { borc: number; odenen: number }>();
  for (const s of satirlar.filter((x) => x.tur === "BORC")) {
    const e = hesapOzeti.get(s.hesapAdi) ?? { borc: 0, odenen: 0 };
    e.borc += s.tutar;
    e.odenen += s.kapanan;
    hesapOzeti.set(s.hesapAdi, e);
  }

  let kayan = 0;
  const musteriDuzeyi = !kapsam.dosyaId;
  // Ekstre toplamı ile Genel Özet'in farklı çıkmasına yol açabilecek kalemler (aktarım, iade, adliyede tutulan) için uyarı.
  // Dikkat: ozet.net artı iken müvekkil BORÇLUDUR; ekstre bakiyesinin işareti terstir.
  const fark = yuvarla(-ozet.net - bakiye);

  return (
    <section aria-label="Müvekkil ekstresi" className="mb-6">
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-[11px] text-white/50">Gelen paralar</p>
          <p className="mt-0.5 text-base font-semibold tabular-nums text-[#32d74b]">{tl.format(gelenToplam)}</p>
          <p className="text-[11px] text-white/45">Dağıtılmayan: {tl.format(dagitilmayan)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-[11px] text-white/50">Borçlandırılan</p>
          <p className="mt-0.5 text-base font-semibold tabular-nums text-white">{tl.format(borcToplam)}</p>
          <p className="text-[11px] text-white/45">Ödenen: {tl.format(odenenToplam)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-[11px] text-white/50">Açık borç</p>
          <p className={`mt-0.5 text-base font-semibold tabular-nums ${kalanBorc > 0.001 ? "text-[#ffd08a]" : "text-white/60"}`}>{tl.format(kalanBorc)}</p>
          <p className="text-[11px] text-white/45">Borçlandırma − ödenen</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-[11px] text-white/50">Bakiye (gelen − borçlandırılan)</p>
          <p className={`mt-0.5 text-base font-semibold tabular-nums ${renk(bakiye)}`}>{isaretli(bakiye)}</p>
          <p className="text-[11px] text-white/45">
            {bakiye < -0.001 ? "Müvekkil bize borçlu" : bakiye > 0.001 ? "Müvekkilin bizdeki parası" : "Hesap kapalı"}
          </p>
        </div>
      </div>

      {hesapOzeti.size > 0 && (
        <div className="mb-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
          <p className="mb-1.5 text-[11px] uppercase tracking-wide text-white/45">Hesap hesap borçlandırma</p>
          {[...hesapOzeti.entries()].map(([ad, e]) => (
            <div key={ad} className="flex items-center justify-between gap-3 border-t border-white/5 py-1 first:border-t-0">
              <span className="text-white/85">{ad}</span>
              <span className="tabular-nums text-white/60">
                {tl.format(e.borc)} · ödenen {tl.format(yuvarla(e.odenen))} ·{" "}
                <span className={e.borc - e.odenen > 0.001 ? "text-[#ffd08a]" : "text-[#32d74b]"}>
                  {e.borc - e.odenen > 0.001 ? `kalan ${tl.format(yuvarla(e.borc - e.odenen))}` : "✓ kapalı"}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {satirlar.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/50">Bu kapsamda borçlandırma ya da gelen para kaydı yok.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wide text-white/45">
                <th className="px-3 py-2 font-medium">Tarih</th>
                <th className="px-3 py-2 font-medium">Açıklama</th>
                <th className="px-3 py-2 text-right font-medium">Borçlandırma</th>
                <th className="px-3 py-2 text-right font-medium">Gelen para</th>
                <th className="px-3 py-2 text-right font-medium">Durum</th>
                <th className="px-3 py-2 text-right font-medium">Bakiye</th>
              </tr>
            </thead>
            <tbody>
              {satirlar.map((s) => {
                kayan = yuvarla(kayan + (s.tur === "GELEN" ? s.tutar : -s.tutar));
                const kalan = yuvarla(s.tutar - s.kapanan);
                return (
                  <tr key={s.anahtar} className="border-b border-white/5 align-top">
                    <td className="whitespace-nowrap px-3 py-2 text-white/70">{gun.format(s.tarih)}</td>
                    <td className="px-3 py-2">
                      <span className="text-white/90">{s.tur === "BORC" ? s.hesapAdi : "Gelen para"}</span>
                      <span className="block text-[11px] text-white/45">
                        {s.aciklama}
                        {musteriDuzeyi && s.dosya ? ` · ${s.dosya}` : ""}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-white/85">{s.tur === "BORC" ? tl.format(s.tutar) : "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#32d74b]">{s.tur === "GELEN" ? tl.format(s.tutar) : "—"}</td>
                    <td className="px-3 py-2 text-right text-[11px]">
                      {kalan > 0.001 ? (
                        <span className="text-[#ffd08a]">
                          {s.tur === "BORC" ? "Ödenmedi" : "Dağıtılmadı"}: {tl.format(kalan)}
                        </span>
                      ) : (
                        <span className="text-[#32d74b]">{s.tur === "BORC" ? "✓ Ödendi" : "✓ Dağıtıldı"}</span>
                      )}
                    </td>
                    <td className={`px-3 py-2 text-right tabular-nums ${renk(kayan)}`}>{isaretli(kayan)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2 text-white/80" colSpan={2}>Toplam</td>
                <td className="px-3 py-2 text-right tabular-nums">{tl.format(borcToplam)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-[#32d74b]">{tl.format(gelenToplam)}</td>
                <td />
                <td className={`px-3 py-2 text-right tabular-nums ${renk(bakiye)}`}>{isaretli(bakiye)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <p className="mt-2 text-[11px] text-white/40">
        Mahsup ve virman satırları ekstrede yer almaz; yalnız ilgili borçlandırmanın “ödenen”, gelen paranın “dağıtılan” bilgisini doldurur. Eski kayıtlarda eşleşme ekranda eskiden yeniye yapılır.
        {Math.abs(fark) > 0.01 && ` Genel Özet'teki net bakiye ile ${tl.format(Math.abs(fark))} fark var (dosyalar arası aktarım, iade ya da adliyede tutulan para olabilir).`}
      </p>
    </section>
  );
}
