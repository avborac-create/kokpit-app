"use client";

import { useSyncExternalStore } from "react";

// "Müvekkil hanesinde ilgili kişi" görünümü: kişiye özel (tarayıcıda) tercih.
// A: altında küçük satır · B: yanında rozet · C: yalnız "+N ilgili" rozeti · Kapalı: gösterme.
// Varsayılana dön = "A". Kayıtlı veriye dokunulmaz; yalnız ekranda nasıl görüneceği değişir.
export type IlgiliKisiGorunumu = "A" | "B" | "C" | "KAPALI";
const ANAHTAR = "kokpit-dosyalar-ilgili-kisi-gorunumu";
const VARSAYILAN: IlgiliKisiGorunumu = "A";
const dinleyiciler = new Set<() => void>();

function oku(): IlgiliKisiGorunumu {
  try {
    const v = localStorage.getItem(ANAHTAR);
    if (v === "A" || v === "B" || v === "C" || v === "KAPALI") return v;
  } catch {
    // localStorage erisilemez - varsayilan
  }
  return VARSAYILAN;
}

function yaz(v: IlgiliKisiGorunumu) {
  try {
    if (v === VARSAYILAN) localStorage.removeItem(ANAHTAR);
    else localStorage.setItem(ANAHTAR, v);
  } catch {
    // sessizce yok say
  }
  dinleyiciler.forEach((d) => d());
}

function abone(d: () => void) {
  dinleyiciler.add(d);
  return () => dinleyiciler.delete(d);
}

export function useIlgiliKisiGorunumu(): IlgiliKisiGorunumu {
  return useSyncExternalStore(abone, oku, () => VARSAYILAN);
}

export type IlgiliKisiOzet = { ad: string; sifat: string | null };

function etiket(k: IlgiliKisiOzet) {
  return k.sifat?.trim() ? `${k.ad} · ${k.sifat.trim()}` : `${k.ad} · İlgili Kişi`;
}

export function MuvekkilHucresi({ muvekkiller, ilgiliKisiler }: { muvekkiller: string[]; ilgiliKisiler: IlgiliKisiOzet[] }) {
  const gorunum = useIlgiliKisiGorunumu();
  const ad = muvekkiller.join(", ") || "—";
  if (gorunum === "KAPALI" || ilgiliKisiler.length === 0) return <>{ad}</>;
  const tumu = ilgiliKisiler.map(etiket).join("\n");
  if (gorunum === "A") {
    // Birden fazla ad varsa her adın başına belli belirsiz bir madde işareti konur.
    const cok = muvekkiller.length + ilgiliKisiler.length > 1;
    const nokta = cok ? <span aria-hidden className="mr-1.5 text-white/25">•</span> : null;
    return (
      <span className="block min-w-0" title={tumu}>
        {(muvekkiller.length > 0 ? muvekkiller : ["—"]).map((m, i) => (
          <span key={`m${i}`} className="block truncate">{nokta}{m}</span>
        ))}
        {ilgiliKisiler.map((k, i) => (
          <span key={i} className="block truncate text-xs text-white/55">{nokta}{etiket(k)}</span>
        ))}
      </span>
    );
  }
  if (gorunum === "B") {
    return (
      <span className="flex min-w-0 items-center gap-1.5" title={tumu}>
        <span className="truncate">{ad}</span>
        <span className="max-w-[55%] shrink truncate rounded-full bg-white/10 px-1.5 text-xs text-white/70">
          {etiket(ilgiliKisiler[0])}
          {ilgiliKisiler.length > 1 ? ` +${ilgiliKisiler.length - 1}` : ""}
        </span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={tumu}>
      <span className="truncate">{ad}</span>
      <span className="shrink-0 rounded-full bg-white/10 px-1.5 text-xs text-white/70">+{ilgiliKisiler.length} ilgili</span>
    </span>
  );
}

export function IlgiliKisiGorunumSecici() {
  const gorunum = useIlgiliKisiGorunumu();
  const secenekler: [IlgiliKisiGorunumu, string][] = [
    ["A", "A · Altında"],
    ["B", "B · Yanında"],
    ["C", "C · +N"],
    ["KAPALI", "Gösterme"],
  ];
  return (
    <span className="flex items-center gap-1" title="Müvekkil hanesinde ilgili kişilerin nasıl görüneceği (yalnız sizin ekranınız)">
      <span className="text-white/50">İlgili kişi:</span>
      {secenekler.map(([k, e]) => (
        <button
          key={k}
          type="button"
          onClick={() => yaz(k)}
          aria-pressed={gorunum === k}
          className={`rounded-full px-2.5 py-1 ${gorunum === k ? "bg-[#3b6cf6] text-white" : "text-white/60 hover:bg-white/10 hover:text-white"}`}
        >
          {e}
        </button>
      ))}
      {gorunum !== "A" && (
        <button type="button" onClick={() => yaz("A")} className="rounded-full px-2 py-1 text-[var(--link)] hover:bg-white/10">
          Varsayılana dön
        </button>
      )}
    </span>
  );
}
