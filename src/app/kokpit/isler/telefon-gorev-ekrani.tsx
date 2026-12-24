"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ONCELIKLER, SINIFLAR, SUREC_ASAMALARI, oncelikBilgisi, surecAsamasiBilgisi } from "./durum";
import { periyotBilgisi } from "./hafta";
import { OdakDugmesi } from "./odak-dugmesi";
import { surukleBaslat } from "./surukle";
import type { Is } from "./is-listesi";

// Sade Gorevler ekrani (Notion duzeni; telefon ve bilgisayar). Kullanici uc gorunumden birini secer; secim bu cihazda saklanir.
const GORUNUMLER = [
  { k: "tablo", ad: "Notion tablosu" },
  { k: "liste", ad: "Düz liste" },
  { k: "pano", ad: "Pano" },
] as const;
const SUZGECLER = [
  { k: "tum", ad: "Görevler" },
  { k: "sureli", ad: "Süreli İşler" },
  { k: "gecmis", ad: "Tarihi Geçmiş" },
  { k: "surec", ad: "Süreçler" },
  { k: "delegasyon", ad: "Delegasyon" },
] as const;
export const TELEFON_GRUPLARI = [
  { k: "BASLATILMADI", ad: "Sıra", renk: "#3a3a3f" },
  { k: "BASLATILDI", ad: "Odak", renk: "#2f5a88" },
  { k: "DONULECEK", ad: "Dönücem", renk: "#63467c" },
  { k: "TAMAMLANDI", ad: "Kapalı", renk: "#2f6b47" },
] as const;

const ANAHTAR = "kokpit_gorev_telefon_gorunum";
const OLAY = "kokpit-gorev-telefon-gorunum";
const abone = (f: () => void) => {
  window.addEventListener("storage", f);
  window.addEventListener(OLAY, f);
  return () => {
    window.removeEventListener("storage", f);
    window.removeEventListener(OLAY, f);
  };
};
const oku = () => {
  try {
    return localStorage.getItem(ANAHTAR);
  } catch {
    return null;
  }
};
const yaz = (k: string) => {
  try {
    localStorage.setItem(ANAHTAR, k);
  } catch {
    // saklanamazsa varsayilan gorunum kullanilir
  }
  window.dispatchEvent(new Event(OLAY));
};

const dugme = "rounded-lg px-2.5 py-1.5 text-sm text-white/70 hover:bg-white/10";
const masaustu = () => window.matchMedia("(min-width: 768px)").matches;
const hap = (aktif: boolean) => `rounded-full border px-3 py-1.5 text-sm ${aktif ? "border-[var(--accent)] bg-[var(--accent)]/20 font-semibold text-white" : "border-white/15 text-white/70"}`;

type Pencere = "" | "ayar" | "menu" | "yeni";

