"use client";

import { useEffect, useState, type ReactNode } from "react";

const ANAHTAR = "dosyaBilgileriAcik";

// Dosya kartının sağındaki daraltılabilir "Dosya bilgileri" paneli (masaüstü) ve telefonda alttan açılan çekmece.
// Panel yalnızca görünümdür: dosya verisine dokunmaz. Tercih bu cihazda saklanır; Dosya Ekonomisi sekmesi
// kendi sol menüsünü taşıdığı için orada panel varsayılan olarak kapalı başlar.
export function DosyaBilgileriKabugu({ panel, varsayilanAcik, children }: { panel: ReactNode; varsayilanAcik: boolean; children: ReactNode }) {
  const [acik, setAcik] = useState(varsayilanAcik);
  const [cekmece, setCekmece] = useState(false);

  useEffect(() => {
    try {
      const k = localStorage.getItem(`${ANAHTAR}:${varsayilanAcik ? "a" : "k"}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (k !== null) setAcik(k === "1");
    } catch {}
  }, [varsayilanAcik]);

  // Geniş ekranda panel açıkken üstteki başlık şeridi taraf satırlarını göstermez (aynı bilgi panelde); CSS bu işareti kullanır.
  useEffect(() => {
    document.documentElement.dataset.dosyaPanel = acik ? "acik" : "kapali";
    return () => {
      delete document.documentElement.dataset.dosyaPanel;
    };
  }, [acik]);

  const degistir = (v: boolean) => {
    setAcik(v);
    try {
      localStorage.setItem(`${ANAHTAR}:${varsayilanAcik ? "a" : "k"}`, v ? "1" : "0");
    } catch {}
  };

  return (
    <div className={acik ? "xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start xl:gap-4" : ""}>
      <div className="min-w-0">{children}</div>

      {/* Masaüstü: sağ panel */}
      {acik ? (
        <aside aria-label="Dosya bilgileri" className="glass sticky top-14 hidden rounded-2xl p-3 xl:block">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Dosya bilgileri</h2>
            <button type="button" onClick={() => degistir(false)} aria-label="Dosya bilgileri panelini daralt" className="rounded-md px-2 py-0.5 text-xs text-white/60 hover:bg-white/10 hover:text-white">
              Daralt ›
            </button>
          </div>
          {panel}
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => degistir(true)}
          className="fixed right-0 top-1/3 z-30 hidden rounded-l-lg border border-r-0 border-white/15 bg-[#2d3541] px-1.5 py-3 text-xs text-white/80 hover:text-white xl:block [writing-mode:vertical-rl]"
        >
          ‹ Dosya bilgileri
        </button>
      )}

      {/* Telefon ve dar ekran: yüzen düğme + alttan çekmece */}
      <button
        type="button"
        onClick={() => setCekmece(true)}
        aria-label="Dosya bilgilerini aç"
        className="fixed bottom-4 right-4 z-30 flex h-11 items-center gap-1.5 rounded-full border border-white/20 bg-[#2d3541] px-4 text-sm font-medium text-white shadow-lg xl:hidden"
      >
        <span aria-hidden>ℹ</span> Dosya bilgileri
      </button>
      {cekmece && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 xl:hidden" onClick={() => setCekmece(false)}>
          <div role="dialog" aria-label="Dosya bilgileri" onClick={(e) => e.stopPropagation()} className="glass-strong max-h-[75vh] w-full overflow-y-auto rounded-t-2xl p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Dosya bilgileri</h2>
              <button type="button" onClick={() => setCekmece(false)} className="rounded-md px-2 py-1 text-sm text-white/70 hover:bg-white/10">
                Kapat ✕
              </button>
            </div>
            {panel}
          </div>
        </div>
      )}
    </div>
  );
}
