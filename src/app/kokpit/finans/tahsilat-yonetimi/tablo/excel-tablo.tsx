"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { eslesmeyeniCoz, hucreGecmisi, type GecmisKaydi } from "@/modules/tahsilat/lib/duzeltme-actions";
import { harf, kaydir } from "@/modules/tahsilat/lib/formul";
import { sade } from "@/modules/tahsilat/lib/oku";
import { digerSutun, GRUPLAR, ISARETLER, SUTUN, SUTUNLAR, sutunBul, type Deger, type Sutun, type SutunGrubu } from "@/modules/tahsilat/lib/tablo-sutunlari";
import * as depo from "./depo";
import { DagilimPaneli, SutunMenusu, TabloSatiri } from "./excel-parcalari";
import { degerYaz, metinEni, Motor, sayisal, sayiYaz, type GridSatir, type Secenekler } from "./motor";
import s from "./excel.module.css";

type Props = {
  satirlar: GridSatir[];
  diger: string[];
  liste: "GENEL" | "SIGORTA";
  donem: string;
  yeniDonem: string;
  aylar: string[];
  yetkili: boolean;
  sec: Secenekler;
  uretim: number;
  ara: string;
  kaldirilan: { id: string; ad: string }[];
  eslesmeyen: { id: string; ad: string; hucreler: [string, Deger][] }[];
  sheetHatasi: boolean;
  children: React.ReactNode;
};
type Islem = { id: string; k: string; eski: Deger | undefined; yeni: Deger | undefined };
type Oge = { tip: "satir"; r: number } | { tip: "grup"; ad: string; anahtar: string; satirlar: number[]; kapali: boolean };
type Alan = { r: number; c: number; r2: number; c2: number };
type Girdi = { r: number; c: number; ilk?: string; serbest?: boolean };

const DUZENLER: { k: depo.Duzen; ad: string }[] = [
  { k: "A", ad: "Tam" },
  { k: "B", ad: "Sade" },
  { k: "C", ad: "Gruplu" },
];
const VARSAYILAN_KAPALI: Record<depo.Duzen, SutunGrubu[]> = { A: ["Diğer"], B: ["Dağılım", "Prim ve SMM", "Diğer"], C: ["Prim ve SMM", "Diğer"] };
const TEMSILCI: Partial<Record<SutunGrubu, string>> = { Ödeme: "muvekkil", Dağılım: "fark", "Prim ve SMM": "ilgili" };
const GRUPLAMA: [string, string][] = [["muvekkil", "Müvekkile göre"], ["kanal", "Kanala göre"], ["odemeTuru", "Türe göre"], ["ilgili", "İlgili kişiye göre"], ["mecra", "Banka / nakit"], ["donem", "Aya göre"]];
const MECRA_ADI = { BANKA: "Banka", NAKIT: "Nakit", BELIRSIZ: "Kanalı yazılmamış" } as const;
const GORUNUMLER: [string, string][] = [["", "Bütün satırlar"], ["isaretsiz", "Ne Objekt'e ne cariye işlenmiş"], ["fark", "Dağıtımı tutmayanlar"], ["degisen", "Kokpit'te değişenler"], ["banka", "Yalnız banka"], ["nakit", "Yalnız nakit"], ["mecrasiz", "Kanalı yazılmamış"], ["cift", "İki kez yazılmış olabilir"]];
const BOS_SATIR = 5;
const NO_SUTUNU = 44;
const ayAdi = (d: string, yil = true) => new Date(`${d}-01T00:00:00Z`).toLocaleDateString("tr-TR", { month: "long", ...(yil ? { year: "numeric" } : {}), timeZone: "UTC" });
const zamanYaz = (z: string) => new Date(z).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const ekranAbone = (f: () => void) => {
  addEventListener("resize", f);
  return () => removeEventListener("resize", f);
};
const ekranAl = () => `${innerWidth <= 760 ? 1 : 0}|${innerHeight}|${parseFloat(getComputedStyle(document.documentElement).fontSize) || 16}`;
const ekranSunucu = () => "0|900|16";

// Excel ve Google Sheets'ten kopyalanan alan: sekmeyle ayrılmış, satır içeren hücre tırnak içinde.
function yapistirilanOku(m: string): string[][] {
  const t: string[][] = [[]];
  let h = "";
  let tirnak = false;
  for (let i = 0; i < m.length; i++) {
    const x = m[i];
    if (tirnak) {
      if (x === '"' && m[i + 1] === '"') h += m[++i];
      else if (x === '"') tirnak = false;
      else h += x === "\n" ? " " : x;
    } else if (x === '"' && h === "") tirnak = true;
    else if (x === "\t" || x === "\n") {
      t[t.length - 1].push(h);
      h = "";
      if (x === "\n") t.push([]);
    } else if (x !== "\r") h += x;
  }
  t[t.length - 1].push(h);
  if (t.length > 1 && t[t.length - 1].every((x) => x === "")) t.pop();
  return t;
}
function girdiyeYaz(g: HTMLInputElement, imlecOncesi: string, sonrasi: string) {
  g.value = imlecOncesi + sonrasi;
  g.setSelectionRange(imlecOncesi.length, imlecOncesi.length);
}
let pano: { metin: string; ham: string[][]; r: number; c: number } | null = null;

