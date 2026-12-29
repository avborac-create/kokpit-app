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

const ilgiliIbaresi = (k: IlgiliKisiOzet) => `(${k.sifat?.trim() || "İlgili Kişi"})`;
const etiket = (k: IlgiliKisiOzet) => `${k.ad} ${ilgiliIbaresi(k)}`;

export function MuvekkilHucresi({ muvekkiller, ilgiliKisiler }: { muvekkiller: string[]; ilgiliKisiler: IlgiliKisiOzet[] }) {
  const gorunum = useIlgiliKisiGorunumu();
  const ad = muvekkiller.join(", ") || "—";
  // "Altında" görünümünde birden fazla ad (müvekkil ya da ilgili kişi) alt alta, aynı yazı boyutunda dizilir.
  // Madde işareti yalnız ilk satırdadır; diğer satırlar aynı hizadan başlar.
  if (gorunum === "A" && muvekkiller.length + ilgiliKisiler.length > 1) {
    const satirlar = [
      ...(muvekkiller.length > 0 ? muvekkiller : ["—"]).map((m) => ({ ad: m, ibare: null as string | null })),
      ...ilgiliKisiler.map((k) => ({ ad: k.ad, ibare: ilgiliIbaresi(k) })),
    ];
    const tumu = [...muvekkiller, ...ilgiliKisiler.map(etiket)].join("\n");
    return (
      <span className="block min-w-0" title={tumu}>
        {satirlar.map((s, i) => (
          <span key={i} className="flex min-w-0 items-baseline">
            <span aria-hidden className="w-3 shrink-0 text-white/25">{i === 0 ? "•" : ""}</span>
            <span className="truncate">{s.ad}</span>
            {s.ibare && <span className="ml-1 max-w-[50%] shrink-0 truncate text-xs text-white/55">{s.ibare}</span>}
          </span>
        ))}
      </span>
    );
  }
  if (gorunum === "KAPALI" || ilgiliKisiler.length === 0) return <>{ad}</>;
  if (gorunum === "A") {
    // Müvekkil kaydı olmayan, tek ilgili kişili dosya.
    return (
      <span className="block truncate" title={etiket(ilgiliKisiler[0])}>
        {ilgiliKisiler[0].ad} <span className="text-xs text-white/55">{ilgiliIbaresi(ilgiliKisiler[0])}</span>
      </span>
    );
  }
  const tumu = ilgiliKisiler.map(etiket).join("\n");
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
    ["A", "Altında"],
    ["B", "Yanında"],
    ["C", "Yalnız sayı"],
    ["KAPALI", "Gizle"],
  ];
  return (
    <div title="Müvekkil hanesinde ilgili kişilerin nasıl görüneceği (yalnız sizin ekranınız)">
      <p className="pb-1 text-xs font-semibold text-white/70">İlgili kişi (müvekkil hanesinde)</p>
      <div className="flex flex-wrap gap-1">
        {secenekler.map(([k, e]) => (
          <button
            key={k}
            type="button"
            onClick={() => yaz(k)}
            aria-pressed={gorunum === k}
            className={`rounded-full px-3 py-1 text-xs font-medium ${gorunum === k ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
