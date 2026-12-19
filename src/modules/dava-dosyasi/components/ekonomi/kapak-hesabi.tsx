import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import type { KapsamOzeti } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { borcAzaltSonuclu } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";
import { KapakHesabiFormu } from "@/modules/dava-dosyasi/components/ekonomi/kapak-hesabi-formu";

// DOSYA KAPAK HESABI: dosyanın borçlandırıcı kalemleri (Akdi Vekalet, Harcama…) ve her birini azaltan kayıtlar tek yerde.
// Azaltan kaynaklar: müvekkil ödemesi, karşı taraf tahsilatı, indirim. Yeni hesap/kod açmaz; mevcut cari kayıtları okur.
// Yanlış girilen kayıt, hesabın Defter'inden düzeltilir ya da silinir (işlem günlüğünde iz kalır).
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const yuvarla = (b: number) => Math.round(b * 100) / 100 + 0;
const tarihYaz = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul" });

export async function KapakHesabi({
  musteriId,
  dosyaId,
  ozet,
  hrefYaz,
}: {
  musteriId: string;
  dosyaId: string;
  ozet: KapsamOzeti;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
}) {
  const borcHesaplari = ozet.hesaplar.filter(
    (h) => h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.tutulanHesapMi && !/avans/i.test(h.ad) && (h.borc > 0.001 || h.alacak > 0.001),
  );
  const hareketler = await prisma.cariHareketi.findMany({
    where: { musteriId, dosyaId, yon: "ALACAK", hesapId: { in: borcHesaplari.map((h) => h.hesapId) } },
    orderBy: { tarih: "desc" },
    select: { id: true, hesapId: true, tarih: true, tutar: true, aciklama: true, virmanId: true },
  });
  // Virmanla gelenlerin kaynağı: eşleşen Para Trafiği satırının grubu (müvekkil / karşı taraf).
  const virmanIdleri = hareketler.map((h) => h.virmanId).filter((v): v is string => !!v);
  const esler = virmanIdleri.length
    ? await prisma.cariHareketi.findMany({
        where: { virmanId: { in: virmanIdleri }, yon: "BORC", hesap: { paraHesabiMi: true } },
        select: { virmanId: true, hesap: { select: { grup: true } } },
      })
    : [];
  const grupOf = new Map(esler.map((e) => [e.virmanId, e.hesap.grup]));
  const kaynakOf = (h: (typeof hareketler)[number]) => {
    if (h.virmanId) {
      const g = grupOf.get(h.virmanId);
      if (g === "BORCLU") return "Karşı taraf tahsilatı";
      if (g === "MUVEKKIL") return "Müvekkil ödemesi";
      return "Hesaplar arası aktarım";
    }
    return /^İNDİRİM/i.test(h.aciklama ?? "") ? "İndirim" : "Diğer";
  };

  const satirlar = borcHesaplari.map((h) => ({ h, kalan: yuvarla(h.borc - h.alacak) }));
  const toplamBorc = yuvarla(satirlar.reduce((t, s) => t + s.h.borc, 0));
  const toplamKalan = yuvarla(satirlar.reduce((t, s) => t + s.kalan, 0));
  const acik = satirlar.filter((s) => s.kalan > 0.001).map((s) => ({ id: s.h.hesapId, etiket: `${s.h.no} - ${s.h.ad} (kalan ${tl.format(s.kalan)})` }));

  return (
    <div>
      <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Dosya kapak hesabı</p>
        <p className="mt-1 text-lg font-semibold text-white md:text-xl">
          {toplamKalan > 0.001 ? (
            <>
              Dosyada kalan borç <span className="text-[#ff7a70]">{tl.format(toplamKalan)}</span>
            </>
          ) : (
            "Dosyada açık borç yok"
          )}
        </p>
        {satirlar.some((x) => x.kalan < -0.001) && (
          <p className="text-xs text-[#ffb340]">Bazı kalemlerde fazla ödeme var (aşağıda turuncu); toplam kalan borç, bu fazlalık düşülerek gösterilir.</p>
        )}
        <p className="text-xs text-white/55">
          Toplam borçlandırılan {tl.format(toplamBorc)}. Borcu azaltan her şey (karşı taraf tahsilatı, müvekkil ödemesi, indirim) buradan girilir.
        </p>
      </div>

      {satirlar.length === 0 ? (
        <p className="mb-4 text-sm text-white/55">Bu dosyada henüz borçlandırma kaydı yok.</p>
      ) : (
        <div className="glass mb-4 overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs md:text-sm">
            <thead className="text-white/50">
              <tr>
                <th className="px-2 py-2 font-medium md:px-4 md:py-3">Borç kalemi</th>
                <th className="px-2 py-2 text-right font-medium md:px-4 md:py-3">Borçlandırılan</th>
                <th className="px-2 py-2 text-right font-medium md:px-4 md:py-3">Azaltan</th>
                <th className="px-2 py-2 text-right font-medium md:px-4 md:py-3">Kalan</th>
              </tr>
            </thead>
            <tbody>
              {satirlar.map(({ h, kalan }) => (
                <tr key={h.hesapId} className="border-t border-white/10">
                  <td className="px-2 py-2 md:px-4">
                    <Link href={hrefYaz({ alt: String(h.no) })} className="text-white/85 hover:text-white">
                      {h.no} - {h.ad}
                    </Link>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-white/85 md:px-4">{tl.format(h.borc)}</td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#32d74b] md:px-4">{tl.format(h.alacak)}</td>
                  <td className={`px-2 py-2 text-right font-semibold tabular-nums md:px-4 ${kalan > 0.001 ? "text-[#ff7a70]" : kalan < -0.001 ? "text-[#ffb340]" : "text-white/50"}`}>
                    {tl.format(kalan)}
                    {kalan < -0.001 && <span className="block text-[10px] font-normal">fazla ödeme</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">Borcu azaltan kayıt ekle</p>
      {acik.length === 0 ? (
        <p className="mb-4 text-sm text-white/55">Düşülecek açık borç yok.</p>
      ) : (
        <div className="mb-4">
          <KapakHesabiFormu action={borcAzaltSonuclu.bind(null, musteriId)} dosyaId={dosyaId} hesaplar={acik} />
        </div>
      )}

      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">Borcu azaltan kayıtlar</p>
      {hareketler.length === 0 ? (
        <p className="text-sm text-white/55">Henüz borcu azaltan kayıt yok.</p>
      ) : (
        <ul className="grid gap-1 text-xs md:text-sm">
          {hareketler.map((h) => {
            const hesap = borcHesaplari.find((x) => x.hesapId === h.hesapId);
            return (
              <li key={h.id} className="flex flex-wrap justify-between gap-x-3 border-b border-white/10 pb-1 text-white/80">
                <span>
                  {tarihYaz.format(h.tarih)} · <b className="font-medium text-white">{kaynakOf(h)}</b> · {hesap ? `${hesap.no} - ${hesap.ad}` : ""}
                  {h.aciklama ? <span className="text-white/50"> · {h.aciklama}</span> : null}{" "}
                  <Link href={hrefYaz({ alt: String(hesap?.no ?? "") })} className="text-[#6db8ff] hover:underline">
                    Düzelt / geri al →
                  </Link>
                </span>
                <span className="tabular-nums text-[#32d74b]">−{tl.format(Number(h.tutar))}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
