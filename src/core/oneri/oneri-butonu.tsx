"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { oneriGonder } from "@/core/oneri/actions";
import { Dugme } from "@/core/ui/button";
import { useUstCubukParca } from "@/core/ui/ust-cubuk-baglami";

type Asama = "kapali" | "yakalaniyor" | "isaretleme" | "form" | "gonderiliyor" | "tamamlandi";

// Secim, ekran goruntusunun (gorunur alan) yuzdesi olarak tutulur: cozunurluge bagli degildir.
type Secim = { x: number; y: number; w: number; h: number };

type KonusmaTanima = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function konusmaTanimaOlustur(): KonusmaTanima | null {
  const w = window as unknown as { SpeechRecognition?: new () => KonusmaTanima; webkitSpeechRecognition?: new () => KonusmaTanima };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

// Isaretlenen bolgenin altindaki ogeyi tarif eder (yazilimin "burasi hangi bilesen" demesi icin).
function ogeTarifi(secim: Secim): string {
  const cx = ((secim.x + secim.w / 2) / 100) * window.innerWidth;
  const cy = ((secim.y + secim.h / 2) / 100) * window.innerHeight;
  const ogeler = document.elementsFromPoint(cx, cy).filter((el) => !el.closest("[data-oneri-katman]") && el !== document.documentElement && el !== document.body);
  const parcalar: string[] = [];
  for (const el of ogeler.slice(0, 4)) {
    const etiket = el.getAttribute("aria-label") || el.getAttribute("data-testid") || el.id || "";
    const metin = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    parcalar.push(`<${el.tagName.toLowerCase()}>${etiket ? ` [${etiket}]` : ""}${metin ? ` "${metin}"` : ""}`);
  }
  const baslik = Array.from(document.querySelectorAll("h1, h2, h3")).find((h) => {
    const r = h.getBoundingClientRect();
    return r.bottom <= cy + 4;
  });
  const sonBaslik = Array.from(document.querySelectorAll("h1, h2, h3")).filter((h) => h.getBoundingClientRect().bottom <= cy + 4).pop() ?? baslik;
  return `${sonBaslik ? `Yakın başlık: ${(sonBaslik.textContent ?? "").trim().slice(0, 80)}\n` : ""}Öğeler (içten dışa): ${parcalar.join(" › ")}`;
}

export function OneriButonu({ yuzen = false }: { yuzen?: boolean }) {
  const { cekmece, ustCubuk } = useUstCubukParca();
  const pathname = usePathname();
  const [asama, setAsama] = useState<Asama>("kapali");
  const [secim, setSecim] = useState<Secim | null>(null);
  const [gorselVeri, setGorselVeri] = useState<string | null>(null);
  const [metin, setMetin] = useState("");
  const [dinliyor, setDinliyor] = useState(false);
  const [oge, setOge] = useState("");
  const [hata, setHata] = useState("");
  const baslangicRef = useRef<{ x: number; y: number } | null>(null);
  const tanimaRef = useRef<KonusmaTanima | null>(null);
  const metinRef = useRef("");

  useEffect(() => {
    metinRef.current = metin;
  }, [metin]);

  useEffect(() => {
    if (asama !== "isaretleme" && asama !== "form") return;
    function tusaBasildi(e: KeyboardEvent) {
      if (e.key === "Escape") sifirla();
    }
    window.addEventListener("keydown", tusaBasildi);
    return () => window.removeEventListener("keydown", tusaBasildi);
  }, [asama]);

  function sifirla() {
    tanimaRef.current?.stop();
    setDinliyor(false);
    setAsama("kapali");
    setSecim(null);
    setGorselVeri(null);
    setMetin("");
    setOge("");
    setHata("");
    baslangicRef.current = null;
  }

  // Butona basildigi AN ekranin degistirilmemis goruntusu alinir; isaretleme sonra, donmus goruntu uzerinde yapilir.
  async function ekraniYakala() {
    (document.activeElement as HTMLElement | null)?.blur();
    setAsama("yakalaniyor");
    try {
      // html2canvas modern CSS renk fonksiyonlarini (oklab/oklch) parse edemiyor; html-to-image edebiliyor.
      const { toCanvas } = await import("html-to-image");
      // Telefonda ve masaüstünde sayfa çoğu zaman pencere değil, içteki bir alan (ör. <main>) kaydırılır.
      // Klonlanan görüntüde kaydırma konumu kaybolduğu için, yakalama süresince çocukları kaydırma kadar geri alırız.
      const geriAlinacak: { el: HTMLElement; onceki: string }[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("main, [data-kaydirma]"))) {
        if (el.scrollTop <= 0) continue;
        for (const cocuk of Array.from(el.children) as HTMLElement[]) {
          geriAlinacak.push({ el: cocuk, onceki: cocuk.style.translate });
          cocuk.style.translate = `0 -${el.scrollTop}px`;
        }
      }
      let tamSayfa: HTMLCanvasElement;
      try {
        tamSayfa = await toCanvas(document.body, {
          backgroundColor: getComputedStyle(document.body).backgroundColor,
          pixelRatio: 1,
        });
      } finally {
        for (const g of geriAlinacak) g.el.style.translate = g.onceki;
      }
      const olcek = Math.min(1, 1600 / window.innerWidth);
      const kirpilmis = document.createElement("canvas");
      kirpilmis.width = Math.round(window.innerWidth * olcek);
      kirpilmis.height = Math.round(window.innerHeight * olcek);
      const ctx = kirpilmis.getContext("2d");
      if (!ctx) throw new Error("canvas context alinamadi");
      ctx.drawImage(tamSayfa, window.scrollX, window.scrollY, window.innerWidth, window.innerHeight, 0, 0, kirpilmis.width, kirpilmis.height);
      setGorselVeri(kirpilmis.toDataURL("image/jpeg", 0.7));
      setAsama("isaretleme");
    } catch (err) {
      console.error("Öneri Yolla: ekran görüntüsü alınamadı", err);
      setGorselVeri(null);
      setAsama("form"); // görüntü alınamasa da öneri yazılabilsin
    }
  }

  function yuzde(e: React.MouseEvent | React.PointerEvent) {
    return { x: (e.clientX / window.innerWidth) * 100, y: (e.clientY / window.innerHeight) * 100 };
  }

  function mouseDown(e: React.PointerEvent) {
    baslangicRef.current = yuzde(e);
    setSecim({ ...baslangicRef.current, w: 0, h: 0 });
  }

  function mouseMove(e: React.PointerEvent) {
    const b = baslangicRef.current;
    if (!b) return;
    const p = yuzde(e);
    setSecim({ x: Math.min(b.x, p.x), y: Math.min(b.y, p.y), w: Math.abs(p.x - b.x), h: Math.abs(p.y - b.y) });
  }

  function mouseUp() {
    baslangicRef.current = null;
    if (!secim || secim.w < 1 || secim.h < 1) {
      setSecim(null);
      return; // çok küçük: tekrar denesin ya da "Bölge işaretlemeden devam et"
    }
    setOge(ogeTarifi(secim));
    setAsama("form");
  }

  function sesiAcKapat() {
    if (dinliyor) {
      tanimaRef.current?.stop();
      return;
    }
    const t = konusmaTanimaOlustur();
    if (!t) return;
    t.lang = "tr-TR";
    t.continuous = true;
    t.interimResults = false;
    const oncekiMetin = metinRef.current;
    let toplanan = "";
    t.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) toplanan += `${e.results[i][0].transcript.trim()} `;
      }
      setMetin(`${oncekiMetin}${oncekiMetin && !oncekiMetin.endsWith(" ") ? " " : ""}${toplanan}`.trimStart());
    };
    t.onend = () => setDinliyor(false);
    t.onerror = () => setDinliyor(false);
    tanimaRef.current = t;
    setDinliyor(true);
    t.start();
  }

  async function gonderildi(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    tanimaRef.current?.stop();
    const fd = new FormData();
    // Not yazmak zorunlu degil: görüntü/işaret varsa yeter.
    const yazi = metin.trim() || "(Açıklama yazılmadı — ekran görüntüsü ve işaretli bölge ektedir.)";
    const teknik = [
      secim ? `[BÖLGE ${secim.x.toFixed(1)},${secim.y.toFixed(1)},${secim.w.toFixed(1)},${secim.h.toFixed(1)}] (ekranın % değeri: sol, üst, genişlik, yükseklik)` : "",
      oge,
      `Cihaz: ${window.matchMedia("(max-width: 767px)").matches ? "telefon" : "masaüstü/tablet"}${window.matchMedia("(pointer: coarse)").matches ? " (dokunmatik)" : ""} · Ekran: ${window.innerWidth}x${window.innerHeight} · Yön: ${window.innerHeight > window.innerWidth ? "dikey" : "yatay"}`,
      `Sayfa: ${document.title} · ${window.location.pathname}${window.location.search}`,
      `Tarayıcı: ${navigator.userAgent.slice(0, 160)}`,
    ].filter(Boolean).join("\n");
    fd.set("metin", `${yazi}\n\n— Teknik not —\n${teknik}`);
    setHata("");
    fd.set("sayfaYolu", pathname);
    fd.set("gorselVeri", gorselVeri ?? "");
    setAsama("gonderiliyor");
    try {
      await oneriGonder(fd);
      setAsama("tamamlandi");
      setTimeout(() => sifirla(), 1800);
    } catch (err) {
      console.error("Öneri Yolla: gönderilemedi", err);
      setHata("Gönderilemedi (bağlantı ya da oturum sorunu olabilir). Yazdığınız ve işaretlediğiniz korundu; tekrar “Gönder”e dokunun.");
      setAsama("form"); // yazılan/işaretlenen kaybolmasın, tekrar denenebilsin
    }
  }

  return (
    <>
      {yuzen ? (
        asama === "kapali" && (
          <button
            type="button"
            aria-label="Öneri Yolla: ekranı işaretleyip bildir"
            title="Öneri Yolla"
            onClick={ekraniYakala}
            data-oneri-katman
            className="glass-strong fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] right-3 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#f2b04c] opacity-90 shadow-2xl active:scale-95 active:opacity-100 md:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></svg>
          </button>
        )
      ) : (
        <Dugme
          type="button"
          varyant="ikincil"
          aria-label="Öneri Yolla"
          title="Öneri Yolla"
          className={ustCubuk ? (cekmece ? "!inline-flex !h-8 !w-8 !p-0" : "!inline-flex !h-8 !w-8 !p-0 md:!h-auto md:!w-auto md:!px-4 md:!py-2") : "!hidden md:!inline-flex md:!h-auto md:!w-auto md:!px-4 md:!py-2"}
          onClick={ekraniYakala}
        >
          {ustCubuk && (
            <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] ${cekmece ? "" : "md:hidden"}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></svg>
          )}
          <span className={ustCubuk ? (cekmece ? "hidden" : "hidden md:inline") : ""}>Öneri Yolla</span>
        </Dugme>
      )}

      {asama === "yakalaniyor" &&
        createPortal(
          <div data-oneri-katman className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2">
            <p className="rounded-full border border-white/10 bg-[var(--background-2)] px-5 py-2.5 text-sm text-white">📷 Ekran görüntüsü alınıyor…</p>
          </div>,
          document.body,
        )}

      {asama === "isaretleme" && gorselVeri &&
        createPortal(
          <div
            data-oneri-katman
            className="fixed inset-0 z-[100] cursor-crosshair touch-none select-none"
            style={{ backgroundImage: `url(${gorselVeri})`, backgroundSize: "100% 100%" }}
            onPointerDown={mouseDown}
            onPointerMove={mouseMove}
            onPointerUp={mouseUp}
          >
            <div className="absolute left-1/2 top-[max(1rem,env(safe-area-inset-top,0px))] flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/80 px-4 py-2 text-sm text-white" onPointerDown={(e) => e.stopPropagation()}>
              <span>Değişmesini istediğiniz yeri parmakla/fareyle sürükleyerek işaretleyin</span>
              <button type="button" className="rounded-full bg-white/15 px-3 py-1 text-xs hover:bg-white/25" onClick={() => setAsama("form")}>İşaretlemeden devam</button>
              <button type="button" className="rounded-full bg-white/15 px-3 py-1 text-xs hover:bg-white/25" onClick={sifirla}>İptal (ESC)</button>
            </div>
            {secim && (
              <div
                className="pointer-events-none absolute border-2 border-[#ff3b30] bg-[#ff3b30]/15"
                style={{ left: `${secim.x}%`, top: `${secim.y}%`, width: `${secim.w}%`, height: `${secim.h}%` }}
              />
            )}
          </div>,
          document.body,
        )}

      {asama === "form" &&
        createPortal(
          <div data-oneri-katman className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 md:items-center md:p-4">
            <div className="max-h-[92svh] w-full max-w-md overflow-y-auto rounded-t-2xl border pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] md:rounded-2xl md:pb-5 border-white/10 bg-[var(--background-2)] p-5">
              <p className="mb-3 text-base font-semibold text-white">Öneri</p>
              {gorselVeri && (
                <div className="mb-3">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-white/40">📷 Ekran görüntüsü{secim ? " ve işaretlediğiniz yer" : ""}</p>
                  <div className="relative rounded-lg border-2 border-dashed border-white/20 bg-black/30 p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={gorselVeri} alt="Ekran görüntüsü" className="max-h-48 w-full rounded object-contain" />
                  </div>
                  <button type="button" className="mt-1.5 text-xs text-white/60 underline" onClick={() => { setSecim(null); setOge(""); setAsama("isaretleme"); }}>
                    {secim ? "Yeri yeniden işaretle" : "Yer işaretle"}
                  </button>
                </div>
              )}
              <form onSubmit={gonderildi}>
                <textarea
                  value={metin}
                  onChange={(e) => setMetin(e.target.value)}
                  rows={3}
                  autoFocus
                  placeholder="Ne değişmeli? (yazmak yerine mikrofona basıp anlatabilirsiniz)"
                  className="glass w-full rounded-xl px-3 py-2 text-base md:text-sm text-white placeholder-white/35 outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/40"
                />
                {konusmaTanimaOlustur() !== null && (
                  <button
                    type="button"
                    onClick={sesiAcKapat}
                    className={`mt-2 rounded-full px-3 py-1.5 text-xs font-medium ${dinliyor ? "bg-[#ff3b30] text-white" : "bg-white/10 text-white/80 hover:bg-white/15"}`}
                  >
                    {dinliyor ? "⏺ Dinliyorum… bitirmek için dokunun" : "🎤 Sesle anlat"}
                  </button>
                )}
                {konusmaTanimaOlustur() === null && <p className="mt-2 text-xs text-white/35">Sesle anlatma bu tarayıcıda desteklenmiyor (Chrome/Edge/Safari kullanın).</p>}
                {hata && <p role="alert" className="mt-2 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[#ff7a70]">{hata}</p>}
                <div className="mt-3 flex justify-end gap-2">
                  <Dugme type="button" varyant="ikincil" onClick={sifirla}>İptal</Dugme>
                  <Dugme type="submit" disabled={!metin.trim() && !gorselVeri}>Gönder</Dugme>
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
              ✓ Öneriniz iletildi
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
