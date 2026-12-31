"use client";

import { SatirYildizi } from "@/core/hizli-dosya/canta-deposu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { CmkDurumSecenegi } from "@/modules/cmk-dosyalari/lib/sabitler";
import { birimAdiniKisalt, useKisaltmaAyari } from "@/modules/dava-dosyasi/lib/birim-kisaltma";
import { CMKDurumSecici } from "@/modules/cmk-dosyalari/components/cmk-durum-secici";

export type CMKSatiri = {
  id: string;
  adSoyad: string;
  sifat: string | null;
  suc: string;
  vekilAdlari: string[];
  birim: string;
  dosyaNo: string;
  durusma: string | null;
  durusmaMs: number | null;
  atama: string | null;
  atamaMs: number | null;
  durusmaIsareti: "yaklasiyor" | "gecmis" | null;
  durumKoduId: string;
  durumKoduEtiketi: string;
  asamaId: string;
  asamaEtiketi: string | null;
  kapali: boolean;
  hukum: string | null;
  cezaMiktari: string | null;
  sonrakiKontrol: string | null;
  kontrolGecikti: boolean;
  smsVar: boolean;
  cmkVar: boolean;
  vurgulu: boolean;
};

// Yargi Dosyalari tablosuyla ayni desen (bkz. dava-dosyalari/dosyalar-tablosu.tsx):
// ayni baslik/hucre olculeri, tek satirlik kesilen hucreler, satira cift tiklayinca
// (dokunmatikte tek dokunus) dosya acilir, dokunmatikte sagda "ac" oku.
// Duzeltme yolu: Duzenle baglantisi + durum rozeti (geri alinabilir) satirda kalir.
const SUTUNLAR: { anahtar: string; etiket: string; genislik: number }[] = [
  { anahtar: "adSoyad", etiket: "Müvekkil", genislik: 190 },
  { anahtar: "sifat", etiket: "Müvekkil sıfatı", genislik: 150 },
  { anahtar: "suc", etiket: "Suç", genislik: 210 },
  { anahtar: "birim", etiket: "Birim", genislik: 220 },
  { anahtar: "dosyaNo", etiket: "Dosya No", genislik: 90 },
  { anahtar: "vekil", etiket: "Vekil", genislik: 56 },
  { anahtar: "durusma", etiket: "Duruşma", genislik: 190 },
  { anahtar: "atama", etiket: "Atama (SMS)", genislik: 150 },
  { anahtar: "durumKodu", etiket: "Durum Kodu", genislik: 120 },
  { anahtar: "asama", etiket: "Aşama", genislik: 180 },
  { anahtar: "hukum", etiket: "Hüküm", genislik: 100 },
  { anahtar: "cezaMiktari", etiket: "Ceza", genislik: 100 },
  { anahtar: "sonrakiKontrol", etiket: "Sonraki Kontrol", genislik: 150 },
  { anahtar: "sms", etiket: "SMS", genislik: 52 },
  { anahtar: "cmk", etiket: "CMK", genislik: 52 },
  { anahtar: "duzenle", etiket: "", genislik: 76 },
];

function Hucre({ children, metin }: { children: React.ReactNode; metin?: string }) {
  return (
    <div className="truncate" title={metin}>
      {children}
    </div>
  );
}

function Isaret({ var_ }: { var_: boolean }) {
  return <span className={var_ ? "text-[#32d74b]" : "text-white/25"}>{var_ ? "✓" : "—"}</span>;
}

