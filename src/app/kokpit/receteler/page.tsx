import Link from "next/link";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { sablonlariHazirla } from "./actions";
import { receteleriGetir } from "./veri";
import { RecetePaneli } from "./recete-paneli";
import { receteIlerleme } from "./ilerleme";
import { YeniRecete } from "./yeni-recete";

const SEKMELER = [
  { k: "serbest", ad: "Serbest" },
  { k: "dosya", ad: "Dosyaya bağlı" },
  { k: "sablon", ad: "Şablonlar" },
  { k: "arsiv", ad: "Arşiv" },
] as const;

// Araclar > Receteler: isaretlenebilir kontrol listeleri. Serbest (dosyasiz), dosyaya bagli ve sablonlar.
export default async function ReceteSayfasi({ searchParams }: { searchParams: Promise<{ s?: string; r?: string }> }) {
  const { s, r } = await searchParams;
  const sekme = SEKMELER.find((x) => x.k === s)?.k ?? "serbest";
  const kullanici = await mevcutKullanici();
  await sablonlariHazirla();
  const sablonlar = await receteleriGetir({ sablonMu: true });
  const liste =
    sekme === "sablon" ? sablonlar
    : sekme === "arsiv" ? await receteleriGetir({ sablonMu: false, arsivde: true })
    : sekme === "dosya" ? (await receteleriGetir({ sablonMu: false })).filter((x) => x.dosyaId)
    : await receteleriGetir({ sablonMu: false, dosyasiz: true });
  const yoneticiMi = !!kullanici && silebilirMi(kullanici.rol);

  return (
    <div className="flex max-w-3xl flex-col gap-4 pt-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">Reçeteler</h1>
        <p className="mt-1 text-sm text-white/55">İşin her adımının atlanmadan yapılması için işaretlenebilir kontrol listeleri. Dosyaya bağlı reçeteler dosya kartında da görünür.</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Reçete türleri">
        {SEKMELER.map((x) => (
          <Link key={x.k} href={`/kokpit/receteler?s=${x.k}`} role="tab" aria-selected={x.k === sekme} className={`min-h-11 rounded-lg px-3.5 py-2.5 text-sm ${x.k === sekme ? "bg-white/15 text-white" : "bg-white/[0.05] text-white/60 hover:text-white"}`}>
            {x.ad}
          </Link>
        ))}
      </div>
      {sekme === "serbest" && <YeniRecete sablonlar={sablonlar.map((x) => ({ id: x.id, ad: x.ad }))} />}
      {liste.length === 0 && <p className="py-4 text-sm text-white/45">Bu bölümde reçete yok.</p>}
      {liste.map((x) => {
        const { tamam, toplam } = receteIlerleme(x.maddeler);
        return (
          <details key={x.id} open={x.id === r || (liste.length === 1)} className="glass rounded-2xl p-4">
            <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 text-base font-semibold text-white">
              <span>{x.ad}{x.dosyaAd && <span className="ml-2 text-xs font-normal text-white/50">{x.dosyaId ? <Link className="underline" href={`/kokpit/dava-dosyalari/${x.dosyaId}?sekme=receteler`}>{x.dosyaAd}</Link> : null}</span>}</span>
              {!x.sablonMu && <span className="text-xs font-normal text-white/55">{tamam}/{toplam}</span>}
            </summary>
            <div className="mt-3"><RecetePaneli recete={x} yoneticiMi={yoneticiMi} /></div>
          </details>
        );
      })}
    </div>
  );
}
