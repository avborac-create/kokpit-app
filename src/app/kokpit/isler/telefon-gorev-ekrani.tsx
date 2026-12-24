"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ONCELIKLER, SINIFLAR, SUREC_ASAMALARI, oncelikBilgisi, surecAsamasiBilgisi } from "./durum";
import { periyotBilgisi } from "./hafta";
import { OdakDugmesi } from "./odak-dugmesi";
import { surukleBaslat } from "./surukle";
import { Avatar } from "./avatar";
import { ALT_GRUPLAR, altGrupla, renkKurallariniCoz, satirRengi, type RenkKurali } from "./duzen";
import { RenkAyari } from "./renk-ayari";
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
  { k: "bana", ad: "Bana Atanan İşler" },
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

const GRUP_ANAHTARI = "kokpit_gorev_sade_gruplama"; // bos = duruma gore, "kisi" = sorumluya gore
const grupOku = () => {
  try {
    return localStorage.getItem(GRUP_ANAHTARI);
  } catch {
    return null;
  }
};
const grupYaz = (v: "" | "kisi") => {
  try {
    localStorage.setItem(GRUP_ANAHTARI, v);
  } catch {
    // saklanamazsa duruma gore gruplanir
  }
  window.dispatchEvent(new Event(OLAY));
};

// Hangi ayarlar ust cubukta gorunsun: kisi kendisi secer (bu cihazda saklanir). Baslangicta yalniz kisi secimi.
const CUBUK_ANAHTARI = "kokpit_gorev_cubuk";
const cubukOku = () => {
  try {
    return localStorage.getItem(CUBUK_ANAHTARI);
  } catch {
    return null;
  }
};
const cubukCoz = (ham: string | null): string[] => {
  try {
    const v: unknown = JSON.parse(ham ?? "");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : ["kisi"];
  } catch {
    return ["kisi"];
  }
};
const cubukYaz = (v: string[]) => {
  try {
    localStorage.setItem(CUBUK_ANAHTARI, JSON.stringify(v));
  } catch {
    // saklanamazsa varsayilan kullanilir
  }
  window.dispatchEvent(new Event(OLAY));
};
const ALT_ANAHTARI = "kokpit_gorev_alt_grup";
const RENK_ANAHTARI = "kokpit_gorev_renk_kurallari";
const depoOku = (anahtar: string) => () => {
  try {
    return localStorage.getItem(anahtar);
  } catch {
    return null;
  }
};
const depoYaz = (anahtar: string, v: string) => {
  try {
    localStorage.setItem(anahtar, v);
  } catch {
    // saklanamazsa varsayilan kullanilir
  }
  window.dispatchEvent(new Event(OLAY));
};
const altOku = depoOku(ALT_ANAHTARI);
const renkOku = depoOku(RENK_ANAHTARI);
const cubukSecimi = "max-w-[11rem] cursor-pointer rounded-full border border-white/15 bg-transparent px-2.5 py-1.5 text-sm text-white outline-none [color-scheme:dark]";

const dugme = "rounded-lg px-2.5 py-1.5 text-sm text-white/70 hover:bg-white/10";
const masaustu = () => window.matchMedia("(min-width: 768px)").matches;
const hap = (aktif: boolean) => `rounded-full border px-3 py-1.5 text-sm ${aktif ? "border-[var(--accent)] bg-[var(--accent)]/20 font-semibold text-white" : "border-white/15 text-white/70"}`;

type Pencere = "" | "ayar" | "menu" | "yeni";

