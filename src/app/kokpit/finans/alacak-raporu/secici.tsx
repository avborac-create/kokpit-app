"use client";

import { useMemo, useState } from "react";

export type SeciciDosya = { id: string; etiket: string; konu: string; muvekkil: string };

// Elle dosya seçimi: arama kutusu + onay kutuları. Form GET ile gönderilir (?d=...&d=...),
// böylece rapor bağlantısı kaydedilip paylaşılabilir; seçimi değiştirmek bir tıkla geri alınır.
export function DosyaSecici({ dosyalar, secili }: { dosyalar: SeciciDosya[]; secili: string[] }) {
  const [sorgu, setSorgu] = useState("");
  const [isaretli, setIsaretli] = useState<Set<string>>(new Set(secili));

  const gorunen = useMemo(() => {
    const q = sorgu.trim().toLocaleLowerCase("tr");
    const liste = q
      ? dosyalar.filter((d) => `${d.etiket} ${d.konu} ${d.muvekkil}`.toLocaleLowerCase("tr").includes(q))
      : dosyalar;
    return liste.slice(0, 200);
  }, [dosyalar, sorgu]);

  const degistir = (id: string) =>
    setIsaretli((onceki) => {
      const yeni = new Set(onceki);
      if (yeni.has(id)) yeni.delete(id);
      else yeni.add(id);
      return yeni;
    });

  return (
    <form method="get" className="glass mb-6 rounded-2xl p-4">
      {[...isaretli].map((id) => (
        <input key={id} type="hidden" name="d" value={id} />
      ))}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={sorgu}
          onChange={(e) => setSorgu(e.target.value)}
          placeholder="Dosya no, konu ya da müvekkil ara…"
          className="w-full max-w-sm rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/35"
        />
        <span className="text-sm text-white/60">{isaretli.size} dosya seçili</span>
        {isaretli.size > 0 && (
          <button type="button" onClick={() => setIsaretli(new Set())} className="text-sm text-[#6db8ff] hover:underline">
            Seçimi temizle
          </button>
        )}
        <button type="submit" disabled={isaretli.size === 0} className="ml-auto rounded-lg bg-[#6db8ff] px-4 py-2 text-sm font-medium text-black disabled:opacity-40">
          Raporu göster
        </button>
      </div>
      <ul className="max-h-72 divide-y divide-white/10 overflow-y-auto rounded-lg border border-white/10">
        {gorunen.map((d) => (
          <li key={d.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-white/[0.05]">
              <input type="checkbox" checked={isaretli.has(d.id)} onChange={() => degistir(d.id)} />
              <span className="whitespace-nowrap font-medium text-white">{d.etiket}</span>
              <span className="min-w-0 flex-1 truncate text-white/55">{d.konu}</span>
              <span className="whitespace-nowrap text-white/45">{d.muvekkil}</span>
            </label>
          </li>
        ))}
        {gorunen.length === 0 && <li className="px-3 py-3 text-sm text-white/40">Eşleşen dosya yok.</li>}
      </ul>
      <p className="mt-2 text-xs text-white/40">Listede en fazla 200 dosya görünür; aramayı daraltın. Seçtikleriniz arama değişse de korunur.</p>
    </form>
  );
}
