"use client";

import { useEffect, useState } from "react";

type KurulumOlayi = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform = "ios" | "android" | "masaustu";

export function KurulumRehberi() {
  const [platform, setPlatform] = useState<Platform>("masaustu");
  const [olay, setOlay] = useState<KurulumOlayi | null>(null);
  const [kurulu, setKurulu] = useState(false);
  const [adres, setAdres] = useState("");

  /* eslint-disable react-hooks/set-state-in-effect -- tarayıcıya özgü bilgi yalnız istemcide okunabilir */
  useEffect(() => {
    const ua = navigator.userAgent;
    const ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    setPlatform(/iPhone|iPad|iPod/.test(ua) || ipad ? "ios" : /Android/.test(ua) ? "android" : "masaustu");
    setAdres(window.location.origin + "/kur");
    if (window.matchMedia("(display-mode: standalone)").matches) setKurulu(true);
    const hazir = (e: Event) => {
      e.preventDefault();
      setOlay(e as KurulumOlayi);
    };
    const bitti = () => setKurulu(true);
    window.addEventListener("beforeinstallprompt", hazir);
    window.addEventListener("appinstalled", bitti);
    return () => {
      window.removeEventListener("beforeinstallprompt", hazir);
      window.removeEventListener("appinstalled", bitti);
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function kur() {
    if (!olay) return;
    await olay.prompt();
    const s = await olay.userChoice;
    if (s.outcome === "accepted") setKurulu(true);
    setOlay(null);
  }

  if (kurulu) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl bg-emerald-500/15 p-4 text-sm text-emerald-200">
          ✓ Kokpit bu cihaza kurulu. Ana ekrandaki / uygulama listesindeki Kokpit simgesinden açabilirsiniz.
        </p>
        <a href="/kokpit" className="block rounded-xl bg-white/90 px-4 py-3 text-center text-sm font-medium text-black">
          Kokpit&apos;i aç
        </a>
      </div>
    );
  }

  const adim = "rounded-xl bg-white/5 p-4 text-sm leading-relaxed text-white/80";

  return (
    <div className="space-y-4">
      {olay && (
        <button
          onClick={kur}
          className="w-full rounded-xl bg-white/90 px-4 py-3 text-sm font-semibold text-black"
        >
          Kokpit&apos;i bu cihaza kur
        </button>
      )}

      {platform === "ios" && !olay && (
        <ol className={adim + " list-decimal space-y-2 pl-9"}>
          <li>Bu sayfayı <b>Safari</b>&apos;de açın (başka tarayıcıdaysa Safari&apos;de açın).</li>
          <li>Altta <b>Paylaş</b> (□↑) düğmesine dokunun.</li>
          <li><b>Ana Ekrana Ekle</b>&apos;yi seçin, sonra <b>Ekle</b>.</li>
        </ol>
      )}

      {platform === "android" && !olay && (
        <ol className={adim + " list-decimal space-y-2 pl-9"}>
          <li>Bu sayfayı <b>Chrome</b>&apos;da açın.</li>
          <li>Sağ üstteki <b>⋮</b> menüsüne dokunun.</li>
          <li><b>Uygulamayı yükle</b> (ya da Ana ekrana ekle) seçeneğine dokunun.</li>
        </ol>
      )}

      {platform === "masaustu" && !olay && (
        <ol className={adim + " list-decimal space-y-2 pl-9"}>
          <li><b>Chrome</b> veya <b>Edge</b> ile bu sayfayı açın.</li>
          <li>Adres çubuğunun sağındaki <b>kur simgesine</b> (⊕ ya da bilgisayar simgesi) tıklayın.</li>
          <li><b>Yükle</b>&apos;ye basın; Kokpit ayrı pencerede, masaüstü simgesiyle açılır.</li>
        </ol>
      )}

      <p className="text-xs text-white/40">
        Kurulduktan sonra güncellemeler arka planda kendiliğinden gelir; yeniden kurmaya gerek yoktur.
      </p>

      <div className="border-t border-white/10 pt-4 text-center">
        <p className="mb-2 text-xs text-white/50">Başka bir cihaza göndermek için QR kodu okutun</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kur-qr.svg" alt="Kurulum QR kodu" className="mx-auto h-40 w-40 rounded-lg bg-white" />
        <p className="mt-2 select-all break-all text-xs text-white/40">{adres}</p>
      </div>
    </div>
  );
}
