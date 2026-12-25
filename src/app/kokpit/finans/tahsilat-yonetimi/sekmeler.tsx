import Link from "next/link";

const SEKMELER = [
  { k: "gelen", ad: "Gelen Paralar", yol: "/kokpit/finans/tahsilat-yonetimi" },
  { k: "tablo", ad: "Tahsilat Tablosu", yol: "/kokpit/finans/tahsilat-yonetimi/tablo" },
];

export function TahsilatSekmeleri({ secili }: { secili: "gelen" | "tablo" }) {
  return (
    <>
      <Link href="/kokpit/finans" className="text-xs text-white/50 hover:underline">
        ← Finans
      </Link>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-white">Tahsilat Yönetimi</h1>
      <nav aria-label="Tahsilat Yönetimi bölümleri" className="mb-4 flex gap-5 border-b border-white/10">
        {SEKMELER.map((s) => (
          <Link key={s.k} href={s.yol} aria-current={secili === s.k ? "page" : undefined} className={`-mb-px border-b-2 pb-2 text-sm ${secili === s.k ? "border-[var(--accent)] font-semibold text-white" : "border-transparent text-white/60 hover:text-white"}`}>
            {s.ad}
          </Link>
        ))}
      </nav>
    </>
  );
}
