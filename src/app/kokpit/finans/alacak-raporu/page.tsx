import Link from "next/link";
import { redirect } from "next/navigation";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { prisma } from "@/core/db/prisma";
import { dosyaEtiketiYaz, kapsamOzeti } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { DosyaSecici } from "./secici";

export const dynamic = "force-dynamic";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

const dosyaSecimi = {
  id: true,
  kayitNo: true,
  altSiraNo: true,
  buroNo: true,
  dosyaNo: true,
  konu: true,
  anaDosya: { select: { kayitNo: true } },
  muvekkiller: { select: { musteriId: true, musteri: { select: { adSoyadUnvan: true } } }, orderBy: { olusturmaTarihi: "asc" as const } },
} as const;

// Seçili Dosyalar Alacak Raporu: dosyalar elle seçilir; her dosya için müvekkilden yansıtılan
// toplam harcama, müvekkilden alınan para ve müvekkilden alacağımız (net) gösterilir.
// Hesap, Dosya Ekonomisi'ndeki cari ile aynı kaynaktan (kapsamOzeti) gelir; yeni veri yazılmaz.
export default async function AlacakRaporuSayfasi({ searchParams }: { searchParams: Promise<{ d?: string | string[] }> }) {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const { d } = await searchParams;
  const seciliIdler = [...new Set(Array.isArray(d) ? d : d ? [d] : [])].slice(0, 300);

  const [tumDosyalar, seciliDosyalar] = await Promise.all([
    prisma.davaDosyasi.findMany({ select: dosyaSecimi, orderBy: { olusturmaTarihi: "desc" }, take: 3000 }),
    seciliIdler.length ? prisma.davaDosyasi.findMany({ where: { id: { in: seciliIdler } }, select: dosyaSecimi }) : Promise.resolve([]),
  ]);

  const satirlar = await Promise.all(
    seciliDosyalar.map(async (x) => {
      const musteri = x.muvekkiller[0];
      if (!musteri) return { dosya: x, musteriAdi: "Müvekkil yok", harcama: 0, alinan: 0, net: 0, eksik: true };
      const [ozet, masraf] = await Promise.all([
        kapsamOzeti({ musteriId: musteri.musteriId, dosyaId: x.id }),
        prisma.dosyaMasrafi.aggregate({ where: { dosyaId: x.id, yansitmaHedefi: "MUVEKKIL" }, _sum: { tutar: true } }),
      ]);
      return {
        dosya: x,
        musteriAdi: musteri.musteri.adSoyadUnvan,
        harcama: Number(masraf._sum.tutar ?? 0),
        alinan: ozet.paraBakiyesi,
        net: ozet.net,
        eksik: false,
      };
    }),
  );
  satirlar.sort((a, b) => a.musteriAdi.localeCompare(b.musteriAdi, "tr"));

  const toplam = satirlar.reduce((t, s) => ({ harcama: t.harcama + s.harcama, alinan: t.alinan + s.alinan, net: t.net + s.net }), { harcama: 0, alinan: 0, net: 0 });
  const musteriToplamlari = new Map<string, { harcama: number; alinan: number; net: number }>();
  for (const s of satirlar) {
    const m = musteriToplamlari.get(s.musteriAdi) ?? { harcama: 0, alinan: 0, net: 0 };
    musteriToplamlari.set(s.musteriAdi, { harcama: m.harcama + s.harcama, alinan: m.alinan + s.alinan, net: m.net + s.net });
  }

  return (
    <div className="mx-auto max-w-5xl pt-3 print:text-black">
      <Link href="/kokpit/finans" className="text-sm text-[#6db8ff] hover:underline print:hidden">‹ Finans / Muhasebe</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">Seçili Dosyalar Alacak Raporu</h1>
      <p className="mb-5 max-w-2xl text-sm text-white/55 print:hidden">
        Dosyaları elle seçin; her dosya için müvekkile yansıtılan harcama, müvekkilden alınan para ve müvekkilden olan alacağımız görünür.
        Rakamlar Dosya Ekonomisi&apos;ndeki cari hesapla aynı kaynaktan gelir; bir rakam yanlışsa dosyadaki Harcamalar sekmesinden düzeltilir, rapor kendiliğinden güncellenir.
      </p>

      <div className="print:hidden">
        <DosyaSecici
          secili={seciliIdler}
          dosyalar={tumDosyalar.map((x) => ({ id: x.id, etiket: dosyaEtiketiYaz(x), konu: x.konu, muvekkil: x.muvekkiller[0]?.musteri.adSoyadUnvan ?? "—" }))}
        />
      </div>

      {satirlar.length === 0 ? (
        <p className="text-sm text-white/40">Rapor için yukarıdan en az bir dosya seçin.</p>
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <Kutu ad="Toplam harcama (müvekkile yansıyan)" deger={para.format(toplam.harcama)} />
            <Kutu ad="Müvekkilden alınan para" deger={para.format(toplam.alinan)} />
            <Kutu ad="Müvekkilden alacağımız" deger={para.format(toplam.net)} vurgu />
          </div>
          <div className="glass overflow-x-auto rounded-2xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-white/50">
                  <th className="px-3 py-2">Dosya</th>
                  <th className="px-3 py-2">Müvekkil</th>
                  <th className="px-3 py-2 text-right">Harcama</th>
                  <th className="px-3 py-2 text-right">Alınan</th>
                  <th className="px-3 py-2 text-right">Alacağımız</th>
                </tr>
              </thead>
              <tbody>
                {satirlar.map((s) => (
                  <tr key={s.dosya.id} className="border-b border-white/5">
                    <td className="whitespace-nowrap px-3 py-2">
                      <Link href={`/kokpit/dava-dosyalari/${s.dosya.id}`} className="font-medium text-white hover:underline">{dosyaEtiketiYaz(s.dosya)}</Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-white/70">{s.musteriAdi}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-white/80">{para.format(s.harcama)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-white/80">{para.format(s.alinan)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums text-[#f2b04c]">{para.format(s.net)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {[...musteriToplamlari.entries()].length > 1 &&
                  [...musteriToplamlari.entries()].map(([ad, m]) => (
                    <tr key={ad} className="text-white/60">
                      <td className="px-3 py-1.5" colSpan={2}>{ad} toplamı</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{para.format(m.harcama)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{para.format(m.alinan)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{para.format(m.net)}</td>
                    </tr>
                  ))}
                <tr className="font-semibold text-white">
                  <td className="px-3 py-2" colSpan={2}>Genel toplam ({satirlar.length} dosya)</td>
                  <td className="px-3 py-2 text-right tabular-nums">{para.format(toplam.harcama)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{para.format(toplam.alinan)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-[#f2b04c]">{para.format(toplam.net)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 text-xs text-white/40">
            Alacağımız = müvekkil borç hesapları (harcama, vekalet vb.) − müvekkilden alınan para. Eksi çıkarsa büro müvekkile borçludur (kullanılmamış avans).
            Birden çok müvekkili olan dosyada ilk müvekkil esas alınır. Raporu yazdırmak için tarayıcıdan yazdırın; bu sayfanın bağlantısı seçimi saklar.
          </p>
        </>
      )}
    </div>
  );
}

function Kutu({ ad, deger, vurgu }: { ad: string; deger: string; vurgu?: boolean }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-white/50">{ad}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${vurgu ? "text-[#f2b04c]" : "text-white"}`}>{deger}</p>
    </div>
  );
}
