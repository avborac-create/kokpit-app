"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { etiketleriKaydet } from "@/core/arayuz-etiketi/actions";
import { yaziDurumu } from "./actions";

// Geliştirici modu: yetkili hesap (yönetici ve kullanıcının kendi hesapları), arayüz yazılarına yerinde müdahale eder (menü adı, başlık, kutu adı...).
// Yüzen kaleme dokununca açılır; kapalıyken ekran normaldir. Değişiklik yalnız görünen yazıyı etkiler
// (etiket kaydı); kayıtlı veriye ve veritabanı alanlarına dokunmaz. Boş bırakmak ilk hâline döndürür.
// Her değişiklik geri alınabilir / yinelenebilir. Kullanıcı modu (çalışırken veri düzeltme) ayrı bir sistemdir.

type Gecmis = { k: string; onceki: string | undefined; sonraki: string | undefined };
type Baglam = {
  yetkili: boolean;
  gelistirici: boolean;
  gelistiriciDegistir: (acik: boolean) => void;
  duzenleme: boolean;
  etiketler: Record<string, string>;
  kaydet: (k: string, metin: string) => void;
  ac: (k: string, varsayilan: string) => void;
  kaydi: (k: string, varsayilan: string) => void;
};

const Ctx = createContext<Baglam | null>(null);
const DEPO = "kokpit-gelistirici-modu";
const ONBELLEK = "kokpit-yazi-etiketleri";

export const yaziAnahtari = (on: string, ad: string) =>
  `${on}.${ad.toLocaleLowerCase("tr-TR").replace(/[^a-z0-9çğıöşü]+/gi, "-").replace(/^-+|-+$/g, "")}`.slice(0, 120);

