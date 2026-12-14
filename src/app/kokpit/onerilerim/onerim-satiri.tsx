"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { oneriDuzelt, oneriGeriCek } from "@/core/oneri/actions";
import { Dugme } from "@/core/ui/button";

export type OnerimKarti = {
  id: string;
  metin: string;
  sayfaYolu: string;
  tarih: string;
  geriCekildi: boolean;
  duzenlendi: boolean;
  durum: string;
  kilitli: boolean; // geliştirmeye alındıysa gönderen artık değiştiremez
};

export function OnerimSatiri({ o }: { o: OnerimKarti }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [duzenle, setDuzenle] = useState(false);
  const [metin, setMetin] = useState(o.metin);
  const [hata, setHata] = useState("");

  function calistir(is: () => Promise<{ hata?: string }>, bitince?: () => void) {
    setHata("");
    basla(async () => {
      const s = await is();
      if (s.hata) setHata(s.hata);
      else {
        bitince?.();
        router.refresh();
      }
    });
  }

  return (
    <div className={`glass rounded-2xl p-4 ${o.geriCekildi ? "opacity-60" : ""}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-white/50">
        <span>
          {o.sayfaYolu} · {new Date(o.tarih).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" })}
          {o.duzenlendi && " · düzeltildi"}
        </span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80">{o.durum}</span>
      </div>
      {duzenle ? (
        <textarea value={metin} onChange={(e) => setMetin(e.target.value)} rows={3} className="w-full rounded-md border border-white/20 bg-black/20 px-3 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]" />
      ) : (
        <p className="whitespace-pre-wrap text-sm text-white/85">{o.metin}</p>
      )}
      {!o.kilitli && (
        <div className="mt-3 flex flex-wrap gap-2">
          {duzenle ? (
            <>
              <Dugme type="button" disabled={bekliyor} onClick={() => calistir(() => oneriDuzelt(o.id, metin), () => setDuzenle(false))}>
                Kaydet
              </Dugme>
              <Dugme type="button" varyant="ikincil" onClick={() => { setDuzenle(false); setMetin(o.metin); }}>
                Vazgeç
              </Dugme>
            </>
          ) : o.geriCekildi ? (
            <Dugme type="button" varyant="ikincil" disabled={bekliyor} onClick={() => calistir(() => oneriGeriCek(o.id, false))}>
              Geri al (yeniden ilet)
            </Dugme>
          ) : (
            <>
              <Dugme type="button" varyant="ikincil" onClick={() => setDuzenle(true)}>
                Düzelt
              </Dugme>
              <Dugme type="button" varyant="ikincil" disabled={bekliyor} onClick={() => calistir(() => oneriGeriCek(o.id, true))}>
                Geri çek
              </Dugme>
            </>
          )}
        </div>
      )}
      {o.kilitli && <p className="mt-2 text-[11px] text-white/40">Geliştirmeye alındığı için değişiklik yalnız yönetici üzerinden yapılır.</p>}
      {hata && <p className="mt-2 text-xs text-[#ff7a70]">{hata}</p>}
    </div>
  );
}
