"use client";

import { useState, useTransition } from "react";
import { ASAMA_RENKLERI } from "@/modules/dava-dosyasi/lib/asama-rengi";
import { asamaRengiYaz } from "@/modules/dava-dosyasi/lib/asama-rengi-actions";

// Yönetici için "🎨 Aşama renkleri": her aşamaya ayrı renk atanır; renk seçimi kullanıcıya bırakılmıştır (varsayılan: renksiz).
export function AsamaRenkAyari({ asamalar, renkler }: { asamalar: { kod: string; etiket: string }[]; renkler: Record<string, string> }) {
  const [acik, setAcik] = useState(false);
  const [bekle, basla] = useTransition();
  const [mesaj, setMesaj] = useState<{ yazi: string; geri?: () => void } | null>(null);

  const sec = (kod: string, renk: string | null) =>
    basla(async () => {
      const s = await asamaRengiYaz(kod, renk);
      if (!s.ok) return setMesaj({ yazi: s.hata });
      setMesaj({ yazi: "Aşama rengi kaydedildi (tüm kullanıcılar için).", geri: () => sec(kod, s.onceki) });
    });

  return (
    <div className="mb-3 text-xs">
      <button type="button" onClick={() => setAcik((v) => !v)} className="rounded-lg border border-white/15 px-2.5 py-1 text-white/70 hover:bg-white/10">
        🎨 Aşama renkleri {acik ? "▴" : "▾"}
      </button>
      {acik && (
        <div className="mt-2 flex flex-col gap-2 rounded-xl border border-white/15 bg-black/20 p-3">
          <p className="text-white/55">Her aşama için bir renk seçin. Yalnız görünüm değişir; dosya verisi aynı kalır. “Varsayılan” rengi kaldırır.</p>
          {asamalar.map((a) => (
            <div key={a.kod} className="flex flex-wrap items-center gap-2">
              <span className="min-w-[8rem] text-white/80">{a.etiket}</span>
              {ASAMA_RENKLERI.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={bekle}
                  aria-label={`${a.etiket} aşaması için renk`}
                  onClick={() => sec(a.kod, r)}
                  style={{ backgroundColor: r, borderColor: renkler[a.kod] === r ? "#fff" : "transparent" }}
                  className="h-7 w-7 rounded-full border-2"
                />
              ))}
              <button type="button" disabled={bekle || !renkler[a.kod]} onClick={() => sec(a.kod, null)} className="rounded-md border border-white/15 px-2 py-1 disabled:opacity-30">
                Varsayılan
              </button>
            </div>
          ))}
          {mesaj && (
            <p role="status" className="flex items-center gap-2 text-white/80">
              {mesaj.yazi}
              {mesaj.geri && (
                <button type="button" onClick={() => { const g = mesaj.geri!; setMesaj(null); g(); }} className="rounded-md border border-white/20 px-2 py-0.5 hover:bg-white/10">
                  ↶ Geri al
                </button>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