export function TelefonGorevEkrani({
  gorevler, delegeler, delegasyonNotu, baslikAdi, klasikeDon, seciliId: acikId, git, hizliEkle, bugun, odakIdleri, benimId, gorevHref, bekliyor, ustDugmeler, takvim, suzgecler, altUyarilar, ekle, durumAta, grupla, sirala, siraSifirla, kendiSiram, siraTercihi, asamaAta, oncelikAta, sinifAta, yaptim,
}: {
  gorevler: Is[];
  delegeler: Is[];
  delegasyonNotu: ReactNode;
  baslikAdi: string;
  klasikeDon: () => void;
  seciliId?: string;
  git: (id: string) => void;
  hizliEkle: (metin: string) => void;
  bugun: string;
  odakIdleri: string[];
  benimId: string;
  gorevHref: (id: string) => string;
  bekliyor: boolean;
  ustDugmeler: ReactNode;
  takvim: ReactNode;
  suzgecler: ReactNode;
  altUyarilar: ReactNode;
  ekle: (vade: string, metin: string) => void;
  durumAta: (i: Is, durum: string) => void;
  grupla: (i: Is) => string;
  sirala: (grup: string, ids: string[], kaynakGrup: string, id: string) => void;
  siraSifirla: () => void;
  kendiSiram: boolean;
  siraTercihi: (kendi: boolean) => void;
  asamaAta: (id: string, v: string) => void;
  oncelikAta: (id: string, v: string) => void;
  sinifAta: (id: string, v: string) => void;
  yaptim: (id: string) => void;
}) {
  const kayitli = useSyncExternalStore(abone, oku, () => null);
  const gorunum = GORUNUMLER.some((g) => g.k === kayitli) ? kayitli! : "tablo";
  const [suzgec, setSuzgec] = useState<(typeof SUZGECLER)[number]["k"]>("tum");
  const [takvimAcik, setTakvimAcik] = useState(false);
  const [ara, setAra] = useState<string | null>(null);
  const [pencere, setPencere] = useState<Pencere>("");
  const [seciliId, setSeciliId] = useState("");
  const [kapali, setKapali] = useState<string[]>(["TAMAMLANDI"]);
  const [metin, setMetin] = useState("");
  const [satirMetni, setSatirMetni] = useState("");
  const [vade, setVade] = useState("");

  const delegasyon = suzgec === "delegasyon";
  const liste = (delegasyon ? delegeler : gorevler).filter(
    (i) =>
      (suzgec === "sureli" ? !!(i.vade || i.zamanBaskisi) : suzgec === "gecmis" ? !!i.vade && i.vade < bugun && i.durum !== "TAMAMLANDI" : suzgec === "surec" ? i.tur === "SUREC" : true) &&
      (!ara || i.baslik.toLocaleLowerCase("tr-TR").includes(ara.toLocaleLowerCase("tr-TR"))),
  );
  const secili = [...gorevler, ...delegeler].find((i) => i.id === seciliId);
  // Delegasyon sekmesi kisiye gore, digerleri duruma gore gruplanir.
  const gruplar = delegasyon
    ? [...new Set(liste.map((i) => i.sorumluAd))].sort((a, b) => a.localeCompare(b, "tr-TR")).map((ad) => ({ k: `kisi:${ad}`, ad, renk: "#3a3a3f", isler: liste.filter((i) => i.sorumluAd === ad) }))
    : TELEFON_GRUPLARI.map((g) => ({ k: g.k as string, ad: g.ad as string, renk: g.renk as string, isler: liste.filter((i) => grupla(i) === g.k) })).filter((g) => g.k !== "TAMAMLANDI" || g.isler.length > 0);
  // Bilgisayarda gorev yan panelde, telefonda alttan acilan pencerede acilir.
  const ac = (id: string) => (masaustu() ? git(id) : setSeciliId(id));
  const tarih = (v: string) => (v ? new Date(v + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : "");
  const gecikti = (i: Is) => !!i.vade && i.durum !== "TAMAMLANDI" && i.vade < bugun;
  const grupAdi = (i: Is) => TELEFON_GRUPLARI.find((g) => g.k === grupla(i))?.ad;

  const tutamak = (i: Is) =>
    kendiSiram && !ara && suzgec === "tum" && !delegasyon ? (
      <button type="button" aria-label="Sürükleyip sırala" onPointerDown={(e) => surukleBaslat(e, i.id, (g, ids, k) => sirala(g, ids, k, i.id))} className="shrink-0 cursor-grab touch-none select-none px-2 py-2 text-base leading-none text-white/35">
        ⠿
      </button>
    ) : null;
  const cipler = (i: Is, durum = false) => {
    const o = oncelikBilgisi(i.oncelik);
    const a = surecAsamasiBilgisi(i.surecAsamasi);
    const cip = "rounded px-1.5 py-0.5";
    return (
      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-white/60 empty:hidden">
        {o && <span className={`${cip} font-bold`} style={{ background: o.renk + "33", color: o.renk }}>{i.oncelik}</span>}
        {durum && <span>{grupAdi(i)}</span>}
        {i.vade && <span className={gecikti(i) ? "font-semibold text-[var(--danger)]" : ""}>{tarih(i.vade)}</span>}
        {a && <span className={cip} style={{ background: a.renk + "26", color: a.renk }}>{a.ad}</span>}
        {i.tur === "OPERASYONEL" && <span>{periyotBilgisi(i.periyot).bu} {i.yapilan}/{i.hedef}</span>}
        {i.sorumluId !== benimId && <span>{i.sorumluAd}</span>}
        {i.yardimBenim && i.sorumluId !== benimId && <span title={i.destekMi ? "Destek" : "Yardım"}>🤝</span>}
        {i.maddeToplam > 0 && <span>☑ {i.maddeTamam}/{i.maddeToplam}</span>}
        {i.yorumSayisi > 0 && <span>💬 {i.yorumSayisi}</span>}
      </span>
    );
  };
  const satir = (i: Is, durum: boolean) => (
    <li key={i.id} data-surukle-id={i.id} className="flex items-start gap-1 border-b border-white/10 py-1">
      {tutamak(i)}
      <button type="button" onClick={() => ac(i.id)} className="min-w-0 flex-1 py-1.5 text-left">
        <span className="block text-[15px] leading-snug text-white">{i.baslik}</span>
        {cipler(i, durum)}
      </button>
    </li>
  );
  const baslikSatiri = (g: (typeof gruplar)[number]) => (
    <div className="flex items-center gap-2 py-1.5">
      <button type="button" aria-expanded={!kapali.includes(g.k)} onClick={() => setKapali((k) => (k.includes(g.k) ? k.filter((x) => x !== g.k) : [...k, g.k]))} className="flex flex-1 items-center gap-2 text-left text-sm">
        <span className="w-3 text-white/50">{kapali.includes(g.k) ? "▸" : "▾"}</span>
        <span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: g.renk }}>{g.ad}</span>
        <span className="text-white/45">{g.isler.length}</span>
      </button>
      <button type="button" aria-label="Yeni görev" onClick={() => setPencere("yeni")} className={dugme}>+</button>
    </div>
  );

  const tablo = (l: Is[], renk: string) => (
    <div className="overflow-x-auto">
      <table data-sutun-ayari="kapali" className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs text-white/45">
            <th className="w-6 border-b border-white/10" />
            <th className="w-12 border-b border-white/10 px-2 py-1.5 font-normal">!!!</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Ad</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Görev durumu</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Son gün</th>
          </tr>
        </thead>
        <tbody>
          {l.map((i) => {
            const o = oncelikBilgisi(i.oncelik);
            const td = "h-10 border-b border-r border-white/10 px-2";
            const gr = TELEFON_GRUPLARI.find((g) => g.k === grupla(i));
            return (
              <tr key={i.id} data-surukle-id={i.id} onClick={() => ac(i.id)} className="cursor-pointer hover:brightness-125" style={{ background: acikId === i.id ? "color-mix(in srgb, var(--accent) 22%, transparent)" : renk === "#3a3a3f" ? undefined : renk + "26" }}>
                <td className="border-b border-white/10" onClick={(e) => e.stopPropagation()}>{tutamak(i)}</td>
                <td className={td}>{o && <span className="rounded px-1.5 py-0.5 text-xs font-bold" style={{ background: o.renk + "33", color: o.renk }}>{i.oncelik}</span>}</td>
                <td className={`${td} w-full text-white`}>
                  <button type="button" className="block max-w-[13rem] truncate text-left md:max-w-none md:whitespace-normal">{i.baslik}</button>
                </td>
                <td className={`${td} whitespace-nowrap`}><span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: gr?.renk }}>{gr?.ad}</span></td>
                <td className={`${td} whitespace-nowrap ${gecikti(i) ? "font-semibold text-[var(--danger)]" : "text-white/70"}`}>{tarih(i.vade)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
  const yeniSatir = (
    <form className="flex items-center gap-2 pl-6" onSubmit={(e) => { e.preventDefault(); if (!satirMetni.trim()) return; hizliEkle(satirMetni); setSatirMetni(""); }}>
      <span aria-hidden className="text-white/40">+</span>
      <input value={satirMetni} onChange={(e) => setSatirMetni(e.target.value)} disabled={bekliyor} placeholder="Yeni görev" aria-label="Yeni görev" className="w-full bg-transparent py-2 text-sm text-white outline-none placeholder:text-white/40" />
    </form>
  );

  // Alttan acilan pencere. Icerik hep bagli kalir (icindeki pencereler kaybolmasin), yalniz gizlenir.
  const sayfa = (acik: boolean, kapat: () => void, ad: string, icerik: ReactNode) => (
    <div className={acik ? "fixed inset-0 z-[70] flex flex-col justify-end md:items-center md:justify-center" : "hidden"}>
      <button type="button" aria-label="Kapat" onClick={kapat} className="absolute inset-0 bg-black/60" />
      <div role="dialog" aria-label={ad} className="relative max-h-[80vh] space-y-3 overflow-y-auto md:w-[32rem] md:rounded-b-2xl rounded-t-2xl border border-white/10 bg-[var(--background-2)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 text-base font-semibold text-white">{ad}</p>
          <button type="button" onClick={kapat} className={dugme}>Kapat</button>
        </div>
        {icerik}
      </div>
    </div>
  );
  const bolum = (ad: string, cocuklar: ReactNode) => (
    <div>
      <p className="mb-1.5 text-xs text-white/45">{ad}</p>
      <div className="flex flex-wrap gap-1.5">{cocuklar}</div>
    </div>
  );
  const secenek = (anahtar: string, ad: string, aktif: boolean, sec: () => void) => (
    <button key={anahtar} type="button" disabled={bekliyor} onClick={sec} className={hap(aktif)}>{ad}</button>
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      {baslikAdi && <p className="text-sm font-semibold text-white/70">{baslikAdi}</p>}
      <div className="flex flex-wrap items-center gap-1">
        <div role="tablist" aria-label="Görünümler" className="mr-auto flex max-w-full gap-1 overflow-x-auto max-md:w-full">
          {SUZGECLER.map((s) => (
            <button key={s.k} type="button" role="tab" aria-selected={suzgec === s.k} onClick={() => setSuzgec(s.k)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${suzgec === s.k ? "bg-white/10 font-semibold text-white" : "text-white/55 hover:bg-white/5"}`}>
              {s.ad}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" aria-label="Ara" onClick={() => setAra((a) => (a === null ? "" : null))} className={dugme}>🔍</button>
          <button type="button" aria-label="Süzgeç ve görünüm" onClick={() => setPencere("ayar")} className={`${dugme} text-lg`}>⚙</button>
          <button type="button" aria-label="Diğer" onClick={() => setPencere("menu")} className={`${dugme} text-lg`}>⋯</button>
          <button type="button" aria-label="Yeni görev" onClick={() => setPencere("yeni")} className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-lg font-semibold leading-6 text-white">+</button>
        </div>
      </div>
      {ara !== null && <input autoFocus value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Görev ara…" aria-label="Görev ara" className="alan-bmw [color-scheme:dark] w-full" />}
      {takvimAcik && (
        <>
          <button type="button" onClick={() => setTakvimAcik(false)} className={`${dugme} self-start`}>← Görev listesi</button>
          {takvim}
        </>
      )}
      {!takvimAcik && liste.length === 0 && <p className="py-6 text-center text-sm text-white/45">Bu görünümde görev yok.</p>}

      {!takvimAcik && gorunum === "tablo" && gruplar.map((g) => (
        <section key={g.k} data-surukle-grup={g.k}>
          {baslikSatiri(g)}
          {!kapali.includes(g.k) && g.isler.length > 0 && tablo(g.isler, g.renk)}
          {!kapali.includes(g.k) && g.k === "BASLATILMADI" && suzgec === "tum" && yeniSatir}
        </section>
      ))}
      {!takvimAcik && gorunum === "liste" && (
        <ul data-surukle-grup="duz" className="flex flex-col">
          {liste.map((i) => satir(i, true))}
        </ul>
      )}
      {!takvimAcik && gorunum === "pano" && (
        <div className="-mx-1 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-1 pb-2">
          {gruplar.map((g) => (
            <section key={g.k} data-surukle-grup={g.k} className="min-w-0 shrink-0 basis-[82%] md:basis-72 snap-start rounded-xl bg-white/[0.04] p-2">
              <p className="mb-1 flex items-center gap-2 text-sm">
                <span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: g.renk }}>{g.ad}</span>
                <span className="text-white/45">{g.isler.length}</span>
              </p>
              <ul className="flex min-h-16 flex-col">{g.isler.map((i) => satir(i, false))}</ul>
            </section>
          ))}
        </div>
      )}
      {delegasyon && !takvimAcik && delegasyonNotu}
      {altUyarilar}

      {sayfa(pencere === "ayar", () => setPencere(""), "Süzgeç ve sıralama", (
        <>
          {bolum("Ekran düzeni", GORUNUMLER.map((g) => secenek(g.k, g.ad, gorunum === g.k, () => yaz(g.k))))}
          {bolum("Sıralama", (
            <>
              {secenek("kendi", "Kendi sıram (sürükle)", kendiSiram, () => siraTercihi(true))}
              {secenek("oto", "Son gün ve öncelik", !kendiSiram, () => siraTercihi(false))}
              {kendiSiram && <button type="button" disabled={bekliyor} onClick={() => { siraSifirla(); setPencere(""); }} className="px-2 text-sm text-white/60 underline">Sıramı sıfırla</button>}
            </>
          ))}
          {suzgecler}
        </>
      ))}
      {sayfa(pencere === "menu", () => setPencere(""), "Diğer", (
        <div className="flex flex-col items-start gap-2">
          {ustDugmeler}
          <button type="button" onClick={() => { setTakvimAcik((a) => !a); setPencere(""); }} className={dugme}>{takvimAcik ? "Görev listesine dön" : "Takvim görünümü"}</button>
          <Link href="/kokpit/takvim" className={dugme}>Büro Takvimi</Link>
          <button type="button" onClick={klasikeDon} className={`${dugme} max-md:hidden`}>Ayrıntılı görünüm (eski ekran)</button>
        </div>
      ))}
      {sayfa(pencere === "yeni", () => setPencere(""), "Yeni görev", (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!metin.trim()) return;
            ekle(vade, metin);
            setMetin("");
            setVade("");
            setPencere("");
          }}
        >
          <input value={metin} onChange={(e) => setMetin(e.target.value)} placeholder="Görev adı yazın…" aria-label="Görev adı" className="alan-bmw [color-scheme:dark] w-full" />
          <input type="date" value={vade} onChange={(e) => setVade(e.target.value)} aria-label="Son gün" className="alan-bmw [color-scheme:dark] w-full" />
          <button type="submit" disabled={bekliyor || !metin.trim()} className="rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white disabled:opacity-50">Ekle</button>
        </form>
      ))}
      {secili && sayfa(true, () => setSeciliId(""), secili.baslik, (
        <>
          {secili.tur === "OPERASYONEL"
            ? secili.yapilan < secili.hedef && <button type="button" disabled={bekliyor} onClick={() => yaptim(secili.id)} className={hap(false)}>Yaptım ✓</button>
            : bolum("Durum", TELEFON_GRUPLARI.map((g) => secenek(g.k, g.ad, grupla(secili) === g.k, () => { durumAta(secili, g.k); setSeciliId(""); })))}
          {bolum("Süreç aşaması", [...SUREC_ASAMALARI.map((x) => secenek(x.anahtar, x.ad, secili.surecAsamasi === x.anahtar, () => asamaAta(secili.id, x.anahtar))), secenek("yok", "Belirtilmedi", !secili.surecAsamasi, () => asamaAta(secili.id, ""))])}
          {bolum("Öncelik", [...ONCELIKLER.map((x) => secenek(x.anahtar, x.ad, secili.oncelik === x.anahtar, () => oncelikAta(secili.id, x.anahtar))), secenek("yok", "Yok", !secili.oncelik, () => oncelikAta(secili.id, ""))])}
          {bolum("Sınıf", [...SINIFLAR.map((x) => secenek(x.anahtar, x.ad, secili.sinif === x.anahtar, () => sinifAta(secili.id, x.anahtar))), secenek("yok", "Sınıfsız", !secili.sinif, () => sinifAta(secili.id, ""))])}
          <div className="flex flex-wrap items-center gap-2">
            {secili.durum !== "TAMAMLANDI" && <OdakDugmesi isId={secili.id} odakta={odakIdleri.includes(secili.id)} />}
            <Link href={gorevHref(secili.id)} scroll={false} onClick={() => setSeciliId("")} className={dugme}>Ayrıntıyı aç</Link>
            {secili.dosyaId && <Link href={`/kokpit/dava-dosyalari/${secili.dosyaId}?sekme=gorevler`} className={dugme}>Dosyaya git</Link>}
          </div>
        </>
      ))}
    </div>
  );
}
