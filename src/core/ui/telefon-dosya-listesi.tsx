"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

// Telefon dosya listesi (Yargı ve CMK ortak): her bilgi kendi satırında, madde işaretiyle,
// kesilmeden okunur. Satırda hangi bilgilerin görüneceğini kullanıcı seçer; seçim bu
// cihazın tarayıcısında saklanır, yalnız görünümü değiştirir (kayıtlı veriye dokunmaz).
// Düzeltme yolu: "Varsayılana dön". Müvekkil (satır başlığı) kapatılamaz.
export type TelefonAlan = { anahtar: string; etiket: string; varsayilan: boolean };
export type TelefonRozet = { metin: string; ton: "mavi" | "gri" | "kirmizi" };
export type TelefonDeger = { metin: string; rozetler?: TelefonRozet[] };
export type TelefonSatir = { id: string; href: string; baslik: string; vurgulu?: boolean; degerler: Record<string, TelefonDeger | null> };

const TON: Record<TelefonRozet["ton"], string> = {
  mavi: "bg-[var(--accent-soft)] text-[#6db8ff]",
  gri: "bg-white/[0.06] text-white/40",
  kirmizi: "bg-[var(--danger-soft)] text-[#ff7a70]",
};

const dinleyiciler = new Set<() => void>();
function abone(f: () => void) {
  dinleyiciler.add(f);
  return () => dinleyiciler.delete(f);
}
function oku(anahtar: string): string {
  try {
    return window.localStorage.getItem(anahtar) ?? "";
  } catch {
    return "";
  }
}
function yaz(anahtar: string, deger: string) {
  try {
    if (deger) window.localStorage.setItem(anahtar, deger);
    else window.localStorage.removeItem(anahtar);
  } catch {}
  dinleyiciler.forEach((f) => f());
}

export function TelefonDosyaListesi({
  depoAnahtari,
  alanlar,
  satirlar,
  bos,
}: {
  depoAnahtari: string;
  alanlar: TelefonAlan[];
  satirlar: TelefonSatir[];
  bos: string;
}) {
  const [acik, setAcik] = useState(false);
  const kayitli = useSyncExternalStore(
    abone,
    () => oku(depoAnahtari),
    () => "",
  );
  const secili = new Set(kayitli ? kayitli.split(",") : alanlar.filter((a) => a.varsayilan).map((a) => a.anahtar));

  function degistir(anahtar: string) {
    const yeni = new Set(secili);
    if (yeni.has(anahtar)) yeni.delete(anahtar);
    else yeni.add(anahtar);
    yaz(depoAnahtari, alanlar.filter((a) => yeni.has(a.anahtar)).map((a) => a.anahtar).join(",") || "-");
  }

  return (
    <div className="md:hidden">
      <div className="mb-1 flex justify-end">
        <button type="button" onClick={() => setAcik(true)} className="rounded-full bg-white/[0.06] px-4 py-2 text-sm text-white/80 active:bg-white/10">
          Satırda göster
        </button>
      </div>
      {satirlar.length === 0 ? (
        <p className="py-10 text-center text-sm text-white/50">{bos}</p>
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {satirlar.map((s) => (
            <li key={s.id}>
              <Link href={s.href} className={`block min-h-16 px-1 py-3 active:bg-white/[0.05] ${s.vurgulu ? "bg-[var(--accent-soft)]" : ""}`}>
                <Madde><span className="text-base font-medium text-white">{s.baslik}</span></Madde>
                {alanlar.filter((a) => secili.has(a.anahtar)).map((a) => {
                  const d = s.degerler[a.anahtar];
                  if (!d) return null;
                  return (
                    <Madde key={a.anahtar}>
                      <span className="text-sm text-white/65">
                        {d.metin}
                        {d.rozetler?.map((r) => (
                          <span key={r.metin} className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${TON[r.ton]}`}>{r.metin}</span>
                        ))}
                      </span>
                    </Madde>
                  );
                })}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {acik && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={() => setAcik(false)}>
          <div className="w-full rounded-t-3xl bg-[#26282c] p-4 pb-[max(env(safe-area-inset-bottom,0px),1rem)]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Satırda göster">
            <h3 className="mb-2 text-lg font-semibold text-white">Satırda göster</h3>
            <label className="flex min-h-12 items-center gap-3 border-t border-white/10 text-base text-white/50">
              <input type="checkbox" checked disabled className="h-6 w-6" /> Müvekkil (hep görünür)
            </label>
            {alanlar.map((a) => (
              <label key={a.anahtar} className="flex min-h-12 items-center gap-3 border-t border-white/10 text-base text-white">
                <input type="checkbox" checked={secili.has(a.anahtar)} onChange={() => degistir(a.anahtar)} className="h-6 w-6 accent-[#4a86e8]" />
                {a.etiket}
              </label>
            ))}
            <button type="button" onClick={() => yaz(depoAnahtari, "")} className="mt-2 h-12 w-full rounded-full bg-white/[0.06] text-base text-white/80">
              Varsayılana dön
            </button>
            <button type="button" onClick={() => setAcik(false)} className="mt-2 h-12 w-full rounded-full bg-[#4a86e8] text-base font-semibold text-white">
              Tamam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Madde({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative break-words pl-4 [overflow-wrap:anywhere]">
      <span aria-hidden="true" className="absolute left-1 text-white/35">•</span>
      {children}
    </div>
  );
}