export function YaziDuzenlemeSaglayici({ children }: { children: React.ReactNode }) {
  const [yetkili, setYetkili] = useState(false);
  const [gelistirici, setGelistirici] = useState(false);
  const [duzenleme, setDuzenleme] = useState(false);
  const [etiketler, setEtiketler] = useState<Record<string, string>>({});
  const [geri, setGeri] = useState<Gecmis[]>([]);
  const [ileri, setIleri] = useState<Gecmis[]>([]);
  const [acik, setAcik] = useState<{ k: string; varsayilan: string } | null>(null);
  const [katalog, setKatalog] = useState<[string, string][] | null>(null);
  const [mesaj, setMesaj] = useState("");
  const kayitlar = useRef(new Map<string, string>());

  useEffect(() => {
    try {
      const o = sessionStorage.getItem(ONBELLEK);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (o) setEtiketler(JSON.parse(o));
      setGelistirici(localStorage.getItem(DEPO) !== "0");
    } catch {}
    yaziDurumu().then((d) => {
      setYetkili(d.yetkili);
      setEtiketler(d.etiketler);
      try {
        sessionStorage.setItem(ONBELLEK, JSON.stringify(d.etiketler));
      } catch {}
    });
  }, []);

  const gelistiriciDegistir = useCallback((a: boolean) => {
    setGelistirici(a);
    setDuzenleme(false);
    try {
      localStorage.setItem(DEPO, a ? "1" : "0");
    } catch {}
  }, []);

  const uygula = useCallback(async (k: string, metin: string | undefined) => {
    setEtiketler((e) => {
      const y = { ...e };
      if (metin === undefined) delete y[k];
      else y[k] = metin;
      try {
        sessionStorage.setItem(ONBELLEK, JSON.stringify(y));
      } catch {}
      return y;
    });
    try {
      await etiketleriKaydet({ [k]: metin ?? "" });
      setMesaj("");
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : "Kaydedilemedi.");
    }
  }, []);

  const kaydet = useCallback(
    (k: string, ham: string) => {
      const metin = ham.trim().slice(0, 120) || undefined;
      const onceki = etiketler[k];
      if (metin === onceki) return;
      setGeri((g) => [...g, { k, onceki, sonraki: metin }]);
      setIleri([]);
      void uygula(k, metin);
    },
    [etiketler, uygula],
  );

  const geriAl = () => {
    const son = geri[geri.length - 1];
    if (!son) return;
    setGeri(geri.slice(0, -1));
    setIleri([...ileri, son]);
    void uygula(son.k, son.onceki);
  };
  const yinele = () => {
    const son = ileri[ileri.length - 1];
    if (!son) return;
    setIleri(ileri.slice(0, -1));
    setGeri([...geri, son]);
    void uygula(son.k, son.sonraki);
  };

  const deger = useMemo<Baglam>(
    () => ({
      yetkili,
      gelistirici: yetkili && gelistirici,
      gelistiriciDegistir,
      duzenleme,
      etiketler,
      kaydet,
      ac: (k, varsayilan) => setAcik({ k, varsayilan }),
      kaydi: (k, v) => void kayitlar.current.set(k, v),
    }),
    [yetkili, gelistirici, gelistiriciDegistir, duzenleme, etiketler, kaydet],
  );

  const kalem = yetkili && gelistirici;
  const bar = kalem && duzenleme;
  const dugme = "rounded-full px-3 py-2 text-sm font-medium disabled:opacity-30";
  return (
    <Ctx.Provider value={deger}>
      {children}
      {kalem && !duzenleme && (
        <button
          type="button"
          onClick={() => setDuzenleme(true)}
          aria-label="Yazıları düzenle"
          title="Yazıları düzenle"
          className="fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom,0px))] right-3 z-[60] grid h-12 w-12 place-items-center rounded-full bg-[#f4a07a] text-xl text-[#1b1f28] shadow-xl md:bottom-6"
        >
          ✎
        </button>
      )}
      {bar && (
        <div className="fixed bottom-20 left-1/2 z-[60] flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-col items-center gap-2 md:bottom-6">
          {mesaj && <p className="rounded-lg bg-[#3a1d1d] px-3 py-1.5 text-xs text-[#ff7a70]">{mesaj}</p>}
          <p className="rounded-xl bg-white px-3 py-1.5 text-xs text-[#14181f]">Değiştirmek istediğin yazıya dokun. Boş bırakırsan ilk hâline döner.</p>
          <div className="flex items-center gap-1 rounded-full border border-white/15 bg-[#1b1f28] p-1 text-white shadow-xl">
            <span className={`${dugme} bg-[#f4a07a] text-[#1b1f28]`}>✎ Düzenleme açık</span>
            <button type="button" onClick={geriAl} disabled={geri.length === 0} aria-label="Geri al" className={dugme}>↶</button>
            <button type="button" onClick={yinele} disabled={ileri.length === 0} aria-label="Yinele" className={dugme}>↷</button>
            <button type="button" onClick={() => setKatalog([...kayitlar.current.entries()])} className={dugme}>Katalog</button>
            <button type="button" onClick={() => setDuzenleme(false)} aria-label="Düzenlemeyi kapat" className={dugme}>✕</button>
          </div>
        </div>
      )}
      {bar && acik && <YaziDiyalogu {...acik} etiket={etiketler[acik.k]} kaydet={(m) => { kaydet(acik.k, m); setAcik(null); }} kapat={() => setAcik(null)} />}
      {bar && katalog && (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/50 md:items-center md:justify-center" onClick={() => setKatalog(null)}>
          <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-2xl border border-white/10 bg-[#171a21] p-4 text-white md:max-w-lg md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Katalog: ekrandaki yazılar</h2>
              <button type="button" onClick={() => setKatalog(null)} className="text-sm text-[#f4a07a]">Bitti</button>
            </div>
            <p className="mb-2 text-xs text-white/50">Bir yazıya dokun, değiştir. Değiştirilenler turuncu görünür; sıfırlamak için boş bırak.</p>
            <ul className="divide-y divide-white/10">
              {katalog.map(([k, v]) => (
                <li key={k}>
                  <button type="button" onClick={() => { setKatalog(null); setAcik({ k, varsayilan: v }); }} className="flex w-full items-center justify-between gap-3 py-2.5 text-left">
                    <span className={etiketler[k] ? "text-[#f4a07a]" : ""}>{etiketler[k] ?? v}</span>
                    {etiketler[k] && <span className="text-xs text-white/40">ilk: {v}</span>}
                  </button>
                </li>
              ))}
              {katalog.length === 0 && <li className="py-3 text-sm text-white/50">Bu ekranda düzenlenebilir yazı yok.</li>}
            </ul>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

function YaziDiyalogu({ k, varsayilan, etiket, kaydet, kapat }: { k: string; varsayilan: string; etiket: string | undefined; kaydet: (m: string) => void; kapat: () => void }) {
  const [deger, setDeger] = useState(etiket ?? varsayilan);
  return (
    <div className="fixed inset-0 z-[80] flex items-end bg-black/50 md:items-center md:justify-center" onClick={kapat}>
      <div className="w-full rounded-t-2xl border border-white/10 bg-[#171a21] p-4 text-white md:max-w-md md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="mb-2 text-sm text-white/60">İlk hâli: <b className="text-white/90">{varsayilan}</b> <span className="text-white/30">({k})</span></p>
        <input
          autoFocus
          value={deger}
          maxLength={120}
          onChange={(e) => setDeger(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && kaydet(deger)}
          className="w-full rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-base outline-none focus:border-[#f4a07a]"
          aria-label="Yazı"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => kaydet(deger)} className="rounded-lg bg-[#f4a07a] px-4 py-2 text-sm font-semibold text-[#1b1f28]">Kaydet</button>
          <button type="button" onClick={() => kaydet("")} className="rounded-lg border border-white/15 px-3 py-2 text-sm">İlk hâline dön</button>
          <button type="button" onClick={kapat} className="px-3 py-2 text-sm text-white/60">Vazgeç</button>
        </div>
        <p className="mt-2 text-xs text-white/40">Yalnız ekranda görünen yazı değişir; kayıtlı veriye dokunulmaz.</p>
      </div>
    </div>
  );
}

// Arayüz yazısı: varsayılan metin kodda kalır, yönetici geliştirici modunda yerinde değiştirir.
// Geliştirici modu açıkken yazıya dokununca aynı yerde kutu açılır; Enter ya da dışarı tıklayınca kaydeder, Esc vazgeçer.
export function Yazi({ k, v }: { k: string; v: string }) {
  const c = useContext(Ctx);
  const kaydi = c?.kaydi;
  const [duzen, setDuzen] = useState<string | null>(null);
  useEffect(() => {
    kaydi?.(k, v);
  }, [kaydi, k, v]);
  const metin = c?.etiketler[k] ?? v;
  if (!c?.gelistirici || !c.duzenleme) return <>{metin}</>;
  if (duzen !== null) {
    const bitir = (kaydet: boolean) => {
      if (kaydet && duzen !== metin) c.kaydet(k, duzen);
      setDuzen(null);
    };
    return (
      <input
        autoFocus
        value={duzen}
        onChange={(e) => setDuzen(e.target.value)}
        onBlur={() => bitir(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); bitir(true); }
          if (e.key === "Escape") { e.preventDefault(); bitir(false); }
        }}
        aria-label={`${v} yazısını düzenle`}
        className="w-full min-w-0 rounded border border-dashed border-[#f4a07a] bg-[#1b1f28] px-1 text-inherit outline-none"
        style={{ font: "inherit", color: "inherit" }}
      />
    );
  }
  return (
    <span
      role="button"
      tabIndex={0}
      onClickCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDuzen(metin);
      }}
      className="cursor-text rounded outline-dashed outline-1 outline-offset-2 outline-[#f4a07a]/80"
    >
      {metin}
    </span>
  );
}

export function useYaziDuzenleme() {
  return useContext(Ctx);
}
