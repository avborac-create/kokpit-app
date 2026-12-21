"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { kumeLideriniBelirle } from "@/modules/dava-dosyasi/lib/kume-actions";

export type KumeUyesi = { id: string; no: string; ad: string };

// Dosya kartının sağ sütunundaki "Dosya Kümesi" kartı: lider kim, üyeler kim; üye adına tıklayınca o dosyanın kartına gidilir.
// Lider seçilmediyse uyarı + "Lider seç". Her değişiklikte "Geri al" çıkar; iz kümeye yazılır.
export function KumeKarti({
  grupId,
  grupAdi,
  liderId,
  ekonomiModu,
  uyeler,
  buDosyaId,
  gecmis,
}: {
  grupId: string;
  grupAdi: string;
  liderId: string | null;
  ekonomiModu: "KUME" | "MUNFERIT";
  uyeler: KumeUyesi[];
  buDosyaId: string;
  gecmis: { metin: string }[];
}) {
  const [bekliyor, basla] = useTransition();
  const [secimAcik, setSecimAcik] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [geriAl, setGeriAl] = useState<{ eskiId: string | null } | null>(null);

  const sirali = liderId ? [...uyeler.filter((u) => u.id === liderId), ...uyeler.filter((u) => u.id !== liderId)] : uyeler;

  function yap(dosyaId: string | null, geriAlma = false) {
    setHata(null);
    basla(async () => {
      const s = await kumeLideriniBelirle(grupId, dosyaId, geriAlma ? "Geri alındı" : undefined);
      if (!s.ok) return setHata(s.hata);
      setSecimAcik(false);
      setGeriAl(geriAlma ? null : { eskiId: s.eskiLiderId });
    });
  }

  return (
    <section aria-label="Dosya Kümesi" className="mb-3 rounded-xl border border-amber-400/40 bg-amber-400/[0.07] p-3 text-sm">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">Dosya Kümesi</h2>
        <Link href={`/kokpit/dava-dosyalari/gruplar/${grupId}`} className="text-xs text-[#6db8ff] hover:underline">
          Kümeyi aç →
        </Link>
      </div>
      <p className="mb-2 text-xs text-white/55">
        {grupAdi} · ekonomi: {ekonomiModu === "KUME" ? "küme bazında" : "münferit"}
      </p>

      {!liderId && (
        <div className="mb-2 rounded-lg border border-orange-400/50 bg-orange-400/10 p-2 text-xs text-orange-200">
          ⚠ Lider seçilmedi. Kümenin şu an gündemde tuttuğunuz dosyasını seçin.
          <button type="button" onClick={() => setSecimAcik(true)} className="ml-2 rounded-md bg-amber-400 px-2 py-0.5 font-semibold text-black">
            Lider seç
          </button>
        </div>
      )}

      <ul className="divide-y divide-white/10">
        {sirali.map((u) => {
          const lider = u.id === liderId;
          const bu = u.id === buDosyaId;
          return (
            <li key={u.id} className="flex items-center gap-2 py-1.5">
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${lider ? "bg-amber-400/20 text-amber-300" : "bg-sky-400/15 text-sky-300"}`}>
                {lider ? "★ Lider" : "Üye"}
              </span>
              <span className="min-w-0 flex-1">
                {bu ? (
                  <span className="font-semibold text-white">{u.no} · {u.ad} <span className="text-xs font-normal text-white/50">(bu dosya)</span></span>
                ) : (
                  <Link href={`/kokpit/dava-dosyalari/${u.id}`} className="text-white/90 hover:text-[#6db8ff] hover:underline">
                    {u.no} · {u.ad}
                  </Link>
                )}
              </span>
              {liderId && !lider && (
                <button type="button" disabled={bekliyor} onClick={() => yap(u.id)} className="shrink-0 rounded-md border border-white/15 px-2 py-0.5 text-xs text-white/80 hover:bg-white/10">
                  Lider yap
                </button>
              )}
              {secimAcik && !lider && !liderId && (
                <button type="button" disabled={bekliyor} onClick={() => yap(u.id)} className="shrink-0 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-semibold text-black">
                  Seç
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {geriAl && (
        <button type="button" disabled={bekliyor} onClick={() => yap(geriAl.eskiId, true)} className="mt-2 rounded-md border border-white/15 px-2 py-0.5 text-xs text-white/80 hover:bg-white/10">
          ↶ Geri al
        </button>
      )}
      {hata && <p className="mt-2 text-xs text-red-300">{hata}</p>}
      {gecmis.length > 0 && (
        <details className="mt-2 text-xs text-white/50">
          <summary className="cursor-pointer">Lider geçmişi</summary>
          {gecmis.map((g, i) => (
            <p key={i}>{g.metin}</p>
          ))}
        </details>
      )}
    </section>
  );
}
