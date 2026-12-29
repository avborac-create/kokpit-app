"use client";

import { useState } from "react";

// Birden fazla sıfat: yazıp Enter ya da virgülle eklenir (ör. anne, vasi); kayıt "anne + vasi" biçiminde tutulur.
export function SifatGirdisi({ name = "sifat" }: { name?: string }) {
  const [liste, setListe] = useState<string[]>([]);
  const [taslak, setTaslak] = useState("");

  function ekle() {
    const t = taslak.trim().replace(/\s*\+\s*/g, " ");
    if (t && !liste.includes(t)) setListe([...liste, t]);
    setTaslak("");
  }

  // Yazılıp eklenmemiş taslak da kaydedilir.
  const t = taslak.trim();
  const deger = [...liste, ...(t && !liste.includes(t) ? [t] : [])].join(" + ");

  return (
    <div className="alan-bmw flex min-w-0 flex-wrap items-center gap-1">
      {liste.map((s) => (
        <span key={s} className="flex items-center gap-1 rounded-md bg-[#4a3a1c] px-2 py-0.5 text-xs text-[#f0c97a]">
          {s}
          <button type="button" aria-label={`${s} sıfatını kaldır`} onClick={() => setListe(liste.filter((x) => x !== s))}>×</button>
        </span>
      ))}
      <input
        value={taslak}
        onChange={(e) => setTaslak(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); ekle(); }
        }}
        onBlur={ekle}
        placeholder={liste.length ? "Başka sıfat…" : "Sıfat (ör. anne, vasi; Enter ile çoğalt)"}
        className="min-w-[10rem] flex-1 bg-transparent text-white outline-none placeholder:text-white/35"
      />
      <input type="hidden" name={name} value={deger} />
    </div>
  );
}
