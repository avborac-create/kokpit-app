"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { foyAc } from "./actions";
import { DUGME_ANA, GIRDI, useEylem } from "./ortak";

export function YeniFoy({ kisiler, bugunDonem, kendiId }: { kisiler: { id: string; ad: string }[]; bugunDonem: string; kendiId: string }) {
  const router = useRouter();
  const { bekliyor, hata, setHata } = useEylem();
  const [donem, setDonem] = useState(bugunDonem);
  const [kisi, setKisi] = useState(kendiId);
  const [etiket, setEtiket] = useState("");
  async function ac() {
    setHata("");
    const s = await foyAc(donem, kisi, etiket);
    if (s.hata) setHata(s.hata);
    else if (s.id) router.push(`/kokpit/masraf-foyu/${s.id}`);
  }
  return (
    <div className="glass mb-4 flex flex-wrap items-end gap-2 rounded-xl p-3">
      <label className="text-xs text-white/60">
        Dönem
        <input type="month" value={donem} onChange={(e) => setDonem(e.target.value)} className={`${GIRDI} mt-1 block`} />
      </label>
      {kisiler.length > 1 && (
        <label className="text-xs text-white/60">
          Masrafı yapan
          <select value={kisi} onChange={(e) => setKisi(e.target.value)} className={`${GIRDI} mt-1 block`}>
            {kisiler.map((k) => (
              <option key={k.id} value={k.id} className="bg-slate-900">
                {k.ad}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="text-xs text-white/60">
        Etiket (ops.)
        <input value={etiket} onChange={(e) => setEtiket(e.target.value)} placeholder="Part 2" className={`${GIRDI} mt-1 block w-24`} />
      </label>
      <button onClick={ac} disabled={bekliyor} className={DUGME_ANA}>
        Föy aç / git
      </button>
      {hata && <span className="text-xs text-red-300">{hata}</span>}
    </div>
  );
}
