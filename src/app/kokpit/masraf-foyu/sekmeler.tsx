"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { foyAc } from "./actions";
import { AY_ADLARI } from "./hesap";
import { useEylem } from "./ortak";

export type Sekme = { id: string; donem: string; etiket: string | null; verildi: boolean };

const kisaAd = (s: Sekme) => {
  const [y, a] = s.donem.split("-");
  return `${AY_ADLARI[Number(a) - 1]?.slice(0, 3) ?? a} ${y.slice(2)}${s.etiket ? ` · ${s.etiket}` : ""}`;
};
const sonraki = (donem: string) => {
  const [y, a] = donem.split("-").map(Number);
  return a === 12 ? `${y + 1}-01` : `${y}-${String(a + 1).padStart(2, "0")}`;
};

// Donemler tarayici sekmesi gibi: acik sekme altindaki foyle birlesir; "+" sonraki donemi acar.
export function Sekmeler({ sekmeler, acikId, kisiId, bugunDonem, acabilir }: { sekmeler: Sekme[]; acikId: string; kisiId: string | null; bugunDonem: string; acabilir: boolean }) {
  const router = useRouter();
  const { bekliyor, hata, setHata } = useEylem();
  const son = sekmeler.at(-1)?.donem;
  const yeniDonem = !sekmeler.some((s) => s.donem === bugunDonem) ? bugunDonem : sonraki(son ?? bugunDonem);
  const [yy, aa] = yeniDonem.split("-");
  const yeniAd = `${AY_ADLARI[Number(aa) - 1]} ${yy}`;

  async function yeni() {
    if (!window.confirm(`${yeniAd} föyü açılsın mı?`)) return;
    setHata("");
    const s = await foyAc(yeniDonem, kisiId ?? undefined);
    if (s.hata) setHata(s.hata);
    else if (s.id) router.push(`/kokpit/masraf-foyu/${s.id}`);
  }

  return (
    <>
      <nav className="flex items-end gap-0.5 overflow-x-auto px-1 pt-1" aria-label="Föy dönemleri">
        {sekmeler.map((s) => {
          const acik = s.id === acikId;
          return (
            <Link
              key={s.id}
              href={`/kokpit/masraf-foyu/${s.id}`}
              aria-current={acik ? "page" : undefined}
              ref={acik ? (e) => e?.scrollIntoView({ block: "nearest", inline: "center" }) : undefined}
              className={`shrink-0 whitespace-nowrap rounded-t-xl px-3.5 py-2 text-sm ${acik ? "bg-white/10 font-semibold text-white" : "text-white/50 hover:bg-white/5 hover:text-white/80"}`}
            >
              {kisaAd(s)}
              {s.verildi && <span className="ml-1 text-emerald-300" aria-label="verildi">✓</span>}
            </Link>
          );
        })}
        {acabilir && (
          <button onClick={yeni} disabled={bekliyor} className="shrink-0 rounded-t-xl px-3 py-2 text-sm text-white/60 hover:bg-white/5 hover:text-white" aria-label={`${yeniAd} föyü aç`} title={`${yeniAd} föyü aç`}>
            +
          </button>
        )}
      </nav>
      {hata && <p className="text-xs text-red-300">{hata}</p>}
    </>
  );
}