function HucreGirdisi({ sutun, ilk, deger, secenekler, oneriler, son, yeniDeger }: { sutun: Sutun; ilk: string | undefined; deger: string; secenekler: [string, string][] | null; oneriler: string[]; son: (metin: string | null, dy: number, dx: number, cikis: boolean) => boolean; yeniDeger: (() => void) | null }) {
  const bitti = useRef(false);
  const bitir = (metin: string | null, dy: number, dx: number, cikis = false) => {
    if (bitti.current) return;
    bitti.current = true;
    if (!son(metin, dy, dx, cikis)) bitti.current = false;
  };
  const tus = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      bitir(e.currentTarget.value, e.shiftKey ? -1 : 1, 0);
    } else if (e.key === "Tab") {
      e.preventDefault();
      bitir(e.currentTarget.value, 0, e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape") bitir(null, 0, 0);
  };
  if (secenekler)
    return (
      <select
        className={s.hucreGirdi}
        aria-label={sutun.ad}
        defaultValue={deger}
        autoFocus
        onKeyDown={tus}
        onBlur={(e) => bitir(e.target.value, 0, 0, true)}
        onChange={(e) => {
          if (e.target.value !== "\u0001") return bitir(e.target.value, 0, 0);
          bitti.current = true;
          yeniDeger?.();
        }}
      >
        <option value="">(boş)</option>
        {secenekler.map(([k, ad]) => (
          <option key={k} value={k}>
            {ad}
          </option>
        ))}
        {yeniDeger && <option value={"\u0001"}>+ Yeni değer yaz</option>}
      </select>
    );
  return (
    <>
      <input
        className={s.hucreGirdi}
        aria-label={sutun.ad}
        defaultValue={ilk ?? deger}
        autoFocus
        autoComplete="off"
        list={oneriler.length ? "tahsilat-oneri" : undefined}
        inputMode={sutun.tip === "sayi" ? "text" : undefined}
        data-formul={sutun.tip === "sayi" ? "1" : undefined}
        style={sutun.tip === "sayi" ? { textAlign: "right" } : undefined}
        onFocus={(e) => ilk === undefined && e.target.select()}
        onKeyDown={tus}
        onBlur={(e) => bitir(e.target.value, 0, 0, true)}
      />
      {oneriler.length > 0 && (
        <datalist id="tahsilat-oneri">
          {oneriler.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      )}
    </>
  );
}

export function ExcelTablo({ satirlar, diger, liste, donem, yeniDonem, aylar, yetkili, sec, uretim, ara: ilkAra, kaldirilan, eslesmeyen, sheetHatasi, children }: Props) {
  const router = useRouter();
  const [aciliyor, ac] = useTransition();
  const durum = useSyncExternalStore(depo.abone, depo.durumAl, depo.bosDurum);
  const ayarHam = useSyncExternalStore(depo.ayarAbone, depo.ayarAl, () => "");
  const [dar, ekranBoyu, punto] = useSyncExternalStore(ekranAbone, ekranAl, ekranSunucu).split("|").map(Number);
  const oran = punto / 16;
  const boy = Math.round((dar ? 34 : 27) * oran);
  const ustBoy = Math.round(26 * oran);
  const altBoy = Math.round(32 * oran);
  const noEni = Math.round(NO_SUTUNU * oran);

  const ayar = useMemo(() => depo.ayarCoz(ayarHam), [ayarHam]);
  const duzen = ayar.d;
  const [bosKimlikler] = useState(() => (yetkili ? Array.from({ length: 400 }, () => crypto.randomUUID()).map((x) => `y:${x}`) : []));
  const [ara, setAra] = useState(ilkAra);
  const [gorunum, setGorunum] = useState("");
  const [suzgec, setSuzgec] = useState<Record<string, Set<string>>>({});
  const [siralama, setSiralama] = useState<{ c: number; yon: 1 | -1 } | null>(null);
  const [grupSecimi, setGrupSecimi] = useState<string | null>(null);
  const [grupHali, setGrupHali] = useState<{ kapali: boolean; istisna: Set<string> }>({ kapali: false, istisna: new Set() });
  const [alan, setAlan] = useState<Alan>({ r: 0, c: 0, r2: 0, c2: 0 });
  const [girdi, setGirdi] = useState<Girdi | null>(null);
  const [menu, setMenu] = useState<{ c: number; x: number; y: number } | null>(null);
  const [bildirim, setBildirim] = useState<{ metin: string; gelenParalar?: boolean } | null>(null);
  const [geriYigin, setGeriYigin] = useState<Islem[][]>([]);
  const [ileriYigin, setIleriYigin] = useState<Islem[][]>([]);
  const [gecmis, setGecmis] = useState<{ ad: string; k: string; liste: GecmisKaydi[] | null } | null>(null);
  const [listeAcik, setListeAcik] = useState(false);
  const [ust, setUst] = useState(0);
  const izgara = useRef<HTMLDivElement>(null);
  const surukle = useRef<{ tip: "sec" | "dol"; r: number } | null>(null);
  const isaret = useRef<{ girdi: HTMLInputElement; on: string; ref: string; son: string; r: number; c: number } | null>(null);

  const grup = grupSecimi ?? (duzen === "C" ? "muvekkil" : "");
  const kapali = useMemo(() => new Set(ayar.k[duzen] ?? VARSAYILAN_KAPALI[duzen].filter((g) => liste !== "SIGORTA" || g !== "Diğer")), [ayar, duzen, liste]);
  const sutunlar = useMemo(() => [...SUTUNLAR, ...diger.map(digerSutun)], [diger]);
  const kolonlar = useMemo(
    () => sutunlar.flatMap((x, i) => (!kapali.has(x.grup) || x.k === (TEMSILCI[x.grup] ?? sutunlar.find((y) => y.grup === x.grup)!.k) ? [i] : [])),
    [sutunlar, kapali],
  );

  // Sunucudan gelen satırlar + bu ekranda yazılmış, henüz oraya yansımamış hücreler
  const surum = durum.surum;
  const satirEklenir = yetkili && (donem !== "tumu" || liste === "SIGORTA");
  const { hepsi, doluSayisi } = useMemo(() => {
    const yeni = depo.gecerliler(uretim);
    const uygula = (x: GridSatir): GridSatir | null => {
      const y = yeni.get(x.id);
      if (!y) return x;
      if (y.get("_sil") !== undefined) return null;
      const v = { ...x.v };
      const a = { ...x.a };
      for (const [k, d] of y) {
        if (k === "_sil") continue;
        if (d === undefined) {
          if (k in a) v[k] = a[k];
          else if (x.t === "Y") delete v[k];
          delete a[k];
        } else {
          if (x.t !== "Y" && !(k in a)) a[k] = v[k] ?? "";
          v[k] = d;
        }
      }
      return { ...x, v, a };
    };
    const l = satirlar.map(uygula).filter((x): x is GridSatir => !!x);
    const bosSatir = (id: string): GridSatir => ({ id, v: {}, a: {}, t: "Y", donem: donem === "tumu" ? yeniDonem : donem, yer: null, bagli: null, cift: false, mecra: "BELIRSIZ", kilit: [] });
    const bilinen = new Set(satirlar.map((x) => x.id));
    const kullanilan = new Set<string>();
    if (satirEklenir)
      for (const [id, y] of yeni) {
        if (!id.startsWith("y:") || bilinen.has(id) || ![...y].some(([k, d]) => k !== "_sil" && d !== undefined)) continue;
        const d = depo.yeniSatirDonemi(id);
        if (!d || d.liste !== liste || (donem !== "tumu" && d.donem !== donem)) continue;
        kullanilan.add(id);
        const x = uygula(bosSatir(id));
        if (x) l.push(x);
      }
    const dolu = l.length;
    if (satirEklenir) l.push(...bosKimlikler.filter((id) => !bilinen.has(id) && !kullanilan.has(id)).slice(0, BOS_SATIR).map(bosSatir));
    return { hepsi: l, doluSayisi: dolu };
    // surum: depo değişince yeniden hesaplanır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satirlar, uretim, surum, donem, yeniDonem, liste, bosKimlikler, satirEklenir]);
  const motor = useMemo(() => new Motor(hepsi, sutunlar), [hepsi, sutunlar]);

  const secenekler = useMemo((): Secenekler => {
    const ekle = (k: "kanal" | "odemeTuru") => {
      const l = [...sec[k]];
      const var_ = new Set(l.map(sade));
      for (const x of motor.satirlar) {
        const v = x.v[k];
        if (typeof v === "string" && v && k in x.a && !var_.has(sade(v))) {
          var_.add(sade(v));
          l.push(v);
        }
      }
      return l;
    };
    return { kanal: ekle("kanal"), odemeTuru: ekle("odemeTuru") };
  }, [sec, motor]);

  // Süzgeç ve sıralama yazarken yeniden uygulanmaz (Excel'deki gibi): düzeltilen satır elin altından kaçmaz.
  const suzulen = useMemo(() => {
    const q = sade(ara);
    const c = (k: string) => motor.sutunSirasi(k);
    const acik = (v: Deger | undefined) => v === "" || v === "ISLENMEDI";
    const uyar = (r: number): boolean => {
      const x = motor.satirlar[r];
      switch (gorunum) {
        case "isaretsiz":
          return motor.adli(r) && typeof x.v.tutar === "number" && acik(x.v.cari) && (x.t === "K" || acik(x.v.objekt));
        case "fark":
          return motor.adli(r) && motor.deger(r, c("fark")) !== "" && motor.deger(r, c("fark")) !== 0;
        case "degisen":
          return x.t === "Y" || Object.keys(x.a).length > 0;
        case "banka":
          return motor.mecra(r) === "BANKA";
        case "nakit":
          return motor.mecra(r) === "NAKIT";
        case "mecrasiz":
          return motor.mecra(r) === "BELIRSIZ";
        case "cift":
          return x.cift;
        default:
          return true;
      }
    };
    const suzulu = !!q || !!gorunum || Object.keys(suzgec).length > 0 || !!siralama || !!grup;
    const l = motor.satirlar
      .map((_, r) => r)
      .filter((r) => (r < doluSayisi || !suzulu) && uyar(r) && Object.entries(suzgec).every(([k, d]) => d.has(motor.goster(r, c(k)))) && (!q || motor.sutunlar.some((x, i) => x.tip !== "hesap" && sade(motor.goster(r, i)).includes(q))));
    if (siralama) {
      const an = new Map(l.map((r) => [r, motor.siralamaAnahtari(r, siralama.c)]));
      l.sort((x, y) => {
        const [a, b] = [an.get(x)!, an.get(y)!];
        // Boş hücre her iki yönde de sonda kalır.
        if (a === "" || b === "") return a === b ? x - y : a === "" ? 1 : -1;
        return siralama.yon * (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "tr", { numeric: true })) || x - y;
      });
    }
    return l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satirlar, hepsi.length, sutunlar, ara, gorunum, suzgec, siralama, grup]);

  const ogeler = useMemo((): Oge[] => {
    const l = suzulen.filter((r) => r < motor.satirlar.length);
    if (!grup) return l.map((r) => ({ tip: "satir", r }));
    const m = new Map<string, { ad: string; satirlar: number[] }>();
    for (const r of l) {
      const x = motor.satirlar[r];
      const ad = grup === "mecra" ? MECRA_ADI[motor.mecra(r)] : grup === "donem" ? (x.donem ? ayAdi(x.donem) : "Ayı yazılmamış") : motor.goster(r, motor.sutunSirasi(grup)) || "(boş)";
      const a = sade(ad);
      const g = m.get(a);
      if (g) g.satirlar.push(r);
      else m.set(a, { ad, satirlar: [r] });
    }
    return [...m].flatMap(([anahtar, g]): Oge[] => {
      const k = grupHali.kapali !== grupHali.istisna.has(anahtar);
      return [{ tip: "grup", anahtar, ...g, kapali: k }, ...(k ? [] : g.satirlar.map((r): Oge => ({ tip: "satir", r })))];
    });
  }, [suzulen, motor, grup, grupHali]);
  const gorSatirlar = useMemo(() => ogeler.flatMap((o) => (o.tip === "satir" ? [o.r] : [])), [ogeler]);
  const yeri = useMemo(() => new Map(gorSatirlar.map((r, i) => [r, i])), [gorSatirlar]);
  const ogeYeri = useMemo(() => new Map(ogeler.flatMap((o, i) => (o.tip === "satir" ? [[o.r, i] as const] : []))), [ogeler]);

  const toplamlar = useMemo(() => {
    const l = suzulen.filter((r) => r < doluSayisi);
    const tutar = motor.sutunSirasi("tutar");
    const m = { BANKA: 0, NAKIT: 0, BELIRSIZ: 0 };
    for (const r of l) if (motor.adli(r)) m[motor.mecra(r)] += Math.round(motor.sayi(r, tutar) * 100);
    return {
      adet: l.length,
      adsiz: l.filter((r) => !motor.adli(r) && motor.sayi(r, tutar) !== 0).length,
      sutun: new Map(motor.sutunlar.flatMap((x, c) => (sayisal(x) ? [[c, motor.toplam(l, c)] as const] : []))),
      mecra: m,
      cift: motor.satirlar.filter((x) => x.cift).length,
    };
  }, [suzulen, motor, doluSayisi]);

  // Sütunlar içeriğe göre açılır; uzun metin kesilmez, satır gerektiği kadar yükselir.
  const enler = useMemo(() => {
    const l = suzulen.filter((r) => r < doluSayisi);
    return motor.sutunlar.map((x, c) => {
      if (c === 0 && dar) return Math.round(130 * oran);
      const sayi = sayisal(x);
      const enCok = sayi ? 999 : x.k === "not" ? 280 : x.k === "dosyaNo" ? 170 : x.k === "odemeTuru" ? 290 : 200;
      let en = metinEni(x.ad) + 46;
      for (const r of l) {
        if (!sayi && en >= enCok) break;
        const m = motor.goster(r, c);
        if (m) en = Math.max(en, metinEni(m) + (x.k === "odemeTuru" ? 28 : 18));
      }
      if (sayi) en = Math.max(en, metinEni(sayiYaz(toplamlar.sutun.get(c) ?? 0)) + 20);
      return Math.round(Math.max(Math.min(en, enCok), metinEni(x.ad) + 46) * oran);
    });
  }, [motor, suzulen, doluSayisi, toplamlar, dar, oran]);
  // Satırların üst kenarları (px): yalnız ekranda görünen satırlar çizilir.
  const kenarlar = useMemo(() => {
    const satirBoyu = (metin: string, en: number, pay = 16) => {
      const oranli = (metinEni(metin) * oran) / (en - pay * oran);
      return oranli <= 1 ? 1 : Math.ceil(oranli * 1.12);
    };
    const metinler = kolonlar.filter((c) => !sayisal(motor.sutunlar[c]));
    const k = [0];
    for (const o of ogeler) {
      let n = 1;
      if (o.tip === "grup") n = satirBoyu(`${o.ad} (${o.satirlar.length})`, enler[0]);
      else if (o.r < doluSayisi) for (const c of metinler) n = Math.max(n, satirBoyu(motor.goster(o.r, c), enler[c], motor.sutunlar[c].k === "odemeTuru" ? 26 : 16));
      k.push(k[k.length - 1] + Math.max(boy, Math.round((n * 17 + 8) * oran)));
    }
    return k;
  }, [ogeler, kolonlar, motor, enler, boy, oran, doluSayisi]);

  const kirp = (r: number) => (yeri.has(r) ? r : (gorSatirlar[0] ?? 0));
  const kolonYeri = (c: number) => Math.max(0, kolonlar.indexOf(c));
  const akR = kirp(alan.r);
  const akC = kolonlar.includes(alan.c) ? alan.c : 0;
  const sonR = kirp(alan.r2);
  const sonC = kolonlar.includes(alan.c2) ? alan.c2 : akC;
  const [y1, y2] = [yeri.get(akR) ?? 0, yeri.get(sonR) ?? 0].sort((a, b) => a - b);
  const [x1, x2] = [kolonYeri(akC), kolonYeri(sonC)].sort((a, b) => a - b);
  const seciliSatirlar = () => gorSatirlar.slice(y1, y2 + 1);
  const seciliKolonlar = () => kolonlar.slice(x1, x2 + 1);
  const cokluSecim = y1 !== y2 || x1 !== x2;
  const aktifSatir = motor.satirlar[akR];
  const aktifSutun = motor.sutunlar[akC];

  const istatistik = useMemo(() => {
    if (y1 === y2 && x1 === x2) return null;
    let dolu = 0;
    let [n, t, enAz, enCok] = [0, 0, Infinity, -Infinity];
    for (const r of gorSatirlar.slice(y1, y2 + 1))
      for (const c of kolonlar.slice(x1, x2 + 1)) {
        const d = motor.deger(r, c);
        if (d !== "" && d !== null) dolu++;
        if (typeof d === "number") {
          n++;
          t += Math.round(d * 100);
          enAz = Math.min(enAz, d);
          enCok = Math.max(enCok, d);
        }
      }
    return { dolu, n, toplam: t / 100, enAz, enCok };
  }, [motor, gorSatirlar, kolonlar, x1, x2, y1, y2]);

  useEffect(() => {
    const uyar = (e: BeforeUnloadEvent) => {
      if (depo.durumAl().bekleyen > 0) e.preventDefault();
    };
    addEventListener("beforeunload", uyar);
    return () => removeEventListener("beforeunload", uyar);
  }, []);
  // Eşitleme satırı değiştirdiyse yazılan hücre kaybolmuş sayılır; taze liste okunur ve söylenir.
  const kayip = durum.kayip;
  const kayipOnce = useRef(kayip);
  useEffect(() => {
    if (kayip === kayipOnce.current) return;
    kayipOnce.current = kayip;
    router.refresh();
  }, [kayip, router]);
  useEffect(() => {
    if (!menu) return;
    const kapat = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest?.("[data-menu]")) setMenu(null);
    };
    document.addEventListener("pointerdown", kapat);
    document.addEventListener("keydown", kapat);
    return () => {
      document.removeEventListener("pointerdown", kapat);
      document.removeEventListener("keydown", kapat);
    };
  }, [menu]);

  const odakla = () => izgara.current?.focus({ preventScroll: true });
  function gorunurYap(r: number, c: number) {
    const z = izgara.current;
    const i = ogeYeri.get(r);
    if (!z || i === undefined) return;
    const bas = ustBoy + altBoy;
    const [y, alt] = [kenarlar[i], kenarlar[i + 1]];
    if (y < z.scrollTop) z.scrollTop = y;
    else if (alt > z.scrollTop + z.clientHeight - bas - boy - 16) z.scrollTop = alt - (z.clientHeight - bas - boy - 16);
    const j = kolonYeri(c);
    if (j === 0) z.scrollLeft = 0;
    else {
      const sol = kolonlar.slice(1, j).reduce((t, k) => t + enler[k], 0);
      const gorunen = z.clientWidth - noEni - enler[kolonlar[0]];
      if (sol < z.scrollLeft) z.scrollLeft = sol;
      else if (sol + enler[c] > z.scrollLeft + gorunen) z.scrollLeft = Math.min(sol, sol + enler[c] - gorunen + 8);
    }
  }
  function secimYap(a: Alan, kaydirma = true) {
    setAlan(a);
    setBildirim(null);
    setGecmis(null);
    if (kaydirma) gorunurYap(a.r2, a.c2);
  }
  function git(dy: number, dx: number, genislet = false) {
    const [r, c] = genislet ? [sonR, sonC] : [akR, akC];
    const yr = gorSatirlar[Math.min(gorSatirlar.length - 1, Math.max(0, (yeri.get(r) ?? 0) + dy))] ?? 0;
    const yc = kolonlar[Math.min(kolonlar.length - 1, Math.max(0, kolonYeri(c) + dx))];
    secimYap(genislet ? { r: akR, c: akC, r2: yr, c2: yc } : { r: yr, c: yc, r2: yr, c2: yc });
  }

  function uygula(l: Islem[], yon: "eski" | "yeni") {
    setBildirim(null);
    depo.yaz(l.map((x) => ({ id: x.id, k: x.k, v: x[yon], liste, donem: yeniDonem })));
    // Geri gelen satır sunucudan yeniden okunur.
    if (l.some((x) => x.k === "_sil" && x[yon] === undefined)) depo.bosalinca(() => router.refresh());
  }
  function islemYap(l: Islem[]) {
    if (!l.length) return;
    setGeriYigin((g) => [...g.slice(-199), l]);
    setIleriYigin([]);
    uygula(l, "yeni");
  }
  // Hücrelere yazar; kaynaktaki değerle aynı olan düzeltme kendiliğinden kalkar.
  function hucreleriYaz(hedef: { r: number; c: number; v: Deger }[], m = motor) {
    const l: Islem[] = [];
    for (const { r, c, v } of hedef) {
      const x = m.satirlar[r];
      const k = m.sutunlar[c].k;
      const duzeltilmis = x.t === "Y" || k in x.a;
      const eski = duzeltilmis ? x.v[k] : undefined;
      const asil = x.t === "Y" ? "" : k in x.a ? x.a[k] : (x.v[k] ?? "");
      const yeni = v === asil ? undefined : v;
      if (eski === yeni) continue;
      l.push({ id: x.id, k, eski, yeni });
      // Aynı paranın gizli Kokpit kaydına yazılmış değer varsa o da kalkmalı, yoksa geri görünür.
      if (yeni === undefined && x.bagli) l.push({ id: x.bagli, k, eski, yeni: undefined });
    }
    islemYap(l);
  }
  function metinleriYaz(hedef: { r: number; c: number; metin: string }[], serbest = false, m = motor): boolean {
    const tamam: { r: number; c: number; v: Deger }[] = [];
    const hatalar: string[] = [];
    let kilitli = false;
    for (const h of hedef) {
      const x = m.cevir(h.r, h.c, h.metin, secenekler, serbest);
      if ("v" in x) tamam.push({ r: h.r, c: h.c, v: x.v });
      else {
        hatalar.push(x.hata);
        kilitli ||= m.satirlar[h.r]?.kilit.includes(m.sutunlar[h.c]?.k);
      }
    }
    hucreleriYaz(tamam, m);
    setBildirim(hatalar.length === 0 ? null : { metin: hatalar.length === 1 ? hatalar[0] : `${hatalar.length} hücre yazılmadı: ${[...new Set(hatalar)].slice(0, 2).join(" ")}`, gelenParalar: kilitli });
    return hatalar.length === 0;
  }
  function geri() {
    const l = geriYigin.at(-1);
    if (!l) return;
    setGeriYigin(geriYigin.slice(0, -1));
    setIleriYigin([...ileriYigin, l]);
    uygula([...l].reverse(), "eski");
  }
  function yinele() {
    const l = ileriYigin.at(-1);
    if (!l) return;
    setIleriYigin(ileriYigin.slice(0, -1));
    setGeriYigin([...geriYigin, l]);
    uygula(l, "yeni");
  }

  function duzenle(ilk?: string) {
    if (!yetkili || !aktifSatir) return;
    if (aktifSutun.tip === "hesap") return setBildirim({ metin: "Fark = Tutar eksi dağıtılan kalemler. Kendiliğinden hesaplanır." });
    if (aktifSatir.kilit.includes(aktifSutun.k)) return setBildirim({ metin: `${aktifSutun.ad} bu satırda Gelen Paralar ekranından düzeltilir.`, gelenParalar: true });
    setAlan({ r: akR, c: akC, r2: akR, c2: akC });
    setBildirim(null);
    gorunurYap(akR, akC);
    setGirdi({ r: akR, c: akC, ilk: aktifSutun.tip === "secim" ? undefined : ilk });
  }
  function girdiBitti(metin: string | null, dy: number, dx: number, cikis: boolean): boolean {
    if (!girdi) return true;
    const tamam = metin === null || metin === motor.ham(girdi.r, girdi.c) || metinleriYaz([{ r: girdi.r, c: girdi.c, metin }], girdi.serbest);
    // Enter'da hatalı değer düzeltilsin diye hücre açık kalır; başka yere tıklanınca eski değer kalır.
    if (!tamam && !cikis) return false;
    setGirdi(null);
    if (!cikis) odakla();
    if (dy || dx) git(dy, dx);
    return true;
  }
  const bosalt = () => yetkili && metinleriYaz(seciliSatirlar().flatMap((r) => seciliKolonlar().map((c) => ({ r, c, metin: "" }))));
  function doldur(kaynak: number, hedefler: number[]) {
    if (!yetkili || !hedefler.length) return;
    metinleriYaz(hedefler.flatMap((r) => seciliKolonlar().map((c) => ({ r, c, metin: kaydir(motor.ham(kaynak, c), r - kaynak, 0) }))).map((x) => ({ ...x, metin: motor.ham(kaynak, x.c).startsWith("=") ? x.metin : motor.ham(kaynak, x.c) })), true);
  }
  function asagiDoldur() {
    const l = seciliSatirlar();
    if (l.length > 1) doldur(l[0], l.slice(1));
    else if (y1 > 0) doldur(gorSatirlar[y1 - 1], l);
  }
  function kopyala(e: React.ClipboardEvent, kes = false) {
    if (girdi || (e.target as HTMLElement).tagName === "INPUT") return;
    e.preventDefault();
    const [rs, cs] = [seciliSatirlar(), seciliKolonlar()];
    const metin = rs.map((r) => cs.map((c) => motor.goster(r, c)).join("\t")).join("\n");
    pano = { metin, ham: rs.map((r) => cs.map((c) => motor.ham(r, c))), r: rs[0], c: cs[0] };
    e.clipboardData.setData("text/plain", metin);
    if (kes) bosalt();
  }
  function yapistir(e: React.ClipboardEvent) {
    if (girdi || (e.target as HTMLElement).tagName === "INPUT" || !yetkili) return;
    e.preventDefault();
    const metin = e.clipboardData.getData("text/plain").replace(/\r\n/g, "\n");
    const icten = pano && pano.metin === metin.replace(/\n$/, "") ? pano : null;
    const v = icten ? icten.ham : yapistirilanOku(metin);
    const cozum = (d: string, r: number, c: number, i: number, j: number) => (icten && d.startsWith("=") ? kaydir(d, r - (icten.r + i), c - (icten.c + j)) : d);
    if (v.length === 1 && v[0].length === 1) return void metinleriYaz(seciliSatirlar().flatMap((r) => seciliKolonlar().map((c) => ({ r, c, metin: cozum(v[0][0], r, c, 0, 0) }))));
    let m = motor;
    const hedefler = gorSatirlar.slice(y1, y1 + v.length);
    // Yapıştırılan alan tablonun altına taşıyorsa eksik satırlar eklenir.
    const eksik = v.length - hedefler.length;
    if (eksik > 0 && gorSatirlar.at(-1) === motor.satirlar.length - 1 && satirEklenir) {
      const var_ = new Set(motor.satirlar.map((x) => x.id));
      const ek = bosKimlikler.filter((id) => !var_.has(id)).slice(0, eksik).map((id): GridSatir => ({ ...motor.satirlar[motor.satirlar.length - 1], id, v: {}, a: {} }));
      hedefler.push(...ek.map((_, i) => motor.satirlar.length + i));
      m = new Motor([...motor.satirlar, ...ek], sutunlar);
    }
    const l = hedefler.flatMap((r, i) => v[i].flatMap((d, j) => (kolonlar[x1 + j] === undefined ? [] : [{ r, c: kolonlar[x1 + j], metin: cozum(d, r, kolonlar[x1 + j], i, j) }])));
    metinleriYaz(l, !!icten, m);
    setAlan({ r: hedefler[0], c: kolonlar[x1], r2: hedefler.at(-1)!, c2: kolonlar[Math.min(kolonlar.length - 1, x1 + Math.max(...v.map((x) => x.length)) - 1)] });
  }
  function satirKaldir() {
    const l = seciliSatirlar().map((r) => motor.satirlar[r]).filter((x) => x.t !== "Y" || Object.keys(x.v).length > 0);
    const k = l.filter((x) => x.t === "K").length;
    islemYap(l.filter((x) => x.t !== "K").map((x) => ({ id: x.id, k: "_sil", eski: undefined, yeni: 1 })));
    setAlan({ r: akR, c: akC, r2: akR, c2: akC });
    setBildirim(k ? { metin: `${k} satır Kokpit'e girilmiş gelen para olduğu için buradan kaldırılmaz.`, gelenParalar: true } : { metin: `${l.length} satır kaldırıldı. Geri al (↶) ya da Liste menüsünden döner.` });
  }
  function toplaYaz() {
    if (aktifSutun.tip !== "sayi" || aktifSutun.k === "tutar" || y1 === 0) return setBildirim({ metin: "Toplamı yazmak istediğiniz dağılım ya da prim hücresini seçin; üstündeki sayılar toplanır." });
    const ust = gorSatirlar[0];
    metinleriYaz([{ r: akR, c: akC, metin: `=TOPLA(${harf(akC)}${Math.min(ust, akR - 1) + 1}:${harf(akC)}${akR})` }]);
  }
  function yeniSatir() {
    if (!satirEklenir) return setBildirim({ metin: "Satır eklemek için alttan bir ay seçin." });
    setAra("");
    setGorunum("");
    setSuzgec({});
    setSiralama(null);
    setGrupSecimi("");
    setAlan({ r: doluSayisi, c: 0, r2: doluSayisi, c2: 0 });
    setBildirim({ metin: "Boş satıra yazmaya başlayın, kendiliğinden kaydedilir." });
    requestAnimationFrame(() => {
      const z = izgara.current;
      if (z) z.scrollTop = z.scrollHeight;
      z?.focus({ preventScroll: true });
    });
  }
  function duzenSec(d: depo.Duzen) {
    depo.ayarYaz({ ...ayar, d });
    setGrupSecimi(null);
    setGrupHali({ kapali: d === "C", istisna: new Set() });
  }
  function grupKapat(g: SutunGrubu) {
    const y = new Set(kapali);
    if (!y.delete(g)) y.add(g);
    depo.ayarYaz({ ...ayar, k: { ...ayar.k, [duzen]: [...y] as string[] } });
  }

  // --- Fare ve klavye ---
  const hucreBul = (e: React.PointerEvent) => {
    const td = (e.target as Element).closest<HTMLElement>("td[data-r]");
    return td ? { r: Number(td.dataset.r), c: td.dataset.c === undefined ? null : Number(td.dataset.c) } : null;
  };
  const basvuru = (r: number, c: number) => `${harf(c)}${r + 1}`;
  function basildi(e: React.PointerEvent) {
    const h = hucreBul(e);
    if (!h || e.button > 0) return;
    // Formül yazılırken tıklanan hücre formüle girer.
    const g = document.activeElement;
    if (h.c !== null && g instanceof HTMLInputElement && g.dataset.formul && g.value.startsWith("=") && !(girdi?.r === h.r && girdi.c === h.c)) {
      const once = g.value.slice(0, g.selectionStart ?? g.value.length);
      const o = isaret.current;
      const on = o && o.girdi === g && once === o.on + o.ref ? o.on : /[=(+\-*/;:<>&^]$/.test(once) ? once : null;
      if (on !== null) {
        e.preventDefault();
        const son = g.value.slice(once.length);
        const ref = basvuru(h.r, h.c);
        isaret.current = { girdi: g, on, ref, son, r: h.r, c: h.c };
        girdiyeYaz(g, on + ref, son);
        surukle.current = { tip: "sec", r: -1 };
        return;
      }
    }
    if (girdi && girdi.r === h.r && girdi.c === h.c) return;
    if (girdi || (g instanceof HTMLInputElement && g.dataset.formul)) (g as HTMLElement | null)?.blur?.();
    const fare = e.pointerType === "mouse";
    if ((e.target as HTMLElement).dataset.tutamac) {
      e.preventDefault();
      surukle.current = { tip: "dol", r: h.r };
      return;
    }
    // Telefonda seçili hücreye ikinci dokunuş yazma kutusunu açar.
    if (!fare && h.c === akC && h.r === akR && !cokluSecim) return duzenle();
    if (h.c === null) secimYap({ r: e.shiftKey ? akR : h.r, c: kolonlar[0], r2: h.r, c2: kolonlar[kolonlar.length - 1] }, false);
    else secimYap(e.shiftKey ? { r: akR, c: akC, r2: h.r, c2: h.c } : { r: h.r, c: h.c, r2: h.r, c2: h.c }, false);
    if (fare) {
      surukle.current = { tip: "sec", r: h.r };
      e.preventDefault();
    }
    odakla();
  }
  function uzerinde(e: React.PointerEvent) {
    if (!surukle.current || !(e.buttons & 1)) return;
    const h = hucreBul(e);
    if (!h) return;
    const o = isaret.current;
    if (surukle.current.r === -1 && o && h.c !== null) {
      o.ref = h.r === o.r && h.c === o.c ? basvuru(o.r, o.c) : `${basvuru(o.r, o.c)}:${basvuru(h.r, h.c)}`;
      girdiyeYaz(o.girdi, o.on + o.ref, o.son);
      return;
    }
    if (surukle.current.tip === "dol") {
      if ((yeri.get(h.r) ?? 0) >= y1) setAlan({ r: gorSatirlar[y1], c: kolonlar[x1], r2: h.r, c2: kolonlar[x2] });
    } else setAlan((a) => ({ ...a, r2: h.r, c2: h.c ?? a.c2 }));
  }
  function birakildi() {
    const d = surukle.current;
    surukle.current = null;
    if (d?.tip !== "dol") return;
    // Tutamaç, seçimin son satırından aşağı çekildi: üstteki hücreler aşağı doldurulur.
    const sinir = yeri.get(d.r) ?? 0;
    const l = seciliSatirlar();
    const kaynaklar = l.filter((r) => (yeri.get(r) ?? 0) <= sinir);
    const hedefler = l.slice(kaynaklar.length);
    if (kaynaklar.length && hedefler.length)
      metinleriYaz(
        hedefler.flatMap((r, i) => {
          const k = kaynaklar[i % kaynaklar.length];
          return seciliKolonlar().map((c) => ({ r, c, metin: motor.ham(k, c).startsWith("=") ? kaydir(motor.ham(k, c), r - k, 0) : motor.ham(k, c) }));
        }),
        true,
      );
  }
  function tusla(e: React.KeyboardEvent) {
    if (girdi || (e.target as HTMLElement).closest("input,select,button")) return;
    const ct = e.ctrlKey || e.metaKey;
    const k = e.key;
    const kk = k.toLocaleLowerCase("en-US");
    const yon = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageDown: [15, 0], PageUp: [-15, 0] } as Record<string, [number, number]>)[k];
    const yap = (f: () => void) => {
      e.preventDefault();
      f();
    };
    if (yon) yap(() => git(yon[0] * (ct ? 99999 : 1), yon[1] * (ct ? 999 : 1), e.shiftKey));
    else if (k === "Home") yap(() => git(ct ? -99999 : 0, -999, e.shiftKey));
    else if (k === "End") yap(() => git(ct ? 99999 : 0, 999, e.shiftKey));
    else if (ct && kk === "z") yap(e.shiftKey ? yinele : geri);
    else if (ct && kk === "y") yap(yinele);
    else if (ct && kk === "d") yap(asagiDoldur);
    else if (ct && kk === "a") yap(() => setAlan({ r: gorSatirlar[0] ?? 0, c: kolonlar[0], r2: gorSatirlar.filter((r) => r < doluSayisi).at(-1) ?? 0, c2: kolonlar[kolonlar.length - 1] }));
    else if (k === "Tab") {
      const j = kolonYeri(akC) + (e.shiftKey ? -1 : 1);
      if (j >= 0 && j < kolonlar.length) yap(() => git(0, e.shiftKey ? -1 : 1));
    } else if (k === "Enter" || k === "F2") yap(() => duzenle());
    else if (k === "Delete" || k === "Backspace") yap(bosalt);
    else if (k === "Escape") setBildirim(null);
    else if (k.length === 1 && !ct && !e.altKey) yap(() => duzenle(k));
  }

  // --- Çizim ---
  const ilkGorunen = (y: number) => {
    let [a, b] = [0, ogeler.length];
    while (a < b) {
      const o = (a + b) >> 1;
      if (kenarlar[o + 1] <= y) a = o + 1;
      else b = o;
    }
    return a;
  };
  const bas = Math.min(ilkGorunen(ust - 300), Math.max(0, ogeler.length - 1));
  const bit = ilkGorunen(ust + ekranBoyu + 300) + 1;
  const cizilen = ogeler.slice(bas, bit);
  const toplamEn = noEni + kolonlar.reduce((t, c) => t + enler[c], 0);
  const suzgecVar = Object.keys(suzgec).length > 0 || !!siralama || !!gorunum || !!ara;
  const yillar = [...new Set(aylar.map((a) => a.slice(0, 4)))];
  const yil = donem === "tumu" ? null : donem.slice(0, 4);
  const [acikYil, setAcikYil] = useState(yil ?? yillar[0]);
  const ayaGit = (d: string, a = "") => ac(() => router.push(`?${new URLSearchParams({ donem: d, ...(a ? { ara: a } : {}) })}`));
  const hucreHam = aktifSatir ? motor.ham(akR, akC) : "";
  const asil = aktifSatir && aktifSutun.k in aktifSatir.a ? aktifSatir.a[aktifSutun.k] : undefined;
  const oneriler = girdi && SUTUN.get(motor.sutunlar[girdi.c].k)?.oneri ? [...new Set(motor.satirlar.map((x) => String(x.v[motor.sutunlar[girdi.c].k] ?? "")).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr")) : [];
  const girdiSutunu = girdi ? motor.sutunlar[girdi.c] : null;
  const girdiSecenekleri = ((): [string, string][] | null => {
    if (!girdi || girdiSutunu?.tip !== "secim" || girdi.serbest) return null;
    if (girdiSutunu.k === "objekt" || girdiSutunu.k === "cari") return ISARETLER;
    const l = [...secenekler[girdiSutunu.k as "kanal" | "odemeTuru"]];
    const v = String(motor.satirlar[girdi.r]?.v[girdiSutunu.k] ?? "");
    return (v && !l.includes(v) ? [v, ...l] : l).map((x) => [x, x]);
  })();
  const girdiKutusu = girdi && girdiSutunu && (
    <HucreGirdisi
      key={`${girdi.r}-${girdi.c}-${girdi.serbest ? 1 : 0}`}
      sutun={girdiSutunu}
      ilk={girdi.ilk}
      deger={girdiSecenekleri ? String(motor.satirlar[girdi.r]?.v[girdiSutunu.k] ?? "") : motor.ham(girdi.r, girdi.c)}
      secenekler={girdiSecenekleri}
      oneriler={oneriler}
      son={girdiBitti}
      yeniDeger={girdiSutunu.k === "kanal" || girdiSutunu.k === "odemeTuru" ? () => setGirdi({ ...girdi, ilk: "", serbest: true }) : null}
    />
  );

  return (
    <div className={s.app} style={aciliyor ? { opacity: 0.55 } : undefined}>
      <div className={s.cubuk}>
        <span role="group" aria-label="Tablo düzeni" className="flex gap-1">
          {DUZENLER.map((d) => (
            <button key={d.k} type="button" aria-pressed={duzen === d.k} onClick={() => duzenSec(d.k)}>
              {d.ad}
            </button>
          ))}
        </span>
        <input
          type="search"
          value={ara}
          onChange={(e) => setAra(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && donem !== "tumu" && ara.trim() && ayaGit("tumu", ara.trim())}
          placeholder={donem === "tumu" ? "Tabloda ara" : "Ara (Enter: bütün aylar)"}
          aria-label="Tabloda ara"
        />
        <select value={gorunum} onChange={(e) => setGorunum(e.target.value)} aria-label="Gösterilecek satırlar">
          {GORUNUMLER.filter(([k]) => k !== "cift" || toplamlar.cift > 0 || gorunum === "cift").map(([k, ad]) => (
            <option key={k} value={k}>
              {ad}
            </option>
          ))}
        </select>
        <select
          value={grup}
          onChange={(e) => {
            setGrupSecimi(e.target.value);
            setGrupHali({ kapali: false, istisna: new Set() });
          }}
          aria-label="Grupla"
        >
          <option value="">Gruplama yok</option>
          {GRUPLAMA.filter(([k]) => k !== "donem" || donem === "tumu").map(([k, ad]) => (
            <option key={k} value={k}>
              {ad}
            </option>
          ))}
        </select>
        {grup && (
          <button type="button" onClick={() => setGrupHali({ kapali: !grupHali.kapali, istisna: new Set() })}>
            {grupHali.kapali ? "Grupları aç" : "Grupları kapat"}
          </button>
        )}
        {yetkili && (
          <>
            <button type="button" onClick={geri} disabled={!geriYigin.length} title="Geri al (Ctrl+Z)" aria-label="Geri al">
              ↶
            </button>
            <button type="button" onClick={yinele} disabled={!ileriYigin.length} title="Yinele (Ctrl+Y)" aria-label="Yinele">
              ↷
            </button>
            <button type="button" onClick={yeniSatir}>
              Satır ekle
            </button>
            <button type="button" onClick={satirKaldir}>
              Satırı kaldır
            </button>
            <button type="button" onClick={asagiDoldur} title="Üstteki hücreyi seçime doldur (Ctrl+D)">
              ↓ Doldur
            </button>
            <button type="button" onClick={toplaYaz} title="Üstteki hücreleri topla">
              Σ
            </button>
          </>
        )}
        {suzgecVar && (
          <button
            type="button"
            onClick={() => {
              setSuzgec({});
              setSiralama(null);
              setGorunum("");
              setAra("");
            }}
          >
            Süzgeçleri kaldır
          </button>
        )}
        <button type="button" aria-expanded={listeAcik} onClick={() => setListeAcik(!listeAcik)}>
          Liste{eslesmeyen.length > 0 || sheetHatasi ? " (!)" : ""}
        </button>
      </div>
      <div hidden={!listeAcik} className="border-b border-white/10 p-3">
        {children}
        {eslesmeyen.length > 0 && (
          <div className={s.pencere}>
            <b>Satırı Sheet&apos;te bulunamayan düzeltmeler</b>
            {eslesmeyen.map((x) => (
              <div key={x.id} className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
                <span className="min-w-0 flex-1 basis-60 break-words">
                  {x.ad}: {x.hucreler.map(([k, v]) => `${sutunBul(k)?.ad ?? k} ${degerYaz(sutunBul(k), v) || "(boş)"}`).join(", ")}
                </span>
                {yetkili &&
                  [aktifSatir && Object.keys(aktifSatir.v).length > 0 ? aktifSatir.id : null, null].map(
                    (hedef, i) =>
                      (i === 1 || hedef) && (
                        <button
                          key={i}
                          type="button"
                          className={s.dugme}
                          onClick={async () => {
                            const c = await eslesmeyeniCoz(x.id, hedef);
                            setBildirim({ metin: c.hata ?? (hedef ? "Düzeltme seçili satıra yazıldı." : "Düzeltme bırakıldı.") });
                            router.refresh();
                          }}
                        >
                          {hedef ? `Seçili satıra yaz (${akR + 1})` : "Bırak"}
                        </button>
                      ),
                  )}
              </div>
            ))}
          </div>
        )}
        {kaldirilan.length > 0 && (
          <details className={s.pencere}>
            <summary className="cursor-pointer">Kaldırılan satırlar ({kaldirilan.length})</summary>
            {kaldirilan.map((x) => (
              <div key={x.id} className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
                <span className="min-w-0 flex-1 break-words">{x.ad}</span>
                {yetkili && (
                  <button type="button" className={s.dugme} onClick={() => uygula([{ id: x.id, k: "_sil", eski: 1, yeni: undefined }], "yeni")}>
                    Geri getir
                  </button>
                )}
              </div>
            ))}
          </details>
        )}
      </div>
      <div className={s.fx}>
        <b>{cokluSecim ? `${basvuru(akR, akC)}:${basvuru(sonR, sonC)}` : basvuru(akR, akC)}</b>
        <i>fx</i>
        <input
          key={`${aktifSatir?.id}${aktifSutun.k}${hucreHam}`}
          defaultValue={aktifSutun.tip === "hesap" ? "Tutar eksi dağıtılan kalemler" : hucreHam}
          readOnly={!yetkili || aktifSutun.tip === "hesap" || !aktifSatir || aktifSatir.kilit.includes(aktifSutun.k)}
          aria-label="Hücre içeriği"
          data-formul={aktifSutun.tip === "sayi" ? "1" : undefined}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const m = e.currentTarget.value;
              if (m !== hucreHam && !metinleriYaz([{ r: akR, c: akC, metin: m }])) return;
              odakla();
              if (m === hucreHam || !e.shiftKey) git(1, 0);
            } else if (e.key === "Escape") {
              e.currentTarget.value = hucreHam;
              odakla();
            }
          }}
          onBlur={(e) => {
            if (e.target.readOnly || e.target.value === hucreHam) return;
            if (!metinleriYaz([{ r: akR, c: akC, metin: e.target.value }])) e.target.value = hucreHam;
          }}
        />
      </div>
      <div className={s.orta}>
        <div
          ref={izgara}
          className={s.izgara}
          tabIndex={0}
          role="region"
          aria-label="Tahsilat tablosu"
          onScroll={(e) => setUst(Math.floor(e.currentTarget.scrollTop / 150) * 150)}
          onKeyDown={tusla}
          onCopy={(e) => kopyala(e)}
          onCut={(e) => yetkili && kopyala(e, true)}
          onPaste={yapistir}
          onPointerDown={basildi}
          onPointerOver={uzerinde}
          onPointerUp={birakildi}
          onDoubleClick={(e) => (e.target as Element).closest("td[data-c]") && !girdi && duzenle()}
        >
          <table className={s.tablo} data-sutun-ayari="kapali" style={{ width: toplamEn }}>
            <colgroup>
              <col style={{ width: noEni }} />
              {kolonlar.map((c) => (
                <col key={c} style={{ width: enler[c] }} />
              ))}
            </colgroup>
            <thead>
              <tr className={s.ust} style={{ height: ustBoy }}>
                <th className={s.no} />
                {GRUPLAR.map((g) => {
                  const l = kolonlar.filter((c) => motor.sutunlar[c].grup === g);
                  if (!l.length) return null;
                  const tek = motor.sutunlar.filter((x) => x.grup === g).length < 2;
                  return (
                    <th key={g} colSpan={l.length}>
                      {g}
                      {!tek && g !== "Ödeme" && (
                        <button type="button" onClick={() => grupKapat(g)} aria-label={`${g} sütunlarını ${kapali.has(g) ? "aç" : "daralt"}`}>
                          {kapali.has(g) ? "+" : "−"}
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
              <tr className={s.alt} style={{ height: altBoy }}>
                <th className={s.no} style={{ top: ustBoy }}>
                  #
                </th>
                {kolonlar.map((c) => {
                  const x = motor.sutunlar[c];
                  const sirali = siralama?.c === c;
                  return (
                    <th key={c} className={c === 0 ? s.ilk : undefined} style={{ top: ustBoy, ...(c === 0 ? { left: noEni } : {}) }}>
                      <div>
                        <button type="button" className={s.harf} aria-label={`${harf(c)} sütununu seç`} onClick={() => (setAlan({ r: gorSatirlar[0] ?? 0, c, r2: gorSatirlar.at(-1) ?? 0, c2: c }), odakla())}>
                          {harf(c)}
                        </button>
                        <button
                          type="button"
                          className={s.ad}
                          data-menu
                          data-etkin={sirali || !!suzgec[x.k]}
                          onClick={(e) => {
                            const q = e.currentTarget.getBoundingClientRect();
                            setMenu(menu?.c === c ? null : { c, x: Math.max(8, Math.min(q.left - 20, innerWidth - 270)), y: Math.min(q.bottom + 2, Math.max(8, innerHeight - 400)) });
                          }}
                        >
                          <span>{x.ad}</span>
                          <span aria-hidden>{sirali ? (siralama.yon > 0 ? "↑" : "↓") : "▾"}</span>
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {bas > 0 && <tr aria-hidden style={{ height: kenarlar[bas] }} />}
              {cizilen.map((o, sira) => {
                const yukseklik = kenarlar[bas + sira + 1] - kenarlar[bas + sira];
                if (o.tip === "grup")
                  return (
                    <tr
                      key={`g${o.anahtar}`}
                      className={s.grup}
                      style={{ height: yukseklik }}
                      onClick={() => {
                        const y = new Set(grupHali.istisna);
                        if (!y.delete(o.anahtar)) y.add(o.anahtar);
                        setGrupHali({ ...grupHali, istisna: y });
                      }}
                    >
                      <td className={s.no}>{o.kapali ? "▸" : "▾"}</td>
                      {kolonlar.map((c) => (
                        <td key={c} className={[c === 0 && s.ilk, sayisal(motor.sutunlar[c]) && s.sayi].filter(Boolean).join(" ")} style={c === 0 ? { left: noEni } : undefined}>
                          {c === 0 ? `${o.ad} (${o.satirlar.length})` : sayisal(motor.sutunlar[c]) ? sayiYaz(motor.toplam(o.satirlar, c)) : ""}
                        </td>
                      ))}
                    </tr>
                  );
                const i = yeri.get(o.r)!;
                const secili = i >= y1 && i <= y2 && cokluSecim;
                const aktif = o.r === akR;
                return (
                  <TabloSatiri
                    key={motor.satirlar[o.r].id}
                    motor={motor}
                    r={o.r}
                    kolonlar={kolonlar}
                    boy={yukseklik}
                    noEni={noEni}
                    bas={secili ? x1 : i === y2 ? x2 + 1 : -1}
                    son={secili || i === y2 ? x2 : -1}
                    aktif={aktif ? akC : -1}
                    tutamac={yetkili && i === y2 && !dar}
                    bos={o.r >= doluSayisi}
                    girdi={girdi?.r === o.r && aktif ? girdiKutusu : null}
                  />
                );
              })}
              {bit < ogeler.length && <tr aria-hidden style={{ height: kenarlar[ogeler.length] - kenarlar[bit] }} />}
            </tbody>
            <tfoot>
              <tr style={{ height: boy }}>
                <td className={s.no}>Σ</td>
                {kolonlar.map((c) => (
                  <td key={c} className={[c === 0 && s.ilk, sayisal(motor.sutunlar[c]) && s.sayi].filter(Boolean).join(" ")} style={c === 0 ? { left: noEni } : undefined}>
                    {c === 0 ? "Toplam" : toplamlar.sutun.has(c) ? sayiYaz(toplamlar.sutun.get(c)!) : ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
          {ogeler.length === 0 && <p className="sticky left-0 p-4 text-sm text-white/60">Bu süzgece uyan satır yok.</p>}
        </div>
        {duzen === "B" && <DagilimPaneli motor={motor} r={akR} yetkili={yetkili} yaz={(k, metin) => metinleriYaz([{ r: akR, c: motor.sutunSirasi(k), metin }])} />}
      </div>
      <div className={s.durum} role="status">
        {bildirim ? (
          <span className={s.hata}>
            {bildirim.metin} {bildirim.gelenParalar && <Link href="/kokpit/finans/tahsilat-yonetimi">Gelen Paralar&apos;ı aç</Link>}
          </span>
        ) : istatistik ? (
          <>
            <span>
              Dolu <b>{istatistik.dolu}</b>
            </span>
            {istatistik.n > 0 && (
              <>
                <span>
                  Toplam <b>{sayiYaz(istatistik.toplam)}</b>
                </span>
                <span>
                  Ortalama <b>{sayiYaz(istatistik.toplam / istatistik.n)}</b>
                </span>
                <span>
                  En az <b>{sayiYaz(istatistik.enAz)}</b>
                </span>
                <span>
                  En çok <b>{sayiYaz(istatistik.enCok)}</b>
                </span>
              </>
            )}
          </>
        ) : (
          <>
            <span>
              <b>{toplamlar.adet}</b> satır
            </span>
            {(["BANKA", "NAKIT", "BELIRSIZ"] as const).map(
              (m) =>
                toplamlar.mecra[m] !== 0 && (
                  <span key={m}>
                    {MECRA_ADI[m]} <b>{sayiYaz(toplamlar.mecra[m] / 100)}</b>
                  </span>
                ),
            )}
            {toplamlar.adsiz > 0 && <span>{toplamlar.adsiz} satırda ad yok, toplama katılmadı</span>}
          </>
        )}
        {asil !== undefined && aktifSatir && !bildirim && (
          <span>
            {aktifSatir.t === "K" ? "Kaynakta" : "Sheet'te"}: <b>{degerYaz(aktifSutun, asil) || "boş"}</b>{" "}
            {yetkili && (
              <button type="button" onClick={() => hucreleriYaz([{ r: akR, c: akC, v: asil }])}>
                O hale dön
              </button>
            )}
          </span>
        )}
        {aktifSatir && (asil !== undefined || (aktifSatir.t === "Y" && Object.keys(aktifSatir.v).length > 0)) && (
          <button
            type="button"
            onClick={async () => {
              const ad = `${aktifSutun.ad} ${basvuru(akR, akC)}`;
              const k = aktifSutun.k;
              setGecmis({ ad, k, liste: null });
              setGecmis({ ad, k, liste: await hucreGecmisi(aktifSatir.id, aktifSatir.bagli, k) });
            }}
          >
            Geçmişi
          </button>
        )}
        {aktifSatir?.yer && !cokluSecim && !bildirim && <span>{aktifSatir.yer}</span>}
        {toplamlar.cift > 0 && gorunum !== "cift" && (
          <button type="button" onClick={() => setGorunum("cift")}>
            {toplamlar.cift} satır iki kez yazılmış olabilir
          </button>
        )}
        {durum.kayip > 0 && <span className={s.hata}>Liste az önce yenilendi; {durum.kayip} satırdaki değişiklik kaydedilemedi, yeniden yazın.</span>}
        <span className="ml-auto">
          {durum.hata ? (
            <span className={s.hata}>
              {durum.hata} ({durum.bekleyen}){" "}
              <button type="button" onClick={() => depo.gonder()}>
                Yeniden dene
              </button>{" "}
              <button type="button" onClick={depo.vazgec}>
                Vazgeç
              </button>
            </span>
          ) : durum.bekleyen > 0 ? (
            "Kaydediliyor…"
          ) : !yetkili ? (
            "Yalnız görüntüleme"
          ) : durum.surum > 0 ? (
            "Kaydedildi"
          ) : (
            ""
          )}
        </span>
      </div>
      {gecmis && (
        <div className="border-t border-white/10 p-3 text-sm">
          <b>{gecmis.ad} geçmişi</b>{" "}
          <button type="button" className="ml-2 underline" onClick={() => setGecmis(null)}>
            Kapat
          </button>
          {gecmis.liste === null ? (
            <p>Yükleniyor…</p>
          ) : (
            <ul>
              {gecmis.liste.length === 0 && <li className="text-white/60">Henüz kayıt yok.</li>}
              {gecmis.liste.map((g, i) => (
                <li key={i}>
                  {zamanYaz(g.zaman)}, {g.kim}: {g.k === "_sil" ? (g.sonra ? "satırı kaldırdı" : "satırı geri getirdi") : g.sonra === null ? "kaynaktaki hale döndürdü" : `“${String(g.sonra).startsWith("=") ? "formül" : degerYaz(sutunBul(g.k), g.sonra) || "boş"}” yazdı`}
                  {g.once !== null && g.k !== "_sil" && ` (önce: ${String(g.once).startsWith("=") ? "formül" : degerYaz(sutunBul(g.k), g.once) || "boş"})`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <nav className={s.aylar} aria-label="Aylar">
        {yillar.length > 1 && (
          <select value={acikYil} onChange={(e) => setAcikYil(e.target.value)} aria-label="Yıl">
            {yillar.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        )}
        {aylar
          .filter((a) => a.startsWith(acikYil ?? ""))
          .map((a) => (
            <a
              key={a}
              href={`?donem=${a}`}
              aria-current={a === donem ? "page" : undefined}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey) return;
                e.preventDefault();
                ayaGit(a);
              }}
            >
              {ayAdi(a, yillar.length < 2)}
            </a>
          ))}
        <a
          href="?donem=tumu"
          aria-current={donem === "tumu" ? "page" : undefined}
          onClick={(e) => {
            if (e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            ayaGit("tumu");
          }}
        >
          Bütün aylar
        </a>
      </nav>
      {menu && (
        <SutunMenusu
          key={menu.c}
          sutun={motor.sutunlar[menu.c]}
          degerler={[...new Set(motor.satirlar.slice(0, doluSayisi).map((_, r) => motor.goster(r, menu.c)))].sort((a, b) => a.localeCompare(b, "tr", { numeric: true }))}
          secili={suzgec[motor.sutunlar[menu.c].k]}
          yer={menu}
          sirala={(yon) => {
            setSiralama({ c: menu.c, yon });
            setMenu(null);
          }}
          uygula={(d) => {
            const y = { ...suzgec };
            if (d) y[motor.sutunlar[menu.c].k] = d;
            else delete y[motor.sutunlar[menu.c].k];
            setSuzgec(y);
            setMenu(null);
          }}
        />
      )}
    </div>
  );
}
