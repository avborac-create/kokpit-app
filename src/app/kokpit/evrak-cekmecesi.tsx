"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EvrakPaneli } from "@/modules/cmk-dosyalari/components/evrak-paneli";
import { DurusmaDokumaniPaneli } from "@/modules/durusma-dokumani/components/durusma-dokumani-paneli";
import { durusmaEvraklariGetir, type DurusmaEvrakVerisi } from "./durusma-evrak-actions";

// Takvimdeki duruşma satırından açılır: dosyaya gitmeden evraklar + önizleme. Esc ya da dışarı tıklayınca kapanır.
// Telefonda tam ekran, bilgisayarda sağdan geniş çekmece.
export function EvrakCekmecesi({ dosyaId, baslik, onKapat }: { dosyaId: string; baslik: string; onKapat: () => void }) {
  const [veri, setVeri] = useState<DurusmaEvrakVerisi | null>(null);
  const [hata, setHata] = useState("");
  const [sekme, setSekme] = useState<"evrak" | "dokuman">("evrak");

  useEffect(() => {
    let iptal = false;
    durusmaEvraklariGetir(dosyaId)
      .then((s) => {
        if (iptal) return;
        if ("hata" in s) setHata(s.hata);
        else setVeri(s);
      })
      .catch(() => !iptal && setHata("Evraklar yüklenemedi. Sayfayı yenileyip tekrar deneyin."));
    return () => {
      iptal = true;
    };
  }, [dosyaId]);

  useEffect(() => {
    const tus = (e: KeyboardEvent) => e.key === "Escape" && onKapat();
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [onKapat]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onMouseDown={(e) => e.target === e.currentTarget && onKapat()}>
      <aside
        role="dialog"
        aria-label="Duruşma dosyası evrakları"
        className="flex h-full w-full flex-col overflow-hidden border-l border-white/10 bg-[var(--background-2)] shadow-2xl lg:w-[min(1100px,88vw)]"
      >
        <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#e5373d]">Duruşma dosyası · evraklar</p>
            <p className="truncate text-sm font-medium text-white">{veri?.baslik ?? baslik}</p>
          </div>
          <Link
            href={`/kokpit/dava-dosyalari/${dosyaId}`}
            className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-sm text-[#6db8ff] hover:bg-white/10"
          >
            Dosyaya git →
          </Link>
          <button
            type="button"
            onClick={onKapat}
            aria-label="Kapat"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-white/70 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </header>
        <div className="flex gap-2 border-b border-white/10 px-3 py-2" role="tablist">
          {(["evrak", "dokuman"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={sekme === t}
              onClick={() => setSekme(t)}
              className={`min-h-10 rounded-full border px-4 text-sm font-medium ${sekme === t ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[#6db8ff]" : "border-white/15 text-white/60 hover:bg-white/[0.06]"}`}
            >
              {t === "evrak" ? "Evraklar" : "Duruşma dokümanı"}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {sekme === "dokuman" ? (
            <DurusmaDokumaniPaneli dosyaId={dosyaId} />
          ) : hata ? (
            <p className="p-4 text-sm text-red-300">{hata}</p>
          ) : !veri ? (
            <p className="p-4 text-sm text-white/50">Evraklar yükleniyor…</p>
          ) : veri.evraklar.length === 0 ? (
            <p className="p-4 text-sm text-white/50">Bu dosyada henüz evrak yok. “Dosyaya git” ile evrak ekleyebilirsiniz.</p>
          ) : (
            <EvrakPaneli dosyaId={dosyaId} evraklar={veri.evraklar} hedef={veri.hedef} ilkSeciliId={veri.sonEklenenId} />
          )}
        </div>
      </aside>
    </div>
  );
}
