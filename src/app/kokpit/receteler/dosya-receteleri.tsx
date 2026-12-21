import { receteleriGetir } from "./veri";
import { RecetePaneli } from "./recete-paneli";
import { receteIlerleme } from "./ilerleme";
import { YeniRecete } from "./yeni-recete";
import { sablonlariHazirla } from "./actions";

// Dosya kartındaki "Reçeteler" sekmesi: bu dosyaya bağlı reçeteler + şablondan oluşturma.
export async function DosyaReceteleri({ dosyaId, yoneticiMi }: { dosyaId: string; yoneticiMi: boolean }) {
  await sablonlariHazirla();
  const [sablonlar, receteler] = await Promise.all([receteleriGetir({ sablonMu: true }), receteleriGetir({ dosyaId, sablonMu: false })]);
  return (
    <div className="glass flex max-w-3xl flex-col gap-4 rounded-2xl p-5">
      <div>
        <h2 className="text-base font-semibold text-white">Dosya Reçeteleri</h2>
        <p className="mt-1 text-sm text-white/55">Bu dosyaya özel kontrol listeleri. Yanlış açılan reçete “Arşive al” ile kaldırılır, silinmez.</p>
      </div>
      <YeniRecete sablonlar={sablonlar.map((x) => ({ id: x.id, ad: x.ad }))} dosyaId={dosyaId} />
      {receteler.length === 0 && <p className="text-sm text-white/45">Bu dosyaya bağlı reçete yok.</p>}
      {receteler.map((x) => {
        const { tamam, toplam } = receteIlerleme(x.maddeler);
        return (
          <details key={x.id} open={receteler.length === 1} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-white"><span>{x.ad}</span><span className="text-xs font-normal text-white/55">{tamam}/{toplam}</span></summary>
            <div className="mt-3"><RecetePaneli recete={x} yoneticiMi={yoneticiMi} /></div>
          </details>
        );
      })}
    </div>
  );
}
