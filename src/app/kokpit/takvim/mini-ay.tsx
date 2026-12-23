"use client";

import { AY_ADLARI, GUN_ADLARI, ayBasi, ayEkle, gunEkle, haftaBasi } from "./tipler";

// Küçük ay takvimi (Notion Takvim gibi): güne dokununca asıl takvim o güne gider.
// İçinde kayıt olan günlerin altında küçük nokta, bugün mavi daire, seçili hafta hafif zeminli.
// Yalnız gezinme/görünüm; kayıtlara dokunmaz.
export function MiniAy({
  imlec,
  bugun,
  doluGunler,
  secili,
  onSec,
  onAyDegis,
}: {
  imlec: string;
  bugun: string;
  doluGunler: Set<string>;
  secili: string;
  onSec: (gun: string) => void;
  onAyDegis: (yeniImlec: string) => void;
}) {
  const ay = ayBasi(imlec);
  const ilk = haftaBasi(ay);
  const gunler = Array.from({ length: 42 }, (_, i) => gunEkle(ilk, i));
  const ayNo = Number(ay.slice(5, 7));
  const haftaSonu = gunEkle(haftaBasi(secili), 6);
  const haftaBas = haftaBasi(secili);
  return (
    <div aria-label="Küçük ay takvimi">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium text-white">
          {AY_ADLARI[ayNo - 1]} {ay.slice(0, 4)}
        </span>
        <span className="flex gap-1">
          <button type="button" onClick={() => onAyDegis(ayEkle(imlec, -1))} aria-label="Önceki ay" className="h-8 w-8 rounded-full text-white/70 hover:bg-white/10">
            ‹
          </button>
          <button type="button" onClick={() => onAyDegis(ayEkle(imlec, 1))} aria-label="Sonraki ay" className="h-8 w-8 rounded-full text-white/70 hover:bg-white/10">
            ›
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-white/50">
        {GUN_ADLARI.map((g) => (
          <span key={g}>{g.slice(0, 2)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center text-sm">
        {gunler.map((g) => {
          const buAy = Number(g.slice(5, 7)) === ayNo;
          const bugunMu = g === bugun;
          const haftada = g >= haftaBas && g <= haftaSonu;
          return (
            <button
              key={g}
              type="button"
              onClick={() => onSec(g)}
              aria-label={g}
              aria-current={bugunMu ? "date" : undefined}
              className={`relative mx-auto my-px flex h-8 w-8 items-center justify-center rounded-full ${bugunMu ? "bg-[var(--accent)] font-semibold text-white" : haftada ? "bg-white/[0.08]" : "hover:bg-white/10"} ${buAy ? "text-white" : "text-white/35"}`}
            >
              {Number(g.slice(8))}
              {doluGunler.has(g) && !bugunMu && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[var(--link)]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
