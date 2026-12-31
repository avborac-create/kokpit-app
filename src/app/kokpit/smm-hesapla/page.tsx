import Link from "next/link";
import { Hesaplayici } from "./hesaplayici";
import { KayitliListe } from "./kayitli-liste";
import { smmHesaplariniGetir } from "./veri";

// Araçlar > SMM Hesapla: serbest meslek makbuzu tutarlarını hesaplar; hesaplar kaydedilir ve dosyaya özgülenebilir.
export default async function SmmHesaplaSayfasi({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const arsiv = s === "arsiv";
  const liste = await smmHesaplariniGetir({ arsivde: arsiv });
  return (
    <div className="flex max-w-3xl flex-col gap-4 pt-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">SMM Hesapla</h1>
        <p className="mt-1 text-sm text-white/55">Alacak kalemlerinden makbuza esas tutarı, KDV, stopaj, tevkifatı ve net vekalet ücretini hesaplar. Hesap kaydedilir, dosyaya bağlanabilir.</p>
      </div>
      {!arsiv && <div className="glass rounded-2xl p-4"><Hesaplayici /></div>}
      <div className="flex gap-1.5" role="tablist" aria-label="Kayıtlı hesaplar">
        {[["", "Kayıtlı hesaplar"], ["arsiv", "Arşiv"]].map(([k, ad]) => (
          <Link key={k} href={k ? `/kokpit/smm-hesapla?s=${k}` : "/kokpit/smm-hesapla"} role="tab" aria-selected={(k === "arsiv") === arsiv} className={`min-h-11 rounded-lg px-3.5 py-2.5 text-sm ${(k === "arsiv") === arsiv ? "bg-white/15 text-white" : "bg-white/[0.05] text-white/60 hover:text-white"}`}>{ad}</Link>
        ))}
      </div>
      <KayitliListe liste={liste} bos={arsiv ? "Arşivde hesap yok." : "Henüz kayıtlı hesap yok."} />
    </div>
  );
}