export function TelefonGorevEkrani({
  gorevler, delegeler, delegasyonNotu, baslikAdi, klasikeDon, seciliId: acikId, git, hizliEkle, bugun, odakIdleri, benimId, banaAtananlar, secili: seciliKisi, kisiSec, tasnif, tasnifSec, tasnifSecenekleri, tamamlananlar, tamamlananSec, siraModu, siraSec, kisiler, sorumluAta, gorevHref, bekliyor, ustDugmeler, takvim, suzgecler, altUyarilar, ekle, durumAta, grupla, sirala, kendiSiram, siralama, asamaAta, oncelikAta, sinifAta, yaptim,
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
  banaAtananlar: Is[];
  secili: string;
  kisiSec: (id: string) => void;
  tasnif: string;
  tasnifSec: (t: string) => void;
  tasnifSecenekleri: { k: string; ad: string }[];
  tamamlananlar: boolean;
  tamamlananSec: (v: boolean) => void;
  siraModu: "kendi" | "oto" | "kural";
  siraSec: (m: "kendi" | "oto" | "kural") => void;
  kisiler: { id: string; adSoyad: string }[];
  sorumluAta: (i: Is, sorumluId: string) => void;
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
  kendiSiram: boolean;
  siralama: ReactNode;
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
  const kisiyeGore = useSyncExternalStore(abone, grupOku, () => null) === "kisi";
  const cubukHam = useSyncExternalStore(abone, cubukOku, () => null);
  const cubukta = cubukCoz(cubukHam);
  const altAlan = useSyncExternalStore(abone, altOku, () => null) ?? "";
  const renkHam = useSyncExternalStore(abone, renkOku, () => null);
  const renkKurallari = renkKurallariniCoz(renkHam);
  const altSec = (v: string) => depoYaz(ALT_ANAHTARI, v);
  const renkYaz = (k: RenkKurali[]) => depoYaz(RENK_ANAHTARI, JSON.stringify(k));
  const liste = (delegasyon ? delegeler : suzgec === "bana" ? banaAtananlar : gorevler).filter(
    (i) =>
      (suzgec === "sureli" ? !!(i.vade || i.zamanBaskisi) : suzgec === "gecmis" ? !!i.vade && i.vade < bugun && i.durum !== "TAMAMLANDI" : suzgec === "surec" ? i.tur === "SUREC" : true) &&
      (!ara || i.baslik.toLocaleLowerCase("tr-TR").includes(ara.toLocaleLowerCase("tr-TR"))),
  );
  const secili = [...gorevler, ...delegeler, ...banaAtananlar].find((i) => i.id === seciliId);
  // Delegasyon sekmesi her zaman kisiye gore; digerleri secime gore (varsayilan: durum).
  const gruplar = delegasyon || kisiyeGore
    ? [...new Set(liste.map((i) => i.sorumluAd))].sort((a, b) => a.localeCompare(b, "tr-TR")).map((ad) => ({ k: `kisi:${ad}`, ad, renk: "#3a3a3f", isler: liste.filter((i) => i.sorumluAd === ad) }))
    : TELEFON_GRUPLARI.map((g) => ({ k: g.k as string, ad: g.ad as string, renk: g.renk as string, isler: liste.filter((i) => grupla(i) === g.k) })).filter((g) => g.k !== "TAMAMLANDI" || g.isler.length > 0);
  // Bilgisayarda gorev yan panelde, telefonda alttan acilan pencerede acilir.
  const ac = (id: string) => (masaustu() ? git(id) : setSeciliId(id));
  const kisiSirasi = [
    ...kisiler.filter((c) => c.id === benimId).map((c) => ({ id: c.id, ad: "Benim işlerim" })),
    { id: "buro", ad: "Tüm büro" },
    ...kisiler.filter((c) => c.id !== benimId).map((c) => ({ id: c.id, ad: c.adSoyad })),
  ];
  const tarih = (v: string) => (v ? new Date(v + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : "");
  const gecikti = (i: Is) => !!i.vade && i.durum !== "TAMAMLANDI" && i.vade < bugun;
  const grupAdi = (i: Is) => TELEFON_GRUPLARI.find((g) => g.k === grupla(i))?.ad;

  // Sorumlu: avatar ve ad; uzerine dokununca kisi listesi acilir (yerinde degistirme).
  const sorumlu = (i: Is) => (
    <span className="relative inline-flex items-center gap-1.5 whitespace-nowrap" title={i.atayanAd && i.atayanAd !== i.sorumluAd ? `Atayan: ${i.atayanAd}` : undefined}>
      {i.sorumluId ? <Avatar ad={i.sorumluAd} /> : <span className="inline-grid h-7 w-7 place-items-center rounded-full border border-dashed border-white/30 text-xs text-white/45">?</span>}
      <span className="text-white/80 max-md:sr-only">{i.sorumluId ? i.sorumluAd.split(" ")[0] : "Atanmadı"}</span>
      <select aria-label={`Sorumlu: ${i.baslik}`} value={i.sorumluId ?? ""} disabled={bekliyor} onChange={(e) => sorumluAta(i, e.target.value)} className="absolute inset-0 cursor-pointer opacity-0 [color-scheme:dark]">
        <option value="">Atanmadı</option>
        {kisiler.map((c) => <option key={c.id} value={c.id}>{c.adSoyad}</option>)}
      </select>
    </span>
  );
  // Gorevin dosyasi: kim, hangi dosya; dokununca dosyaya gider.
  const dosyaBagi = (i: Is) =>
    i.dosya ? (
      <Link href={`/kokpit/dava-dosyalari/${i.dosya.id}?sekme=gorevler`} onClick={(e) => e.stopPropagation()} className="block w-fit max-w-full truncate text-xs text-[#8fd8ff] hover:underline">
        📁 {[i.dosya.muvekkil, i.dosya.etiket, i.dosya.birim].filter(Boolean).join(" · ")} →
      </Link>
    ) : null;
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
        {i.yardimBenim && i.sorumluId !== benimId && <span title={i.destekMi ? "Destek" : "Yardım"}>🤝</span>}
        {i.maddeToplam > 0 && <span>☑ {i.maddeTamam}/{i.maddeToplam}</span>}
        {i.yorumSayisi > 0 && <span>💬 {i.yorumSayisi}</span>}
      </span>
    );
  };
  const altBaslik = (ad: string, sayi: number) => (
    <p className="flex items-center gap-2 text-xs font-semibold text-white/60">
      {ad} <span className="font-normal text-white/40">{sayi}</span>
    </p>
  );
  // Satirlar; alt gruplama aciksa araya alt basliklar girer.
  const satirlar = (l: Is[], durum: boolean) =>
    altGrupla(l, altAlan).flatMap((a) => [...(a.ad ? [<li key={`alt:${a.ad}`} className="pb-0.5 pt-2">{altBaslik(a.ad, a.isler.length)}</li>] : []), ...a.isler.map((i) => satir(i, durum))]);
  const satir = (i: Is, durum: boolean) => (
    <li key={i.id} data-surukle-id={i.id} className="flex items-start gap-1 border-b border-white/10 py-1" style={{ background: satirRengi(i, renkKurallari, bugun) ? satirRengi(i, renkKurallari, bugun) + "2e" : undefined }}>
      {tutamak(i)}
      <div className="min-w-0 flex-1 py-1.5">
        <button type="button" onClick={() => ac(i.id)} className="block w-full text-left">
          <span className="block text-[15px] leading-snug text-white">{i.baslik}</span>
          {cipler(i, durum)}
        </button>
        {dosyaBagi(i)}
      </div>
      <span className="py-1.5">{sorumlu(i)}</span>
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

  const tablo = (l: Is[], renk: string) => {
    const satirTr = (i: Is) => {
            const o = oncelikBilgisi(i.oncelik);
            const td = "h-10 border-b border-r border-white/10 px-2";
            const kuralRengi = satirRengi(i, renkKurallari, bugun);
            const gr = TELEFON_GRUPLARI.find((g) => g.k === grupla(i));
            return (
              <tr key={i.id} data-surukle-id={i.id} onClick={() => ac(i.id)} className="cursor-pointer hover:brightness-125" style={{ background: acikId === i.id ? "color-mix(in srgb, var(--accent) 22%, transparent)" : kuralRengi ? kuralRengi + "33" : renk === "#3a3a3f" ? undefined : renk + "26" }}>
                <td className="border-b border-white/10" onClick={(e) => e.stopPropagation()}>{tutamak(i)}</td>
                <td className={td}>{o && <span className="rounded px-1.5 py-0.5 text-xs font-bold" style={{ background: o.renk + "33", color: o.renk }}>{i.oncelik}</span>}</td>
                <td className={`${td} w-full text-white`}>
                  <button type="button" className="block max-w-[10rem] truncate text-left md:max-w-none md:whitespace-normal">{i.baslik}</button>
                  <div className="max-w-[10rem] md:max-w-none">{dosyaBagi(i)}</div>
                </td>
                <td className={td} onClick={(e) => e.stopPropagation()}>{sorumlu(i)}</td>
                <td className={`${td} whitespace-nowrap`}><span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: gr?.renk }}>{gr?.ad}</span></td>
                <td className={`${td} whitespace-nowrap ${gecikti(i) ? "font-semibold text-[var(--danger)]" : "text-white/70"}`}>{tarih(i.vade)}</td>
              </tr>
            );
    };
    return (
    <div className="overflow-x-auto">
      <table data-sutun-ayari="kapali" className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs text-white/45">
            <th className="w-6 border-b border-white/10" />
            <th className="w-12 border-b border-white/10 px-2 py-1.5 font-normal">!!!</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Ad</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Sorumlu</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Görev durumu</th>
            <th className="border-b border-white/10 px-2 py-1.5 font-normal">Son gün</th>
          </tr>
        </thead>
        <tbody>
          {altGrupla(l, altAlan).flatMap((a) => [
            ...(a.ad ? [<tr key={`alt:${a.ad}`}><td colSpan={6} className="border-b border-white/10 px-2 pb-1 pt-2.5">{altBaslik(a.ad, a.isler.length)}</td></tr>] : []),
            ...a.isler.map(satirTr),
          ])}
        </tbody>
      </table>
    </div>
    );
  };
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
  const bolum = (ad: string, cocuklar: ReactNode, cubukAnahtari?: string) => (
    <div>
      <div className="mb-1.5 flex items-center gap-2 text-xs text-white/45">
        <span className="flex-1">{ad}</span>
        {cubukAnahtari && (
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={cubukta.includes(cubukAnahtari)} onChange={(e) => cubukYaz(e.target.checked ? [...cubukta, cubukAnahtari] : cubukta.filter((x) => x !== cubukAnahtari))} className="accent-[var(--accent)]" />
            Çubukta göster
          </label>
        )}
      </div>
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
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
          {cubukta.includes("kisi") && (
            <select aria-label="Kimin işleri" value={seciliKisi} onChange={(e) => kisiSec(e.target.value)} className={cubukSecimi}>
              {kisiSirasi.map((c) => <option key={c.id} value={c.id}>{c.ad}</option>)}
            </select>
          )}
          {cubukta.includes("siralama") && (
            <select aria-label="Sıralama" value={siraModu} onChange={(e) => siraSec(e.target.value as "kendi" | "oto" | "kural")} className={cubukSecimi}>
              <option value="kendi">Kendi sıram</option>
              <option value="oto">Son gün ve öncelik</option>
              <option value="kural">Sıralama kuralları</option>
            </select>
          )}
          {cubukta.includes("gruplama") && (
            <select aria-label="Gruplama" value={kisiyeGore ? "kisi" : ""} onChange={(e) => grupYaz(e.target.value as "" | "kisi")} className={cubukSecimi}>
              <option value="">Duruma göre</option>
              <option value="kisi">Sorumluya göre</option>
            </select>
          )}
          {cubukta.includes("altgrup") && (
            <select aria-label="Alt gruplama" value={altAlan} onChange={(e) => altSec(e.target.value)} className={cubukSecimi}>
              {ALT_GRUPLAR.map((a) => <option key={a.k} value={a.k}>{a.k ? `Alt: ${a.ad}` : "Alt grup yok"}</option>)}
            </select>
          )}
          {cubukta.includes("duzen") && (
            <select aria-label="Ekran düzeni" value={gorunum} onChange={(e) => yaz(e.target.value)} className={cubukSecimi}>
              {GORUNUMLER.map((g) => <option key={g.k} value={g.k}>{g.ad}</option>)}
            </select>
          )}
          {cubukta.includes("tasnif") && (
            <select aria-label="Tasnif" value={tasnif} onChange={(e) => tasnifSec(e.target.value)} className={cubukSecimi}>
              {tasnifSecenekleri.map((t) => <option key={t.k} value={t.k}>{t.k ? t.ad : "Tüm tasnifler"}</option>)}
            </select>
          )}
          {cubukta.includes("tamamlanan") && (
            <button type="button" aria-pressed={tamamlananlar} onClick={() => tamamlananSec(!tamamlananlar)} className={hap(tamamlananlar)}>Tamamlananlar</button>
          )}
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
          {satirlar(liste, true)}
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
              <ul className="flex min-h-16 flex-col">{satirlar(g.isler, false)}</ul>
            </section>
          ))}
        </div>
      )}
      {delegasyon && !takvimAcik && delegasyonNotu}
      {altUyarilar}

      {sayfa(pencere === "ayar", () => setPencere(""), "Süzgeç ve sıralama", (
        <>
          {bolum("Kimin işleri", kisiSirasi.map((c) => secenek(c.id, c.ad, seciliKisi === c.id, () => kisiSec(c.id))), "kisi")}
          {bolum("Ekran düzeni", GORUNUMLER.map((g) => secenek(g.k, g.ad, gorunum === g.k, () => yaz(g.k))), "duzen")}
          {bolum("Sıralama", siralama, "siralama")}
          {bolum("Gruplama", (
            <>
              {secenek("durum", "Duruma göre", !kisiyeGore, () => grupYaz(""))}
              {secenek("kisi", "Sorumluya göre", kisiyeGore, () => grupYaz("kisi"))}
            </>
          ), "gruplama")}
          {bolum("Alt gruplama", ALT_GRUPLAR.map((a) => secenek(a.k || "yok", a.ad, altAlan === a.k, () => altSec(a.k))), "altgrup")}
          {bolum("Koşullu renk", <RenkAyari kurallar={renkKurallari} yaz={renkYaz} />)}
          {bolum("Tasnif", suzgecler, "tasnif")}
          {bolum("Tamamlananlar", secenek("tamam", "Tamamlananları da göster", tamamlananlar, () => tamamlananSec(!tamamlananlar)), "tamamlanan")}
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
          {bolum("Sorumlu", kisiler.map((c) => secenek(c.id, c.adSoyad, secili.sorumluId === c.id, () => sorumluAta(secili, c.id))))}
          {bolum("Süreç aşaması", [...SUREC_ASAMALARI.map((x) => secenek(x.anahtar, x.ad, secili.surecAsamasi === x.anahtar, () => asamaAta(secili.id, x.anahtar))), secenek("yok", "Belirtilmedi", !secili.surecAsamasi, () => asamaAta(secili.id, ""))])}
          {bolum("Öncelik", [...ONCELIKLER.map((x) => secenek(x.anahtar, x.ad, secili.oncelik === x.anahtar, () => oncelikAta(secili.id, x.anahtar))), secenek("yok", "Yok", !secili.oncelik, () => oncelikAta(secili.id, ""))])}
          {bolum("Sınıf", [...SINIFLAR.map((x) => secenek(x.anahtar, x.ad, secili.sinif === x.anahtar, () => sinifAta(secili.id, x.anahtar))), secenek("yok", "Sınıfsız", !secili.sinif, () => sinifAta(secili.id, ""))])}
          <div className="flex flex-wrap items-center gap-2">
            {secili.durum !== "TAMAMLANDI" && <OdakDugmesi isId={secili.id} odakta={odakIdleri.includes(secili.id)} />}
            <Link href={gorevHref(secili.id)} scroll={false} onClick={() => setSeciliId("")} className={dugme}>Ayrıntıyı aç</Link>
            {secili.dosya && <Link href={`/kokpit/dava-dosyalari/${secili.dosya.id}?sekme=gorevler`} className={dugme}>Dosyaya git</Link>}
          </div>
        </>
      ))}
    </div>
  );
}
