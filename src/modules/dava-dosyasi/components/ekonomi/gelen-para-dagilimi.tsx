import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import type { Kapsam, KapsamOzeti } from "@/modules/dava-dosyasi/lib/cari-sistem";

// GELEN PARALARIN DAĞILIMI — özetin ikinci türü: borç/alacak değil, paranın NEREYE ayrıldığı.
// Her hesapta kalan pay = mahsupla giren − o hesaptan mahsupla çıkan. Böylece önce Avans'a ayrılıp
// sonra Harcama'ya aktarılan para bir kez, son gittiği yerde (Harcama) sayılır.
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const yuvarla = (b: number) => Math.round(b * 100) / 100 + 0;

export async function GelenParaDagilimi({
  kapsam,
  ozet,
  hrefYaz,
}: {
  kapsam: Kapsam;
  ozet: KapsamOzeti;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
}) {
  const para = ozet.hesaplar.find((h) => h.paraHesabiMi && h.no < 200);
  const gelen = yuvarla(para?.alacak ?? 0);
  if (!para || gelen <= 0) return null;

  const kosul = {
    musteriId: kapsam.musteriId,
    ...(kapsam.dosyaId ? { dosyaId: kapsam.dosyaId } : { OR: [{ dosyaId: null }, { dosya: { ekonomiDisi: false } }] }),
  };
  const [mahsuplu, mahsupsuz] = await Promise.all([
    prisma.cariHareketi.groupBy({ by: ["hesapId", "yon"], where: { ...kosul, virmanId: { not: null } }, _sum: { tutar: true } }),
    prisma.cariHareketi.groupBy({ by: ["hesapId", "yon"], where: { ...kosul, virmanId: null }, _sum: { tutar: true } }),
  ]);
  const topla = (kume: typeof mahsuplu, hesapId: string, yon: string) =>
    Number(kume.find((x) => x.hesapId === hesapId && x.yon === yon)?._sum.tutar ?? 0);

  const paylar = ozet.hesaplar
    .filter((h) => !h.paraHesabiMi && h.grup !== "BORCLU")
    .map((h) => ({ ...h, pay: yuvarla(h.alacak - topla(mahsupsuz, h.hesapId, "ALACAK") - topla(mahsuplu, h.hesapId, "BORC")) }))
    .filter((h) => Math.abs(h.pay) > 0.001);
  const cikis = yuvarla(topla(mahsupsuz, para.hesapId, "BORC"));
  const bekleyen = yuvarla(para.bakiye);
  const diger = yuvarla(gelen - paylar.reduce((t, h) => t + h.pay, 0) - cikis - bekleyen);
  const yuzde = (t: number) => `%${Math.round((t / gelen) * 100)}`;

  const satir = (ad: string, tutar: number, href: string, renk = "text-white") => (
    <Link key={ad} href={href} className="flex items-baseline justify-between gap-3 py-1 text-white/85 hover:text-white">
      <span>{ad}</span>
      <span className="whitespace-nowrap tabular-nums">
        <span className="mr-3 text-[11px] text-white/40">{yuzde(tutar)}</span>
        <span className={renk}>{tl.format(tutar)}</span>
      </span>
    </Link>
  );
  const paraHref = hrefYaz({ alt: String(para.no) });

  return (
    <section aria-label="Gelen paraların dağılımı" className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Gelen paraların dağılımı</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-[#32d74b] md:text-2xl">{tl.format(gelen)}</p>
      <p className="text-sm text-white/75">
        {bekleyen > 0.001 ? `${tl.format(bekleyen)} henüz bir hesaba mahsup edilmedi` : "Tamamı hesaplara ayrıldı"}
      </p>

      <div className="mt-3 border-t border-white/10 pt-1.5 text-xs md:text-sm">
        {paylar.map((h) => satir(`${h.no} · ${h.ad}`, h.pay, hrefYaz({ alt: String(h.no) })))}
        {Math.abs(cikis) > 0.001 && satir("Para çıkışı (ödeme, iade vb.)", cikis, paraHref)}
        {Math.abs(diger) > 0.001 && satir("Diğer (dosyalar arası aktarım vb.)", diger, paraHref, "text-white/60")}
        {bekleyen > 0.001 && satir("Henüz ayrılmadı", bekleyen, paraHref, "text-[#ffb340]")}
        <p className="flex justify-between gap-3 border-t-2 border-white/20 pt-1.5 text-sm font-semibold text-white">
          <span>TOPLAM</span>
          <span className="tabular-nums">{tl.format(gelen)}</span>
        </p>
      </div>
      <p className="mt-2 text-[11px] text-white/40">Yanlış hesaba ayrıldıysa satıra tıklayıp ilgili mahsup kaydını düzeltin.</p>
    </section>
  );
}
