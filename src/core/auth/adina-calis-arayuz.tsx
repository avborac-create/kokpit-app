"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adinaCalisBaslat, adinaCalisBitir } from "./adina-calis-actions";
import { useUstCubukParca } from "@/core/ui/ust-cubuk-baglami";

// Yonetici icin: "Empati Yap" (eski adlari: Koltuk degistir, Kullanici gozuyle) secici. Ust cubukta ya da ayar cekmecesinde (satir).
export function AdinaCalisSecici({ kullanicilar, satir: satirIstegi = false }: { kullanicilar: { id: string; ad: string }[]; satir?: boolean }) {
  const { cekmece } = useUstCubukParca();
  const satir = satirIstegi || cekmece;
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();

  function sec(id: string) {
    setHata("");
    basla(async () => {
      const s = await adinaCalisBaslat(id);
      if (s.hata) setHata(s.hata);
      else {
        router.push("/kokpit/hizli-veri-girisi/para-trafigi");
        router.refresh();
      }
    });
  }

  return (
    <div className={satir ? "w-full" : "relative"}>
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-label="Empati Yap"
        className={satir ? "flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left text-sm text-white/90 hover:bg-white/10" : "glass inline-flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:bg-white/10 md:h-9 md:w-9"}
        title="Empati Yap: başka bir kullanıcının koltuğuna oturup onun gördüğünü görün"
      >
        <span aria-hidden="true">🪑</span>
        {satir && <span>Empati Yap</span>}
      </button>
      {acik && (
        <div className={satir ? "mt-1 max-h-56 overflow-y-auto rounded-lg border border-white/10 bg-black/20 p-1" : "absolute right-0 top-full z-50 mt-1 max-h-72 w-60 overflow-y-auto rounded-xl border border-white/15 bg-[#14243c] p-1 shadow-xl max-sm:fixed max-sm:inset-x-3 max-sm:top-20 max-sm:mt-0 max-sm:max-h-[70vh] max-sm:w-auto"}>
          <p className="px-2 py-1 text-xs text-white/50">Seçtiğiniz kişi gibi görürsünüz; yaptığınız işlemler onun adına kaydedilir.</p>
          {kullanicilar.map((u) => (
            <button key={u.id} type="button" disabled={bekliyor} onClick={() => sec(u.id)} className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-white/85 hover:bg-white/10 disabled:opacity-50">
              {u.ad}
            </button>
          ))}
          {hata && <p className="px-2 py-1 text-xs text-[#ff7a70]">{hata}</p>}
        </div>
      )}
    </div>
  );
}

// Gozuyle calisirken her sayfada gorunen uyari seridi.
export function AdinaCalisSeridi({ hedefAd, gercekAd }: { hedefAd: string; gercekAd: string }) {
  const [bekliyor, basla] = useTransition();
  return (
    <div className="fixed bottom-4 left-1/2 z-[60] flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-2xl border border-[#f2b04c]/60 bg-[#2a1f0a]/95 px-4 py-2 text-sm text-[#f2b04c] shadow-2xl">
      <span>
        🪑 <b>{hedefAd}</b> adına empati yapıyorsunuz <span className="text-[#f2b04c]/70">(işlemler onun adına kaydedilir; gerçek hesap: {gercekAd})</span>
      </span>
      <button
        type="button"
        disabled={bekliyor}
        onClick={() => basla(async () => { await adinaCalisBitir(); window.location.reload(); })}
        className="rounded-full bg-[#f2b04c] px-3 py-1 text-xs font-semibold text-[#2a1f0a] disabled:opacity-50"
      >
        Kendi hesabıma dön
      </button>
    </div>
  );
}
