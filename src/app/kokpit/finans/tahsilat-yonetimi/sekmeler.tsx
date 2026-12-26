import Link from "next/link";

const SEKMELER = [
  { k: "tablo", ad: "Genel", yol: "/kokpit/finans/tahsilat-yonetimi/tablo" },
  { k: "sigorta", ad: "Sigorta", yol: "/kokpit/finans/tahsilat-yonetimi/sigorta" },
  { k: "gelen", ad: "Gelen Paralar (banka listesi)", yol: "/kokpit/finans/tahsilat-yonetimi" },
] as const;

export function TahsilatSekmeleri({ secili }: { secili: (typeof SEKMELER)[number]["k"] }) {
  return (
    <>
      <Link href="/kokpit/finans" className="text-xs text-white/50 hover:underline">
        ← Finans
      </Link>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-white">Tahsilat Tablosu</h1>
      <nav aria-label="Tahsilat Tablosu bölümleri" className="mb-4 flex flex-wrap gap-x-5 gap-y-1 border-b border-white/10">
        {SEKMELER.map((s) => (
          <Link key={s.k} href={s.yol} aria-current={secili === s.k ? "page" : undefined} className={`-mb-px border-b-2 pb-2 text-sm ${secili === s.k ? "border-[var(--accent)] font-semibold text-white" : "border-transparent text-white/60 hover:text-white"}`}>
            {s.ad}
          </Link>
        ))}
      </nav>
    </>
  );
}