// Duruşma sıralaması: yalnızca görünümü değiştirir, kayıtlı veriye dokunmaz.
// Varsayılan "yakin"dır; kullanıcının oturum içindeki seçimi (kaldırma dahil) korunur.
// Kapanan dosyalar her sıralamada listenin sonunda kalır.
// "yakin": bugünden sonraki duruşmalar en yakından uzağa, sonra geçmişler en yeniden eskiye,
// en altta tarihsizler. "uzak": tersi (tarihsizler yine en altta). "yok": sunucudan gelen sıra.
type DurusmaSirasi = "yok" | "yakin" | "uzak";
const SIRA_ANAHTARI = "cmk-durusma-sirasi";
// Atama (SMS geliş) tarihi sıralaması: "yeni" = en son atanan üstte, "eski" = tersi; tarihsizler hep altta.
type AtamaSirasi = "yok" | "yeni" | "eski";
const ATAMA_SIRA_ANAHTARI = "cmk-atama-sirasi";
function atamayaGoreSirala(satirlar: CMKSatiri[], sira: AtamaSirasi): CMKSatiri[] {
  if (sira === "yok") return satirlar;
  const grup = (g: CMKSatiri[]) => {
    const tarihli = g.filter((d) => d.atamaMs !== null).sort((a, b) => (sira === "yeni" ? b.atamaMs! - a.atamaMs! : a.atamaMs! - b.atamaMs!));
    return [...tarihli, ...g.filter((d) => d.atamaMs === null)];
  };
  return [...grup(satirlar.filter((d) => !d.kapali)), ...grup(satirlar.filter((d) => d.kapali))];
}
// Görünüm: A = sade liste (varsayılan), C = satır kenarında Açık/Kapalı rengi + üstte süzgeç çipleri.
// Seçim bu cihazda hatırlanır; kayıtlı veriye dokunmaz.
type Gorunum = "A" | "C";
const GORUNUM_ANAHTARI = "cmk-liste-gorunumu";
const SUTUN_SIRASI_ANAHTARI = "cmk-sutun-sirasi";
const SUTUN_DUZENLERI: { kod: string; ad: string; ipucu: string; sutunlar: string[] }[] = [
  { kod: "A", ad: "A · Kimlik önce", ipucu: "Müvekkil sıfatı, Müvekkil, Suç solda", sutunlar: ["sifat", "adSoyad", "suc", "birim", "dosyaNo", "vekil", "durusma", "atama", "durumKodu", "asama"] },
  { kod: "B", ad: "B · Numara önce", ipucu: "Dosya No ve Birim solda", sutunlar: ["dosyaNo", "birim", "sifat", "adSoyad", "suc", "vekil", "durusma", "atama", "durumKodu", "asama"] },
  { kod: "C", ad: "C · Durum önce", ipucu: "Durum Kodu ve Aşama solda", sutunlar: ["durumKodu", "asama", "sifat", "adSoyad", "suc", "vekil", "durusma", "atama", "dosyaNo", "birim"] },
];
const GENISLIK_ANAHTARI = "cmk-sutun-genislikleri-v2";
type Suzgec = "hepsi" | "acik" | "kapali";

function durusmayaGoreSirala(satirlar: CMKSatiri[], sira: DurusmaSirasi, simdi: number): CMKSatiri[] {
  if (sira === "yok") return satirlar;
  const grupSirala = (grup: CMKSatiri[]) => {
    const tarihli = grup.filter((d) => d.durusmaMs !== null);
    const tarihsiz = grup.filter((d) => d.durusmaMs === null);
    const gelecek = tarihli.filter((d) => d.durusmaMs! >= simdi).sort((a, b) => a.durusmaMs! - b.durusmaMs!);
    const gecmis = tarihli.filter((d) => d.durusmaMs! < simdi).sort((a, b) => b.durusmaMs! - a.durusmaMs!);
    const yakin = [...gelecek, ...gecmis];
    return [...(sira === "yakin" ? yakin : yakin.reverse()), ...tarihsiz];
  };
  return [...grupSirala(satirlar.filter((d) => !d.kapali)), ...grupSirala(satirlar.filter((d) => d.kapali))];
}

