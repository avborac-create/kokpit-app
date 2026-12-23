"use client";

import { useState } from "react";

// Elle yazılan tarih (gg.aa.yyyy) + yanında küçük takvim. Takvim açıkken de klavyeyle yazılabilir
// (tarayıcının kendi takvimi klavyeyi yuttuğu için bu alan onu kullanmaz). Forma yyyy-aa-gg gönderir.
const p2 = (n: number) => String(n).padStart(2, "0");
const isodanYazi = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

function yazidanIso(yazi: string): string {
  const t = yazi.trim();
  const m = /^(\d{1,2})[./\- ](\d{1,2})[./\- ](\d{4}|\d{2})$/.exec(t) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(t);
  if (!m) return "";
  const gun = +m[1], ay = +m[2], yil = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  const d = new Date(Date.UTC(yil, ay - 1, gun));
  return yil >= 1900 && d.getUTCMonth() === ay - 1 && d.getUTCDate() === gun ? `${yil}-${p2(ay)}-${p2(gun)}` : "";
}

const bugunIso = () => {
  const s = new Date();
  return `${s.getFullYear()}-${p2(s.getMonth() + 1)}-${p2(s.getDate())}`;
};
const AY_ADI = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });

export function TarihYaziAlani({ id, name, defaultValue = "" }: { id: string; name: string; defaultValue?: string }) {
  const [yazi, setYazi] = useState(() => isodanYazi(defaultValue));
  const [acik, setAcik] = useState(false);
  const [ay, setAy] = useState<string | null>(null); // takvimde elle gezilen ay (yyyy-aa)
  const iso = yazidanIso(yazi);
  const gosterilen = ay ?? (iso || bugunIso()).slice(0, 7);
  const [yil, ayNo] = gosterilen.split("-").map(Number);
  const ayKaydir = (n: number) => setAy(new Date(Date.UTC(yil, ayNo - 1 + n, 1)).toISOString().slice(0, 7));
  const bosluk = (new Date(Date.UTC(yil, ayNo - 1, 1)).getUTCDay() + 6) % 7;
  const gunSayisi = new Date(Date.UTC(yil, ayNo, 0)).getUTCDate();
  const sec = (deger: string) => {
    setYazi(isodanYazi(deger));
    setAy(null);
    setAcik(false);
  };

  return (
    <div onKeyDown={(e) => { if (e.key === "Escape") setAcik(false); }}>
      <input type="hidden" name={name} value={iso} />
      <div className="flex gap-1">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required
          placeholder="gg.aa.yyyy"
          value={yazi}
          ref={(el) => el?.setCustomValidity(yazi && !iso ? "Tarihi gg.aa.yyyy biçiminde yazın." : "")}
          onChange={(e) => { setYazi(e.target.value); setAy(null); }}
          onBlur={() => iso && setYazi(isodanYazi(iso))}
          onKeyDown={(e) => { if (/^[bt]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); sec(bugunIso()); } }}
          className="w-full min-w-0 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-base text-white"
        />
        <button type="button" onClick={() => setAcik((a) => !a)} aria-label="Takvim" aria-expanded={acik} className="shrink-0 rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10">📅</button>
      </div>
      {acik && (
        <div className="mt-1 w-64 rounded-xl border border-white/15 bg-[var(--background-2)] p-2 text-xs text-white">
          <div className="mb-1 flex items-center justify-between">
            <button type="button" aria-label="Önceki ay" onClick={() => ayKaydir(-1)} className="rounded px-2 py-0.5 hover:bg-white/10">‹</button>
            <b>{AY_ADI.format(new Date(Date.UTC(yil, ayNo - 1, 1)))}</b>
            <button type="button" aria-label="Sonraki ay" onClick={() => ayKaydir(1)} className="rounded px-2 py-0.5 hover:bg-white/10">›</button>
          </div>
          <div className="grid grid-cols-7 text-center">
            {["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pa"].map((g) => <span key={g} className="text-white/50">{g}</span>)}
            {Array.from({ length: bosluk }, (_, i) => <span key={`b${i}`} />)}
            {Array.from({ length: gunSayisi }, (_, i) => {
              const g = `${gosterilen}-${p2(i + 1)}`;
              return (
                <button key={g} type="button" onClick={() => sec(g)} className={`rounded py-1 hover:bg-white/10 ${g === iso ? "bg-[var(--accent)] font-bold text-black" : ""}`}>
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
