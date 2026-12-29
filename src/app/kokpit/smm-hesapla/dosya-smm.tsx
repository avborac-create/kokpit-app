import { Hesaplayici } from "./hesaplayici";
import { KayitliListe } from "./kayitli-liste";
import { smmHesaplariniGetir } from "./veri";

// Dosya kartındaki "SMM Hesapları" sekmesi: bu dosyaya özgülenmiş SMM hesapları + yeni hesap.
export async function DosyaSmm({ dosyaId, dosyaAd }: { dosyaId: string; dosyaAd: string }) {
  const liste = await smmHesaplariniGetir({ dosyaId });
  const sabit = { id: dosyaId, ad: dosyaAd };
  return (
    <div className="glass flex max-w-3xl flex-col gap-4 rounded-2xl p-5">
      <div>
        <h2 className="text-base font-semibold text-white">SMM Hesapları</h2>
        <p className="mt-1 text-sm text-white/55">Bu dosyaya özgü SMM hesapları. Yanlış hesap düzeltilir ya da “Arşive al” ile kaldırılır, silinmez.</p>
      </div>
      <Hesaplayici sabitDosya={sabit} />
      <KayitliListe liste={liste} bos="Bu dosyaya bağlı kayıtlı hesap yok." sabitDosya={sabit} />
    </div>
  );
}