export function CMKDosyalarTablosu({ satirlar: gelenSatirlar, simdiMs, durumKodlari, asamalar }: { satirlar: CMKSatiri[]; simdiMs: number; durumKodlari: CmkDurumSecenegi[]; asamalar: CmkDurumSecenegi[] }) {
  useKisaltmaAyari(); // birim adı kısaltması açıksa ekranı yeniden çizer
  const router = useRouter();
  const [aktifId, setAktifId] = useState<string | null>(null);
  const [sira, setSira] = useState<DurusmaSirasi>("yakin");
  const [atamaSirasi, setAtamaSirasi] = useState<AtamaSirasi>("yok");
  const [gorunum, setGorunum] = useState<Gorunum>("A");
  // Elle ayarlanan sütun genişlikleri (yalnız değiştirilenler saklanır; bu cihazda hatırlanır, otomatiğe döndürülebilir).
  const [elleGenislik, setElleGenislik] = useState<Record<string, number>>({});
  useEffect(() => {
    try {
      const ham = window.localStorage.getItem(GENISLIK_ANAHTARI);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- cihazda saklanan seçim yalnızca istemcide okunabilir
      if (ham) setElleGenislik(JSON.parse(ham) as Record<string, number>);
    } catch {
      // bozuk kayıt yok sayılır
    }
  }, []);
  function genislikKaydet(yeni: Record<string, number>) {
    setElleGenislik(yeni);
    window.localStorage.setItem(GENISLIK_ANAHTARI, JSON.stringify(yeni));
  }
  function genislikSurukle(anahtar: string, e: React.PointerEvent, baslangic: number) {
    e.preventDefault();
    e.stopPropagation();
    // Sürükleme, imleç başka öğelerin (seçim kutuları, rozetler) üstüne geçse de kesilmesin.
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const x0 = e.clientX;
    let son = baslangic;
    const hareket = (ev: PointerEvent) => {
      son = Math.max(56, Math.round(baslangic + ev.clientX - x0));
      setElleGenislik((o) => ({ ...o, [anahtar]: son }));
    };
    const birak = () => {
      window.removeEventListener("pointermove", hareket);
      window.removeEventListener("pointerup", birak);
      setElleGenislik((o) => {
        window.localStorage.setItem(GENISLIK_ANAHTARI, JSON.stringify(o));
        return o;
      });
    };
    window.addEventListener("pointermove", hareket);
    window.addEventListener("pointerup", birak);
  }
  const [siraAnahtarlari, setSiraAnahtarlari] = useState<string[]>([]);
  useEffect(() => {
    try {
      const ham = window.localStorage.getItem(SUTUN_SIRASI_ANAHTARI);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- cihazda saklanan seçim yalnızca istemcide okunabilir
      if (ham) setSiraAnahtarlari(JSON.parse(ham) as string[]);
    } catch {
      // bozuk kayıt yok sayılır
    }
  }, []);
  function sutunDuzeniUygula(liste: string[]) {
    setSiraAnahtarlari(liste);
    if (liste.length === 0) window.localStorage.removeItem(SUTUN_SIRASI_ANAHTARI);
    else window.localStorage.setItem(SUTUN_SIRASI_ANAHTARI, JSON.stringify(liste));
  }
  const [suzgec, setSuzgec] = useState<Suzgec>("hepsi");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- cihazda saklanan seçim yalnızca istemcide okunabilir
    if (window.localStorage.getItem(GORUNUM_ANAHTARI) === "C") setGorunum("C");
  }, []);
  function gorunumDegistir(g: Gorunum) {
    setGorunum(g);
    if (g === "A") setSuzgec("hepsi");
    window.localStorage.setItem(GORUNUM_ANAHTARI, g);
  }
  useEffect(() => {
    const kayitli = window.sessionStorage.getItem(SIRA_ANAHTARI);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- oturumda saklanan seçim yalnızca istemcide okunabilir
    if (kayitli === "yakin" || kayitli === "uzak" || kayitli === "yok") setSira(kayitli);
    const atamaKayitli = window.sessionStorage.getItem(ATAMA_SIRA_ANAHTARI);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- oturumda saklanan seçim yalnızca istemcide okunabilir
    if (atamaKayitli === "yeni" || atamaKayitli === "eski") setAtamaSirasi(atamaKayitli);
  }, []);
  function siraDegistir(yeni: DurusmaSirasi) {
    setSira(yeni);
    window.sessionStorage.setItem(SIRA_ANAHTARI, yeni);
    // Tek seferde tek sıralama: duruşma seçilince atama sıralaması kalkar.
    if (yeni !== "yok") atamaSiraDegistir("yok");
  }
  function atamaSiraDegistir(yeni: AtamaSirasi) {
    setAtamaSirasi(yeni);
    window.sessionStorage.setItem(ATAMA_SIRA_ANAHTARI, yeni);
    if (yeni !== "yok") {
      setSira("yok");
      window.sessionStorage.setItem(SIRA_ANAHTARI, "yok");
    }
  }
  function atamaBasligaTiklandi() {
    atamaSiraDegistir(atamaSirasi === "yeni" ? "eski" : "yeni");
  }
  function durusmaBasligaTiklandi() {
    siraDegistir(sira === "yakin" ? "uzak" : "yakin");
  }
  const acikSayi = gelenSatirlar.filter((d) => !d.kapali).length;
  const kapaliSayi = gelenSatirlar.length - acikSayi;
  const satirlar = useMemo(
    () => atamayaGoreSirala(durusmayaGoreSirala(gelenSatirlar, sira, simdiMs), atamaSirasi).filter((d) => gorunum === "A" || suzgec === "hepsi" || (suzgec === "kapali") === d.kapali),
    [gelenSatirlar, sira, atamaSirasi, simdiMs, gorunum, suzgec],
  );
  // Varsayılan: sütun içeriğine göre sıkışır (SUTUNLAR'daki genişlik üst sınırdır, kısa içerikte daralır).
  const OLCU: Record<string, (d: CMKSatiri) => string> = {
    adSoyad: (d) => d.adSoyad,
    sifat: (d) => d.sifat ?? "—",
    suc: (d) => d.suc,
    birim: (d) => birimAdiniKisalt(d.birim),
    dosyaNo: (d) => d.dosyaNo,
    atama: (d) => d.atama ?? "—",
    durusma: (d) => (d.durusma ?? "—") + (d.durusmaIsareti ? "  Yaklaşıyor" : ""),
    durumKodu: (d) => d.durumKoduEtiketi,
    asama: (d) => d.asamaEtiketi ?? "—",
    hukum: (d) => d.hukum ?? "—",
    cezaMiktari: (d) => d.cezaMiktari ?? "—",
    sonrakiKontrol: (d) => (d.sonrakiKontrol ?? "—") + (d.kontrolGecikti ? "  Gecikti" : ""),
  };
  // Sütun sırası: hazır düzen (A/B/C) bu cihazda saklanır; yalnız görünümü değiştirir, "Varsayılana dön" ile geri alınır.
  // Listede olmayan sütunlar varsayılan sırayla sona eklenir; Düzenle her zaman en sonda kalır.
  const sutunlar = [...siraAnahtarlari.filter((a) => SUTUNLAR.some((x) => x.anahtar === a && a !== "duzenle")), ...SUTUNLAR.map((x) => x.anahtar).filter((a) => a !== "duzenle" && !siraAnahtarlari.includes(a)), "duzenle"].map((a) => SUTUNLAR.find((x) => x.anahtar === a)!);
  const genislikler: Record<string, number> = {};
  for (const s of SUTUNLAR) {
    const olcu = OLCU[s.anahtar];
    if (!olcu) {
      genislikler[s.anahtar] = s.genislik;
      continue;
    }
    const secici = s.anahtar === "durumKodu" || s.anahtar === "asama";
    let enUzun = 0;
    for (const d of satirlar) enUzun = Math.max(enUzun, olcu(d).length);
    // Kısa veri asla kesilmez; başlık ve süzgeç alanı her zaman görünür. Çok uzun metinler 380 px'te kesilir.
    const icerik = Math.ceil(enUzun * (secici ? 6.6 : 7.4) + (s.anahtar === "adSoyad" ? 64 : secici ? 30 : 18));
    const baslikMin = Math.ceil(s.etiket.length * 7.4 + 20);
    genislikler[s.anahtar] = Math.max(baslikMin, Math.min(icerik, secici ? 600 : 380));
  }
  for (const [a, g] of Object.entries(elleGenislik)) if (a in genislikler && Number.isFinite(g)) genislikler[a] = g;
  const toplam = sutunlar.reduce((t, s) => t + genislikler[s.anahtar], 0);

  const hucreler: Record<string, (d: CMKSatiri) => React.ReactNode> = {
    adSoyad: (d) => (
      <td className="py-1 pl-2.5 pr-2 [@media(pointer:coarse)]:py-1.5">
        <div className="flex items-center gap-1">
        <SatirYildizi dosyaId={d.id} />
        <Hucre metin={d.adSoyad}>
          <Link
            href={`/kokpit/dava-dosyalari/${d.id}`}
            className="font-medium text-[#6db8ff] underline decoration-[#6db8ff]/40 underline-offset-4 hover:decoration-[#6db8ff]"
          >
            {d.adSoyad}
          </Link>
        </Hucre>
        </div>
      </td>
    ),
    sifat: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre metin={d.sifat ?? undefined}>{d.sifat ?? "—"}</Hucre>
      </td>
    ),
    suc: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/85">
        <Hucre metin={d.suc}>{d.suc}</Hucre>
      </td>
    ),
    birim: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre metin={d.birim}>{birimAdiniKisalt(d.birim)}</Hucre>
      </td>
    ),
    dosyaNo: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre>{d.dosyaNo}</Hucre>
      </td>
    ),
    vekil: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5">
        <input
          type="checkbox"
          checked={d.vekilAdlari.length > 0}
          readOnly
          tabIndex={-1}
          aria-label={d.vekilAdlari.length > 0 ? `UYAP vekil kaydı var: ${d.vekilAdlari.join(", ")}` : "UYAP vekil kaydı yok"}
          title={d.vekilAdlari.length > 0 ? `Vekil kaydı var: ${d.vekilAdlari.join(", ")}` : "Vekil kaydı yok (dosya kartında Vekil panelinden işaretlenir)"}
          className="pointer-events-none h-4 w-4 accent-[#32d74b]"
        />
      </td>
    ),
    durusma: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre>
          {d.durusma ?? "—"}
          {d.durusmaIsareti === "yaklasiyor" && (
            <span className="ml-2 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[#6db8ff]">Yaklaşıyor</span>
          )}
          {d.durusmaIsareti === "gecmis" && (
            <span className="ml-2 rounded-full bg-white/[0.06] px-2 py-0.5 text-xs font-medium text-white/40">Geçmiş</span>
          )}
        </Hucre>
      </td>
    ),
    atama: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre>{d.atama ?? "—"}</Hucre>
      </td>
    ),
    durumKodu: (d) => (
      <td className="px-2 py-0.5">
        <CMKDurumSecici id={d.id} alan="durumKodu" deger={d.durumKoduId} secenekler={durumKodlari} />
      </td>
    ),
    asama: (d) => (
      <td className="px-2 py-0.5">
        <CMKDurumSecici id={d.id} alan="asama" deger={d.asamaId} secenekler={asamalar} />
      </td>
    ),
    hukum: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre metin={d.hukum ?? undefined}>{d.hukum ?? "—"}</Hucre>
      </td>
    ),
    cezaMiktari: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre metin={d.cezaMiktari ?? undefined}>{d.cezaMiktari ?? "—"}</Hucre>
      </td>
    ),
    sonrakiKontrol: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5 text-white/60">
        <Hucre>
          {d.sonrakiKontrol ?? "—"}
          {d.kontrolGecikti && (
            <span className="ml-2 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-xs font-medium text-[#ff7a70]">Gecikti</span>
          )}
        </Hucre>
      </td>
    ),
    sms: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5">
        <Isaret var_={d.smsVar} />
      </td>
    ),
    cmk: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5">
        <Isaret var_={d.cmkVar} />
      </td>
    ),
    duzenle: (d) => (
      <td className="px-2 py-1 [@media(pointer:coarse)]:py-1.5">
        <Link href={`/kokpit/cmk-dosyalari/${d.id}/duzenle`} className="text-xs text-[var(--link)] hover:underline">
          Düzenle
        </Link>
      </td>
    ),
  };

  function ac(e: React.MouseEvent, id: string) {
    if ((e.target as HTMLElement).closest("a,button,input,label,select,details")) return;
    if (window.getSelection()?.toString()) return;
    router.push(`/kokpit/dava-dosyalari/${id}`);
  }

  return (
    <>
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        onClick={() => siraDegistir("yakin")}
        aria-pressed={sira !== "yok"}
        className={`rounded-full px-3 py-1.5 font-medium ${sira !== "yok" ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`}
      >
        Duruşmaya göre sırala
      </button>
      <button
        type="button"
        onClick={() => atamaSiraDegistir("yeni")}
        aria-pressed={atamaSirasi !== "yok"}
        className={`rounded-full px-3 py-1.5 font-medium ${atamaSirasi !== "yok" ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`}
      >
        Atamaya (SMS) göre sırala
      </button>
      <span className="ml-auto flex items-center gap-1 text-white/50" role="group" aria-label="Liste görünümü">
        Görünüm:
        {(["A", "C"] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => gorunumDegistir(g)}
            aria-pressed={gorunum === g}
            title={g === "A" ? "Sade liste" : "Kenar rengi ve süzgeç çipleri"}
            className={`rounded-full px-3 py-1.5 font-medium ${gorunum === g ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`}
          >
            {g}
          </button>
        ))}
      </span>
      {gorunum === "C" && (
        <span className="flex w-full flex-wrap gap-2">
          {([["hepsi", `Hepsi ${gelenSatirlar.length}`], ["acik", `Açık ${acikSayi}`], ["kapali", `Kapalı ${kapaliSayi}`]] as const).map(([k, e]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSuzgec(k)}
              aria-pressed={suzgec === k}
              className={`rounded-full px-3 py-1.5 font-medium ${suzgec === k ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`}
            >
              {e}
            </button>
          ))}
        </span>
      )}
      <span className="flex w-full flex-wrap items-center gap-1 text-white/50" role="group" aria-label="Sütun sırası">
        Sütun sırası:
        {SUTUN_DUZENLERI.map((d) => (
          <button
            key={d.kod}
            type="button"
            title={d.ipucu}
            onClick={() => sutunDuzeniUygula(d.sutunlar)}
            className="rounded-full bg-white/[0.06] px-3 py-1.5 font-medium text-white/70 hover:bg-white/10"
          >
            {d.ad}
          </button>
        ))}
        {siraAnahtarlari.length > 0 && (
          <button type="button" onClick={() => sutunDuzeniUygula([])} className="px-2 text-[var(--link)] hover:underline">
            Varsayılana dön
          </button>
        )}
      </span>
      {Object.keys(elleGenislik).length > 0 && (
        <button type="button" onClick={() => genislikKaydet({})} className="text-[var(--link)] hover:underline">
          Sütun genişliklerini otomatiğe döndür
        </button>
      )}
      {atamaSirasi !== "yok" && (
        <>
          <span className="text-white/50">{atamaSirasi === "yeni" ? "Yeni atanan üstte" : "Eski atanan üstte"}</span>
          <button type="button" onClick={() => atamaSiraDegistir("yok")} className="text-[var(--link)] hover:underline">
            Sıralamayı kaldır
          </button>
        </>
      )}
      {sira !== "yok" && (
        <>
          <span className="text-white/50">{sira === "yakin" ? "Yakından uzağa" : "Uzaktan yakına"}</span>
          <button type="button" onClick={() => siraDegistir("yok")} className="text-[var(--link)] hover:underline">
            Sıralamayı kaldır
          </button>
        </>
      )}
    </div>
    <div className="glass overflow-x-auto rounded-2xl">
      <table
        className="table-fixed text-left text-sm [@media(pointer:coarse)]:[--ac-sutun:52px]"
        style={{ width: `calc(${toplam}px + var(--ac-sutun, 0px))` }}
      >
        <colgroup>
          {sutunlar.map((s) => (
            <col key={s.anahtar} style={{ width: genislikler[s.anahtar] }} />
          ))}
          <col className="hidden [@media(pointer:coarse)]:table-column" style={{ width: 52 }} />
        </colgroup>
        <thead className="text-white/50">
          <tr>
            {sutunlar.map((s, i) => (
              <th
                key={s.anahtar}
                className={`relative select-none whitespace-nowrap py-2 text-left text-sm font-medium ${i === 0 ? "pl-2.5 pr-2" : "px-2"}`}
              >
                {s.anahtar === "durusma" ? (
                  <button type="button" onClick={durusmaBasligaTiklandi} className="font-medium hover:text-white" title="Duruşma tarihine göre sırala (tekrar tıklayınca ters çevirir)">
                    {s.etiket}
                    {sira !== "yok" && <span className="ml-1 text-[#6db8ff]">{sira === "yakin" ? "▲" : "▼"}</span>}
                  </button>
                ) : s.anahtar === "atama" ? (
                  <button type="button" onClick={atamaBasligaTiklandi} className="font-medium hover:text-white" title="Atama (SMS geliş) tarihine göre sırala (tekrar tıklayınca ters çevirir)">
                    {s.etiket}
                    {atamaSirasi !== "yok" && <span className="ml-1 text-[#6db8ff]">{atamaSirasi === "yeni" ? "▼" : "▲"}</span>}
                  </button>
                ) : (
                  s.etiket
                )}
                {s.etiket && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`${s.etiket} sütun genişliği`}
                    onPointerDown={(e) => genislikSurukle(s.anahtar, e, genislikler[s.anahtar])}
                    onDoubleClick={() => {
                      // Çift tıklama: yalnız bu sütunun elle ayarını kaldırır, otomatik genişliğe döner.
                      const { [s.anahtar]: _atilan, ...kalan } = elleGenislik;
                      void _atilan;
                      genislikKaydet(kalan);
                    }}
                    title="Sürükleyerek genişlet / daralt; çift tıklayınca otomatik genişliğe döner"
                    className="group absolute -right-1.5 top-0 z-10 flex h-full w-5 cursor-col-resize touch-none justify-center select-none md:w-3"
                  >
                    <span className="h-full w-0.5 bg-white/25 group-hover:bg-[#6db8ff] group-active:bg-[var(--accent)] md:bg-white/10" />
                  </div>
                )}
              </th>
            ))}
            <th className="sticky right-0 hidden w-[52px] bg-[var(--yuzey,#1c2432)] p-0 [@media(pointer:coarse)]:table-cell" />
          </tr>
        </thead>
        <tbody>
          {satirlar.map((d) => (
            <tr
              key={d.id}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a,button,input,label,select,details")) return;
                setAktifId(d.id);
                if (window.matchMedia("(pointer: coarse)").matches) ac(e, d.id);
              }}
              onDoubleClick={(e) => {
                if (!window.matchMedia("(pointer: coarse)").matches) ac(e, d.id);
              }}
              className={`group/satir border-t border-white/[0.06] hover:bg-white/[0.04] [@media(pointer:fine)]:cursor-pointer ${d.vurgulu ? "bg-[var(--accent-soft)]" : ""} ${aktifId === d.id ? "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] shadow-[inset_3px_0_0_var(--accent)]" : gorunum === "C" ? (d.kapali ? "opacity-60 shadow-[inset_4px_0_0_#ff6b60]" : "shadow-[inset_4px_0_0_#3ecf8e]") : ""}`}
            >
              {sutunlar.map((c) => <Fragment key={c.anahtar}>{hucreler[c.anahtar](d)}</Fragment>)}
              <td className="sticky right-0 hidden bg-[var(--yuzey,#1c2432)] p-0 [@media(pointer:coarse)]:table-cell">
                <div className="flex items-center justify-center px-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/kokpit/dava-dosyalari/${d.id}`)}
                    aria-label="Dosyayı aç"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-white/55 active:bg-white/15 active:text-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {satirlar.length === 0 && (
            <tr>
              <td colSpan={sutunlar.length + 1} className="px-4 py-8 text-center text-white/40">
                Kayıt bulunamadı.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
    </>
  );
}
