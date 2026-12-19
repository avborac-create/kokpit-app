"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { gorunumTercihiniKaydet } from "./actions";
import {
  LOGOLAR,
  LOGO_ETIKETLERI,
  PUNTO_ETIKETLERI,
  PUNTO_ADIM,
  PUNTO_EN_AZ,
  PUNTO_EN_COK,
  PUNTO_KADEMELERI,
  puntoGoreli,
  puntoYuzdesi,
  yaklasikPunto,
  yuzdedenPunto,
  type SabitPunto,
  SOL_PANEL_ETIKETLERI,
  SOL_PANEL_YOGUNLUKLARI,
  type SolPanelYogunlugu,
  TEMA_ETIKETLERI,
  TEMA_MODLARI,
  VARSAYILAN_GORUNUM,
  type GorunumTercihi,
  type PuntoKademesi,
} from "./sabitler";
import { cookieGorunumunuOku, gorunumCookiesiniYaz, gorunumuUygula, solPaneliKaydet, solPaneliOku } from "./gorunum-uygulayici";

// Üst çubuktaki "Görünüm" düğmesi: mod (açık/koyu/sistem), renk paleti ve cam
// kademesi. Seçim ANINDA ekrana yansır, cookie'ye yazılır (ilk boyama için) ve
// arka planda kullanıcının hesabına kaydedilir (başka cihazda da aynı gelsin).
export function GorunumMenusu() {
  const [acik, setAcik] = useState(false);
  const [tercih, setTercih] = useState<GorunumTercihi>(VARSAYILAN_GORUNUM);
  const [solPanel, setSolPanel] = useState<SolPanelYogunlugu>("kompakt");
  const [, baslat] = useTransition();
  const kapsayici = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Cookie yalnızca tarayıcıda okunabilir; ilk render sunucuyla aynı kalsın diye mount'ta alınır.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTercih(cookieGorunumunuOku());
    setSolPanel(solPaneliOku());
  }, []);

  useEffect(() => {
    if (!acik) return;
    const disTikla = (e: PointerEvent) => {
      if (!kapsayici.current?.contains(e.target as Node)) setAcik(false);
    };
    const escKapat = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAcik(false);
    };
    document.addEventListener("pointerdown", disTikla);
    document.addEventListener("keydown", escKapat);
    return () => {
      document.removeEventListener("pointerdown", disTikla);
      document.removeEventListener("keydown", escKapat);
    };
  }, [acik]);

  function degistir(yeni: Partial<GorunumTercihi>) {
    const sonuc = { ...tercih, ...yeni };
    setTercih(sonuc);
    gorunumuUygula(sonuc);
    gorunumCookiesiniYaz(sonuc);
    baslat(() => {
      void gorunumTercihiniKaydet(sonuc).catch(() => {
        // Kayıt başarısız olursa cookie yine de bu cihazda tercihi korur.
      });
    });
  }

  return (
    <div ref={kapsayici} className="relative">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-haspopup="dialog"
        aria-expanded={acik}
        aria-label="Görünüm ayarları"
        title="Görünüm"
        className="glass inline-flex h-8 w-8 md:h-9 md:w-9  items-center justify-center rounded-full text-white/85 outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-3.9-4-7.2-9-7.2Z" />
          <circle cx="7.5" cy="11" r="1" fill="currentColor" />
          <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
          <circle cx="15" cy="7.5" r="1" fill="currentColor" />
        </svg>
      </button>

      {acik && (
        <div
          role="dialog"
          aria-label="Görünüm ayarları"
          className="popover absolute right-0 top-full z-50 mt-2 w-[min(19rem,calc(100vw-2rem))] rounded-2xl p-4 text-sm"
        >
          <Baslik>Mod</Baslik>
          <Segment
            degerler={TEMA_MODLARI}
            etiketler={TEMA_ETIKETLERI}
            secili={tercih.tema}
            sec={(tema) => degistir({ tema })}
          />

          <Baslik className="mt-4">Logo</Baslik>
          <div className="grid grid-cols-4 gap-2" role="group">
            {LOGOLAR.map((logo) => {
              const seciliMi = tercih.logo === logo;
              return (
                <button
                  key={logo}
                  type="button"
                  onClick={() => degistir({ logo })}
                  aria-pressed={seciliMi}
                  title={LOGO_ETIKETLERI[logo]}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    seciliMi
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white"
                      : "border-white/10 text-white/60 hover:bg-white/[0.06]"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/icons/logo-${logo}.png`} alt="" width={40} height={40} className="h-10 w-10 rounded-xl" />
                  <span className="leading-tight">{LOGO_ETIKETLERI[logo]}</span>
                </button>
              );
            })}
          </div>

          <Baslik className="mt-4">Yazı boyutu</Baslik>
          <PuntoSecici punto={tercih.punto} sec={(punto) => degistir({ punto })} />

          <Baslik className="mt-4">Sol panel</Baslik>
          <Segment
            degerler={SOL_PANEL_YOGUNLUKLARI}
            etiketler={SOL_PANEL_ETIKETLERI}
            secili={solPanel}
            sec={(yogunluk) => {
              setSolPanel(yogunluk);
              solPaneliKaydet(yogunluk);
            }}
          />
        </div>
      )}
    </div>
  );
}

function Baslik({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`mb-1.5 text-xs font-medium uppercase tracking-wide text-white/45 ${className}`}>{children}</p>;
}

function Segment<T extends string>({
  degerler,
  etiketler,
  secili,
  sec,
}: {
  degerler: readonly T[];
  etiketler: Record<T, string>;
  secili: T;
  sec: (d: T) => void;
}) {
  return (
    <div className="flex rounded-full border border-white/10 p-0.5" role="group">
      {degerler.map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => sec(d)}
          aria-pressed={secili === d}
          className={`flex-1 rounded-full px-2 py-1.5 text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            secili === d ? "bg-[var(--accent)] font-medium text-white" : "text-white/65 hover:bg-white/[0.06]"
          }`}
        >
          {etiketler[d]}
        </button>
      ))}
    </div>
  );
}

// Esnek yazı boyutu: kaydırıcı (%80-%150, 5'er adım) + hızlı kademe düğmeleri.
// Standart (en küçük) boyut aynı zamanda geri dönüş yoludur: "Standart" düğmesi tek tıkla döndürür.
function PuntoSecici({ punto, sec }: { punto: PuntoKademesi; sec: (p: PuntoKademesi) => void }) {
  const yuzde = puntoGoreli(punto);
  const hizli = PUNTO_KADEMELERI.find((k) => puntoYuzdesi(k) === puntoYuzdesi(punto));
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <button type="button" aria-label="Yazıyı küçült" onClick={() => sec(yuzdedenPunto(Math.max(PUNTO_EN_AZ, yuzde - PUNTO_ADIM)))} className="rounded-full border border-white/10 px-2.5 py-0.5 text-sm text-white/80 hover:bg-white/[0.06]">A−</button>
        <input
          type="range"
          min={PUNTO_EN_AZ}
          max={PUNTO_EN_COK}
          step={PUNTO_ADIM}
          value={yuzde}
          onChange={(e) => sec(yuzdedenPunto(Number(e.target.value)))}
          aria-label="Yazı boyutu yüzdesi"
          className="min-w-0 flex-1 accent-[var(--accent)]"
        />
        <button type="button" aria-label="Yazıyı büyüt" onClick={() => sec(yuzdedenPunto(Math.min(PUNTO_EN_COK, yuzde + PUNTO_ADIM)))} className="rounded-full border border-white/10 px-2.5 py-0.5 text-base text-white/80 hover:bg-white/[0.06]">A+</button>
        <span className="w-16 text-right text-sm tabular-nums text-white/80">{yuzde === 100 ? "Standart" : `%${yuzde}`}</span>
      </div>
      <p className="mb-2 text-xs text-white/50">Gövde yazısı yaklaşık {Math.round(yaklasikPunto(punto))} punto. Küçültmek için kaydırıcıyı sola çekin.</p>
      <div className="hidden">
      </div>
      <Segment<SabitPunto>
        degerler={PUNTO_KADEMELERI}
        etiketler={PUNTO_ETIKETLERI}
        secili={hizli as SabitPunto}
        sec={(k) => sec(k)}
      />
    </div>
  );
}
