"use client";

import { useRouter } from "next/navigation";
import { foyAc } from "./actions";
import { donemAdi } from "./hesap";
import { DUGME, GIRDI, useEylem } from "./ortak";

export type Donem = { id: string; donem: string; etiket: string | null; verildi: boolean };

const sonraki = (donem: string) => {
  const [y, a] = donem.split("-").map(Number);
  return a === 12 ? `${y + 1}-01` : `${y}-${String(a + 1).padStart(2, "0")}`;
};

export function DonemSecici({ donemler, acikId, kisiId, bugunDonem, acabilir }: { donemler: Donem[]; acikId: string; kisiId: string; bugunDonem: string; acabilir: boolean }) {
  const router = useRouter();
  const { bekliyor, hata, setHata } = useEylem();
  const son = donemler.at(-1)?.donem;
  const yeniDonem = !son || son < bugunDonem ? bugunDonem : sonraki(son);

  async function yeni() {
    if (!window.confirm(`${donemAdi(yeniDonem)} föyü açılsın mı?`)) return;
    setHata("");
    const s = await foyAc(yeniDonem, kisiId);
    if (s.hata) setHata(s.hata);
    else if (s.id) router.push(`/kokpit/masraf-foyu/${s.id}`);
  }

  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      {donemler.length > 0 && (
        <select aria-label="Dönem" value={acikId} onChange={(e) => router.push(`/kokpit/masraf-foyu/${e.target.value}`)} className={`${GIRDI} font-semibold`}>
          {donemler.map((d) => (
            <option key={d.id} value={d.id} className="bg-slate-900">{donemAdi(d.donem, d.etiket)}{d.verildi ? " · verildi" : ""}</option>
          ))}
        </select>
      )}
      {acabilir && (
        <button onClick={yeni} disabled={bekliyor} className={DUGME}>+ {donemAdi(yeniDonem)} föyü aç</button>
      )}
      {hata && <span className="text-xs text-red-300">{hata}</span>}
    </div>
  );
}
