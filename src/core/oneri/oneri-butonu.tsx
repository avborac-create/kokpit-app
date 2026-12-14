"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { oneriGonder } from "@/core/oneri/actions";
import { Dugme } from "@/core/ui/button";

type Asama = "kapali" | "seciliyor" | "yakalaniyor" | "onizleme" | "gonderiliyor" | "tamamlandi";

type Secim = { x: number; y: number; w: number; h: number };

export function OneriButonu() {
  const pathname = usePathname();
  const istemci = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [asama, setAsama] = useState<Asama>("kapali");
  const [secim, setSecim] = useState<Secim | null>(null);
  const [gorselVeri, setGorselVeri] = useState<string | null>(null);
  const baslangicRef = useRef<{ x: number; y: number } | null>(null);
  const katmanRef = useRef<HTMLDivElement>(null);
  const [oge, setOge] = useState("");
  const [tur, setTur] = useState("Yeni özellik");
  const [hata, setHata] = useState("");

  useEffect(() => {
    if (asama !== "seciliyor") return;
    function tusaBasildi(e: KeyboardEvent) {
      if (e.key === "Escape") sifirla();
    }
    window.addEventListener("keydown", tusaBasildi);
    return () => window.removeEventListener("keydown", tusaBasildi);
  }, [asama]);

  function sifirla() {
    setAsama("kapali");
    setSecim(null);
    setGorselVeri(null);
    setOge("");
    setHata("");
    baslangicRef.current = null;
  }

  function ogeAdi(x: number, y: number): string {
    // Katman gecici gizlenir; altindaki gercek ogenin adi okunur.
    const katman = katmanRef.current;
    if (katman) katman.style.pointerEvents = "none";
    let el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (katman) katman.style.pointerEvents = "";
    for (let i = 0; el && i < 6; i++, el = el.parentElement) {
      const ad = el.getAttribute("aria-label") || el.getAttribute("title") || el.id;
      const metin = (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (ad || (metin && el.children.length < 6)) return `${el.tagName.toLowerCase()} · ${ad || metin}`;
    }
    return "";
  }

  function mouseDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    baslangicRef.current = { x: e.clientX, y: e.clientY };
    setSecim({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  }

  function mouseMove(e: React.PointerEvent) {
    if (!baslangicRef.current) return;
    const bx = baslangicRef.current.x;
    const by = baslangicRef.current.y;
    setSecim({
      x: Math.min(bx, e.clientX),
      y: Math.min(by, e.clientY),
      w: Math.abs(e.clientX - bx),
      h: Math.abs(e.clientY - by),
    });
  }

  async function mouseUp() {
    let suAnkiSecim = secim;
    baslangicRef.current = null;
    if (!suAnkiSecim) return;

    // Tek dokunus = nokta: dokunulan yerin etrafindan 240x160'lik kesit alinir.
    const nokta = suAnkiSecim.w < 10 && suAnkiSecim.h < 10;
    setOge(ogeAdi(suAnkiSecim.x + (nokta ? 0 : suAnkiSecim.w / 2), suAnkiSecim.y + (nokta ? 0 : suAnkiSecim.h / 2)));
    if (nokta) {
      const W = Math.min(240, window.innerWidth);
      const H = Math.min(160, window.innerHeight);
      suAnkiSecim = { x: Math.max(0, suAnkiSecim.x - W / 2), y: Math.max(0, suAnkiSecim.y - H / 2), w: W, h: H };
    }

    setAsama("yakalaniyor");
    // Overlay'in DOM'dan kalkip repaint olmasi icin bir kare bekle - aksi
    // halde secim dikdortgeni de ekran goruntusune dahil olur.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    try {
      // html2canvas modern CSS renk fonksiyonlarini (oklab/oklch, Tailwind v4
      // varsayilan paleti) parse edemiyor. html-to-image DOM'u SVG
      // foreignObject icinde tarayiciya cizdirdigi icin bu sinirlamayi tasimaz.
      const { toCanvas } = await import("html-to-image");
      const tamSayfa = await toCanvas(document.body, {
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        pixelRatio: 1,
      });
      const kirpilmis = document.createElement("canvas");
      kirpilmis.width = suAnkiSecim.w;
      kirpilmis.height = suAnkiSecim.h;
      const ctx = kirpilmis.getContext("2d");
      if (!ctx) throw new Error("canvas context alinamadi");
      ctx.drawImage(
        tamSayfa,
        suAnkiSecim.x + window.scrollX,
        suAnkiSecim.y + window.scrollY,
        suAnkiSecim.w,
        suAnkiSecim.h,
        0,
        0,
        suAnkiSecim.w,
        suAnkiSecim.h,
      );
      setGorselVeri(kirpilmis.toDataURL("image/jpeg", 0.7));
    } catch (err) {
      console.error("Öneri Yolla: bölge yakalanamadı", err);
      setGorselVeri(null);
    }
    setAsama("onizleme");
  }

  async function gonderildi(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("sayfaYolu", pathname);
    fd.set("gorselVeri", gorselVeri ?? "");
    fd.set("tur", tur);
    fd.set("oge", oge);
    setAsama("gonderiliyor");
    const s = await oneriGonder(fd);
    if (s.hata) {
      setHata(s.hata);
      setAsama("onizleme");
      return;
    }
    setAsama("tamamlandi");
    setTimeout(() => sifirla(), 1800);
  }

  return (
    <>
      {istemci &&
        createPortal(
      <Dugme
        type="button"
        varyant="ikincil"
        aria-label="Öneri Yolla"
        title="Öneri Yolla"
        className="!fixed bottom-[max(env(safe-area-inset-bottom,0px),1rem)] right-4 z-40 !h-11 !w-11 !p-0 shadow-lg md:!h-auto md:!w-auto md:!px-4 md:!py-2"
        onClick={() => {
          // Sayfada acik kalmis native bir <select>/input odagi, tarayicinin
          // kendi acilir kutusunu (native popup) her zaman en ustte,
          // portal'in z-index'ini yok sayarak cizdirir. Odagi burada
          // kaldirarak boyle bir kutunun secim/onizleme katmaninin
          // uzerinde asili kalmasini onluyoruz.
          (document.activeElement as HTMLElement | null)?.blur();
          setAsama("seciliyor");
        }}
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] md:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></svg>
        <span className="hidden md:inline">Öneri Yolla</span>
      </Dugme>,
          document.body,
        )}

      {asama === "seciliyor" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] cursor-crosshair select-none touch-none"
            style={{ background: "rgba(11,13,18,0.15)" }}
            ref={katmanRef}
            onPointerDown={mouseDown}
            onPointerMove={mouseMove}
            onPointerUp={mouseUp}
          >
            <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-black/70 px-4 py-2 text-sm text-[#ffffff]">
              Bir noktaya dokunun ya da bölge sürükleyin — İptal için ESC
            </div>
            {secim && (
              <div
                className="pointer-events-none absolute border-2 border-[var(--accent)] bg-[var(--accent)]/10"
                style={{ left: secim.x, top: secim.y, width: secim.w, height: secim.h }}
              />
            )}
          </div>,
          document.body,
        )}

      {asama === "yakalaniyor" &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40">
            <p className="rounded-2xl border border-white/10 bg-[var(--background-2)] px-6 py-4 text-sm text-white">
              Görsel yakalanıyor…
            </p>
          </div>,
          document.body,
        )}

      {asama === "onizleme" &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[var(--background-2)] p-5">
              <p className="mb-3 text-base font-semibold text-white">Öneri</p>
              {gorselVeri && (
                <div className="mb-3">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-white/40">
                    📷 Seçtiğiniz bölgenin görüntüsü
                  </p>
                  <div className="rounded-lg border-2 border-dashed border-white/20 bg-black/30 p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={gorselVeri}
                      alt="Seçilen bölgenin durağan görüntüsü"
                      className="max-h-48 w-full rounded object-contain"
                    />
                  </div>
                </div>
              )}
              {oge && <p className="mb-2 text-xs text-white/50">Seçilen öğe: {oge}</p>}
              <div className="mb-2 flex flex-wrap gap-1.5">
                {["Hata", "Yeni özellik", "Görünüm", "Kolaylaştır"].map((t) => (
                  <button key={t} type="button" onClick={() => setTur(t)} className={`rounded-full border px-3 py-1 text-xs ${tur === t ? "border-[var(--accent)] bg-[var(--accent)]/20 text-white" : "border-white/20 text-white/60"}`}>
                    {t}
                  </button>
                ))}
              </div>
              {hata && <p className="mb-2 text-xs text-[#ff7a70]">{hata}</p>}
              <form onSubmit={gonderildi}>
                <textarea
                  name="metin"
                  required
                  rows={3}
                  autoFocus
                  placeholder="Burada ne olsun / ne değişsin?"
                  className="glass w-full rounded-xl px-3 py-2 text-sm text-white placeholder-white/35 outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/40"
                />
                <div className="mt-3 flex justify-end gap-2">
                  <Dugme type="button" varyant="ikincil" onClick={sifirla}>
                    İptal
                  </Dugme>
                  <Dugme type="submit">Gönder</Dugme>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {asama === "gonderiliyor" &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60">
            <p className="rounded-2xl border border-white/10 bg-[var(--background-2)] px-6 py-4 text-sm text-white">Gönderiliyor…</p>
          </div>,
          document.body,
        )}

      {asama === "tamamlandi" &&
        createPortal(
          <div className="fixed inset-x-0 bottom-6 z-[100] flex justify-center">
            <p className="rounded-full border border-white/10 bg-[var(--background-2)] px-5 py-2.5 text-sm text-white">
              ✓ Öneriniz iletildi · durumu “Önerilerim”de (/kokpit/onerilerim)
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
