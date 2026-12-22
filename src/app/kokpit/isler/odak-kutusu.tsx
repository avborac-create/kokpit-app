"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DURUMLAR, turBilgisi } from "./durum";
import { durumDegistir, odakDegistir } from "./actions";
import { IslemMenusu } from "@/modules/dava-dosyasi/components/ekonomi/islem-menusu";

export type OdakKarti = { id: string; baslik: string; durum: string; tur: string; vade: string; maddeToplam: number; maddeTamam: number; sorumluAd: string };

// Odak Kutusu: kullanicinin su an odaklandigi gorevler, kanban kartlari gibi yan yana.
export function OdakKutusu({ kartlar, bugun }: { kartlar: OdakKarti[]; bugun: string }) {
  const yonlendirici = useRouter();
  const [bekliyor, basla] = useTransition();
  return (
    <section aria-label="Odak kutusu" className={`mb-5 ${kartlar.length === 0 ? "max-md:hidden " : ""}overflow-hidden rounded-xl border border-[var(--glass-cizgi)] bg-[var(--yuzey)]`}>
      <h2 className="flex items-center gap-2 border-b border-[var(--glass-cizgi)] px-4 py-3 text-base font-semibold text-white">
        Odak kutum
        <span className="text-sm font-normal text-white/60">{kartlar.length}/5</span>
      </h2>
      {kartlar.length === 0 ? (
        <p className="px-4 py-3 text-sm text-white/60">Henüz odaklandığınız görev yok. Bir görevin ⋯ menüsünden “Odaklan” deyince buraya gelir.</p>
      ) : (
        <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
          {kartlar.map((k) => {
            const d = DURUMLAR.find((x) => x.anahtar === k.durum) ?? DURUMLAR[0];
            const gecikti = !!k.vade && k.durum !== "TAMAMLANDI" && k.vade < bugun;
            return (
              <div key={k.id} className="rounded-lg border border-[var(--glass-cizgi)] bg-white/[0.03] p-3">
                <div className="flex items-start gap-2">
                  <Link href={`/kokpit/isler?is=${k.id}`} scroll={false} className="min-w-0 flex-1 text-sm font-semibold text-white hover:underline">
                    {k.baslik}
                  </Link>
                  <IslemMenusu>
                    {DURUMLAR.filter((x) => x.anahtar !== k.durum).map((x) => (
                      <button key={x.anahtar} type="button" disabled={bekliyor} onClick={() => basla(async () => { await durumDegistir(k.id, x.anahtar); yonlendirici.refresh(); })}>
                        Durum: {x.ad}
                      </button>
                    ))}
                    <button type="button" disabled={bekliyor} onClick={() => basla(async () => { await odakDegistir(k.id); yonlendirici.refresh(); })}>
                      Odaktan çıkar
                    </button>
                  </IslemMenusu>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-white/60">
                  <span>{turBilgisi(k.tur).kisa}</span>
                  <span>{k.sorumluAd}</span>
                  {k.maddeToplam > 0 && <span>☑ {k.maddeTamam}/{k.maddeToplam}</span>}
                  {k.vade && <span className={gecikti ? "font-semibold text-[var(--danger)]" : ""}>{new Date(k.vade + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}</span>}
                </div>
                <div className="mt-3 inline-flex items-center gap-2 text-sm text-white/70">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: d.renk }} />
                  {d.ad}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
