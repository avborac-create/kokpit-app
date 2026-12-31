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
  VARSAYILAN_GORUNUM,
  type GorunumTercihi,
  type PuntoKademesi,
} from "./sabitler";
import { kisaltmaAyariniYaz, useKisaltmaAyari, VARSAYILAN_KISALTMALAR, kisaltmaUygula } from "@/modules/dava-dosyasi/lib/birim-kisaltma";
import { useYaziDuzenleme } from "@/core/yazi-duzenleme/yazi-baglami";
import { cookieGorunumunuOku, gorunumCookiesiniYaz, gorunumuUygula } from "./gorunum-uygulayici";

// Üst çubuktaki "Görünüm" düğmesi: mod (açık/koyu/sistem), renk paleti ve cam
// kademesi. Seçim ANINDA ekrana yansır, cookie'ye yazılır (ilk boyama için) ve
// arka planda kullanıcının hesabına kaydedilir (başka cihazda da aynı gelsin).
export function GorunumMenusu() {
  const [acik, setAcik] = useState(false);
  const [tercih, setTercih] = useState<GorunumTercihi>(VARSAYILAN_GORUNUM);
  const [, baslat] = useTransition();
  const kapsayici = useRef<HTMLDivElement>(null);
  const yazi = useYaziDuzenleme();

  useEffect(() => {
    // Cookie yalnızca tarayıcıda okunabilir; ilk render sunucuyla aynı kalsın diye mount'ta alınır.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTercih(cookieGorunumunuOku());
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
          <Baslik>Logo</Baslik>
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

          <KisaltmaBolumu />

          {yazi?.yetkili && (
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 border-t border-white/10 pt-3">
              <span>
                <span className="block text-sm text-white/90">Geliştirici modu</span>
                <span className="block text-xs text-white/50">Yüzen kalemle ekrandaki yazıları değiştir</span>
              </span>
              <input type="checkbox" checked={yazi.gelistirici} onChange={(e) => { yazi.gelistiriciDegistir(e.target.checked); setAcik(false); }} className="h-5 w-5 accent-[#f4a07a]" />
            </label>
          )}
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

// "Birim isimleri için kısaltma kullan" ayarı + "Kısaltma rehberi". Yalnız görünümü etkiler;
// kayıtlı birim adlarına dokunmaz. Geri dönüş: kapatmak tam adı döndürür, "Varsayılana dön" rehberi sıfırlar.
function KisaltmaBolumu() {
  const ayar = useKisaltmaAyari();
  const [tam, setTam] = useState("");
  const [kisa, setKisa] = useState("");
  const yaz = (yeni: Partial<typeof ayar>) => kisaltmaAyariniYaz({ ...ayar, ...yeni });
  const girdi = "min-w-0 flex-1 rounded-lg border border-white/10 bg-transparent px-2 py-1 text-xs text-white outline-none focus:border-[var(--accent)]";
  const ekle = () => {
    if (!tam.trim() || !kisa.trim()) return;
    yaz({ liste: [...ayar.liste, { tam: tam.trim(), kisa: kisa.trim() }] });
    setTam("");
    setKisa("");
  };
  return (
    <div className="mt-4 border-t border-white/10 pt-3">
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span>
          <span className="block text-sm text-white/90">Birim isimleri için kısaltma kullan</span>
          <span className="block text-xs text-white/50">Kapalıyken birim adları tam görünür</span>
        </span>
        <input type="checkbox" checked={ayar.acik} onChange={(e) => yaz({ acik: e.target.checked })} className="h-5 w-5 accent-[var(--accent)]" />
      </label>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-[var(--link,#6db8ff)]">Kısaltma rehberi ({ayar.liste.length})</summary>
        <div className="mt-2 space-y-1.5">
          {ayar.liste.map((k, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <input value={k.tam} aria-label="Tam ad" onChange={(e) => yaz({ liste: ayar.liste.map((x, j) => (j === i ? { ...x, tam: e.target.value } : x)) })} className={girdi} />
              <span className="text-white/40">→</span>
              <input value={k.kisa} aria-label="Kısaltma" onChange={(e) => yaz({ liste: ayar.liste.map((x, j) => (j === i ? { ...x, kisa: e.target.value } : x)) })} className={`${girdi} max-w-[5.5rem]`} />
              <button type="button" aria-label="Kısaltmayı sil" title="Sil" onClick={() => yaz({ liste: ayar.liste.filter((_, j) => j !== i) })} className="rounded-full px-1.5 text-white/60 hover:bg-white/10 hover:text-white">✕</button>
            </div>
          ))}
          <div className="flex items-center gap-1.5">
            <input value={tam} onChange={(e) => setTam(e.target.value)} placeholder="Tam ad" aria-label="Yeni tam ad" className={girdi} />
            <span className="text-white/40">→</span>
            <input value={kisa} onChange={(e) => setKisa(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ekle()} placeholder="Kısaltma" aria-label="Yeni kısaltma" className={`${girdi} max-w-[5.5rem]`} />
            <button type="button" onClick={ekle} className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-white/80 hover:bg-white/[0.06]">Ekle</button>
          </div>
          <p className="text-xs text-white/50">Örnek: {kisaltmaUygula("İstanbul 16. İdare Mahkemesi", { acik: true, liste: ayar.liste })}</p>
          <button type="button" onClick={() => yaz({ liste: VARSAYILAN_KISALTMALAR })} className="text-xs text-white/60 underline hover:text-white">Varsayılana dön</button>
        </div>
      </details>
    </div>
  );
}
