import Link from "next/link";
import { cizelgeleriGetir } from "./veri";
import { CizelgeTablosu } from "./cizelge-tablosu";
import { YeniCizelge } from "./yeni-cizelge";
import { bugun, pazartesiyeCek } from "./ortak";

const SEKMELER = [
  { k: "aktif", ad: "Çizelgelerim" },
  { k: "arsiv", ad: "Arşiv" },
] as const;

// Araçlar > Çizelgeler: haftalık sorumlu çizelgeleri (ör. ofis kedisi kum temizliği). Yatay yazdırılabilir.
export default async function CizelgelerSayfasi({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const sekme = SEKMELER.find((x) => x.k === s)?.k ?? "aktif";
  const liste = await cizelgeleriGetir({ arsivde: sekme === "arsiv" });
  return (
    <div className="flex max-w-5xl flex-col gap-4 pt-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">Çizelgeler</h1>
        <p className="mt-1 text-sm text-white/55">Haftalık sorumlu çizelgeleri: kim hangi hafta görevli, hangi gün yapıldı. Yatay sayfada yazdırılabilir.</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Çizelge türleri">
        {SEKMELER.map((x) => (
          <Link key={x.k} href={`/kokpit/cizelgeler?s=${x.k}`} role="tab" aria-selected={x.k === sekme} className={`min-h-11 rounded-lg px-3.5 py-2.5 text-sm ${x.k === sekme ? "bg-white/15 text-white" : "bg-white/[0.05] text-white/60 hover:text-white"}`}>{x.ad}</Link>
        ))}
      </div>
      {sekme === "aktif" && <YeniCizelge varsayilanTarih={pazartesiyeCek(bugun()) ?? bugun()} />}
      {liste.length === 0 && <p className="py-4 text-sm text-white/45">Bu bölümde çizelge yok.</p>}
      {liste.map((c) => (
        <details key={c.id} open={liste.length === 1} className="glass rounded-2xl p-4">
          <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-white">{c.ad}</summary>
          <div className="mt-3"><CizelgeTablosu cizelge={c} /></div>
        </details>
      ))}
    </div>
  );
}
