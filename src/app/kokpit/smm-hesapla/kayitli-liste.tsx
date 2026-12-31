import Link from "next/link";
import { Hesaplayici, KayitIslemleri } from "./hesaplayici";
import { tl } from "./hesap";
import type { KayitliSmm } from "./veri";

// Kaydedilmiş SMM hesapları: açılır, yerinde düzeltilir, dosyaya bağlanır ya da arşive alınır (silinmez).
export function KayitliListe({ liste, bos, sabitDosya }: { liste: KayitliSmm[]; bos: string; sabitDosya?: { id: string; ad: string } }) {
  if (liste.length === 0) return <p className="py-2 text-sm text-white/45">{bos}</p>;
  return (
    <div className="flex flex-col gap-2">
      {liste.map((x) => (
        <details key={x.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-semibold text-white">
            <span>{x.ad}{x.dosyaId && !sabitDosya && <Link className="ml-2 text-xs font-normal text-white/55 underline" href={`/kokpit/dava-dosyalari/${x.dosyaId}?sekme=smm`}>{x.dosyaAd}</Link>}</span>
            <span className="whitespace-nowrap text-xs font-normal text-white/60">Net {tl(x.sonuc.net)} · Makbuz {tl(x.sonuc.makbuzaEsas)}</span>
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            <p className="text-xs text-white/45">Son işlem: {x.iz}</p>
            <Hesaplayici kayit={x} sabitDosya={sabitDosya} />
            <KayitIslemleri kayit={x} />
          </div>
        </details>
      ))}
    </div>
  );
}
