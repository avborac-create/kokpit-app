"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { EvrakBirakmaAlani } from "@/modules/cmk-dosyalari/components/evrak-birakma-alani";
import { evrakSil, evrakYukle, type EvrakHedefi } from "@/modules/cmk-dosyalari/lib/evrak-actions";

const HARCAMA_BELGE_KLASORU = "Harcama Belgeleri";

// Harcama formunun yanındaki belge alanı: dekont/makbuz dosyanın evraklarına "Harcama Belgeleri" klasörüyle girer.
export function HarcamaBelgeleri({ dosyaId, hedef, belgeler }: { dosyaId: string; hedef: EvrakHedefi; belgeler: { id: string; ad: string; tarih: string }[] }) {
  const router = useRouter();
  const [sayi, setSayi] = useState(0);
  const [tur, setTur] = useState(0); // yuklemeden sonra secimi temizler
  const [hata, setHata] = useState<string | null>(null);
  const [bekliyor, basla] = useTransition();
  const calistir = (is: () => Promise<void>) =>
    basla(async () => {
      setHata(null);
      try {
        await is();
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
      }
    });

  return (
    <div className="glass h-fit rounded-2xl p-4">
      <h2 className="mb-2 text-base font-semibold text-white">Belge yükle</h2>
      <form
        key={tur}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          calistir(async () => {
            await evrakYukle(dosyaId, fd, hedef);
            setTur((t) => t + 1);
            setSayi(0);
          });
        }}
        className="flex flex-col gap-2"
      >
        <input type="hidden" name="klasor" value={HARCAMA_BELGE_KLASORU} />
        <EvrakBirakmaAlani name="dosya" onDegisti={setSayi} />
        <Dugme type="submit" boyut="kompakt" disabled={bekliyor || sayi === 0}>{bekliyor ? "Yükleniyor…" : "Yükle"}</Dugme>
      </form>
      {hata && <p role="alert" className="mt-2 text-sm text-[#ff7a70]">{hata}</p>}
      {belgeler.length > 0 && (
        <ul className="m-0 mt-3 list-none divide-y divide-white/10 p-0 text-sm">
          {belgeler.map((b) => (
            <li key={b.id} className="flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1 truncate text-white/85" title={b.ad}>{b.ad}</span>
              <span className="text-xs text-white/45">{b.tarih}</span>
              <button type="button" disabled={bekliyor} onClick={() => window.confirm(`"${b.ad}" silinsin mi?`) && calistir(() => evrakSil(dosyaId, b.id, hedef))} className="text-xs text-white/45 hover:text-[#ff7a70]">Sil</button>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/kokpit/dava-dosyalari/${dosyaId}?sekme=evrak`} className="mt-2 inline-block text-xs text-[var(--link)] hover:underline">Tüm evraklar →</Link>
    </div>
  );
}
