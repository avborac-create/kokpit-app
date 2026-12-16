"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Dugme } from "@/core/ui/button";
import { Girdi } from "@/core/ui/form";
import { evrakiPaylas } from "@/modules/cmk-dosyalari/lib/paylas";
import { PdfGoruntuleyici } from "@/modules/cmk-dosyalari/components/pdf-goruntuleyici";
import { BelgeTarayici } from "@/modules/cmk-dosyalari/components/belge-tarayici";
import { EvrakBirakmaAlani, useSayfaBirakmaKorumasi } from "@/modules/cmk-dosyalari/components/evrak-birakma-alani";
import { evrakGuncelle, evrakSil, evrakYukle, type EvrakHedefi } from "@/modules/cmk-dosyalari/lib/evrak-actions";

export type EvrakKaydi = {
  id: string;
  ad: string;
  klasor: string;
  evrakTarihi: string | null; // YYYY-MM-DD
  mimeTipi: string;
  boyutBayt: number;
  onizlemeTuru: "PDF" | "RESIM" | "METIN" | "YOK";
  ozel: boolean; // true: yalniz giris yapan avukatin gorebildigi evrak
};

const CMK_KLASORLERI = ["İddianame", "Duruşma Zabıtları", "İfadeler", "Tutanaklar", "Şikayet", "Dilekçeler", "Mahkeme Evrakları", "Kurum Cevapları", "Tebligatlar", "Hazırlanan Dilekçeler"];
const DAVA_KLASORLERI = ["Dilekçeler", "Cevap ve Savunma", "Delil ve Bilirkişi", "Tutanaklar", "Ara Kararlar", "Karar", "Vekâletname", "Mahkeme Evrakları", "Kurum Cevapları", "Tebligatlar", "Hazırlanan Dilekçeler"];
const HEDEF_KLASORLERI = { cmk: CMK_KLASORLERI, dava: DAVA_KLASORLERI };

// "Ek 1: ...", "Ek-2", "Ek evrak" gibi adlar ana evraka ek olan belgelerdir.
function ekMi(ad: string) {
  return /(^|[\s—-])ek\s*-?\s*\d+\s*[:.)]/i.test(ad) || /\bek evrak\b/i.test(ad);
}

// "Banka cevabı — Ek 2: İmza Sirküleri" -> ana evrak adı "Banka cevabı", ek no 2, etiket "İmza Sirküleri".
function ekAyir(ad: string) {
  const m = ad.match(/^(.*?)\s*[—-]\s*Ek\s*(\d+)\s*:\s*(.*)$/i);
  return m ? { ana: m[1].trim(), no: Number(m[2]), etiket: m[3].trim() } : null;
}

// Ekleri, ana evrakın hemen altına (ek no sırasıyla) toplar; ana evrakı bulunamayan ek sonda kalır.
function agacSirala(liste: EvrakKaydi[]): EvrakKaydi[] {
  const ekler = liste.filter((e) => ekAyir(e.ad));
  const yerlesen = new Set<string>();
  const sonuc: EvrakKaydi[] = [];
  for (const e of liste) {
    if (ekAyir(e.ad)) continue;
    sonuc.push(e);
    const kendi = ekler.filter((k) => ekAyir(k.ad)!.ana === e.ad).sort((a, b) => ekAyir(a.ad)!.no - ekAyir(b.ad)!.no);
    for (const k of kendi) {
      sonuc.push(k);
      yerlesen.add(k.id);
    }
  }
  for (const k of ekler) if (!yerlesen.has(k.id)) sonuc.push(k);
  return sonuc;
}

function tarihYaz(t: string | null) {
  if (!t) return "Tarihsiz";
  const [y, a, g] = t.split("-");
  return `${g}.${a}.${y}`;
}

function boyutYaz(b: number) {
  return b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}

// CMK dosyasi evrak alani: solda klasor agaci (evrak bazinda) ya da tarih
// sirali liste, sagda secili evrakin onizlemesi.
export function EvrakPaneli({ dosyaId, evraklar, hedef = "cmk", ilkSeciliId }: { dosyaId: string; evraklar: EvrakKaydi[]; hedef?: EvrakHedefi; ilkSeciliId?: string | null }) {
  useSayfaBirakmaKorumasi(); // bölge dışına bırakılan dosya tarayıcıda açılmasın
  const [alan, setAlan] = useState<"dosya" | "ozel">("dosya");
  const dosyaEvraklari = evraklar.filter((e) => !e.ozel);
  const ozelEvraklar = evraklar.filter((e) => e.ozel);
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {(
          [
            ["dosya", "DOSYA EVRAKLARI", dosyaEvraklari.length],
            ["ozel", "AVUKATA ÖZEL", ozelEvraklar.length],
          ] as const
        ).map(([anahtar, etiket, adet]) => (
          <button
            key={anahtar}
            type="button"
            onClick={() => setAlan(anahtar)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              alan === anahtar
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[#6db8ff]"
                : "border-white/15 text-white/60 hover:bg-white/[0.06]"
            }`}
          >
            {etiket} <span className="ml-1 text-xs opacity-60">{adet}</span>
          </button>
        ))}
      </div>
      {alan === "ozel" && (
        <p className="mb-3 text-xs text-white/45">
          🔒 Bu alandaki evrakları yalnızca siz görürsünüz (duruşma hazırlığı notları, taslaklar vb.). Diğer avukatlar ve
          yöneticiler göremez; her avukatın kendi özel alanı vardır.
        </p>
      )}
      <EvrakAlani
        key={alan}
        dosyaId={dosyaId}
        hedef={hedef}
        evraklar={alan === "dosya" ? dosyaEvraklari : ozelEvraklar}
        ozel={alan === "ozel"}
        ilkSeciliId={alan === "dosya" ? ilkSeciliId : null}
      />
    </div>
  );
}

// Bilgisayarda liste sütunlu tablo gibi görünür (Fluent / OneDrive düzeni); telefonda tek sütun.
const SATIR_KOLONLARI = "lg:gap-2 lg:grid-cols-[minmax(0,1fr)_130px_84px] xl:grid-cols-[minmax(0,1fr)_150px_130px_84px]";

type Siralama = "tarih" | "tur";
// Telefonda evrak listesinin yeri (kullanıcı yerinde seçer, hatırlanır).
type MobilDuzen = "cekmece" | "bolme" | "serit";
const MOBIL_DUZENLER: { anahtar: MobilDuzen; etiket: string }[] = [
  { anahtar: "cekmece", etiket: "☰ Soldan çekmece" },
  { anahtar: "bolme", etiket: "⬍ Ayarlı dikey bölme" },
  { anahtar: "serit", etiket: "▭ Alt küçük resim şeridi" },
];
type Gruplama = "liste" | "tur" | "kaynak" | "yil";
type SiralamaSecimi = "tarih-yeni" | "tarih-eski" | "ad-az" | "ad-za";

const GRUPLAMA_SECENEKLERI: { anahtar: Gruplama; etiket: string; simge: string }[] = [
  { anahtar: "liste", etiket: "Liste (Gruplama Yok)", simge: "☰" },
  { anahtar: "tur", etiket: "Evrak Türüne Göre", simge: "📄" },
  { anahtar: "kaynak", etiket: "Evrak Kaynağına Göre", simge: "👥" },
  { anahtar: "yil", etiket: "Yıla Göre", simge: "📅" },
];
const SIRALAMA_SECENEKLERI: { anahtar: SiralamaSecimi; etiket: string; kisa: string }[] = [
  { anahtar: "tarih-yeni", etiket: "Tarih: Yeniden Eskiye", kisa: "Tarih ↓" },
  { anahtar: "tarih-eski", etiket: "Tarih: Eskiden Yeniye", kisa: "Tarih ↑" },
  { anahtar: "ad-az", etiket: "Belge Adı: A-Z", kisa: "Ad A-Z" },
  { anahtar: "ad-za", etiket: "Belge Adı: Z-A", kisa: "Ad Z-A" },
];

// PROTOTİP: Evrakın kaynağı henüz ayrı bir alan değil; klasörden türetilir.
const KAYNAK_SIRASI = ["Mahkeme / Savcılık", "Kurumlar", "Büromuz / Taraflar", "Diğer"];
const KAYNAK_HARITASI: Record<string, string> = {
  "İddianame": "Mahkeme / Savcılık", "Duruşma Zabıtları": "Mahkeme / Savcılık", "İfadeler": "Mahkeme / Savcılık", "Tutanaklar": "Mahkeme / Savcılık",
  "Mahkeme Evrakları": "Mahkeme / Savcılık", "Ara Kararlar": "Mahkeme / Savcılık", "Karar": "Mahkeme / Savcılık", "Tebligatlar": "Mahkeme / Savcılık",
  "Kurum Cevapları": "Kurumlar",
  "Dilekçeler": "Büromuz / Taraflar", "Hazırlanan Dilekçeler": "Büromuz / Taraflar", "Cevap ve Savunma": "Büromuz / Taraflar", "Şikayet": "Büromuz / Taraflar",
  "Vekâletname": "Büromuz / Taraflar", "Delil ve Bilirkişi": "Büromuz / Taraflar",
};
const kaynakBul = (klasor: string) => KAYNAK_HARITASI[klasor] ?? "Diğer";
const yilBul = (e: EvrakKaydi) => (e.evrakTarihi ? e.evrakTarihi.slice(0, 4) : "Tarihsiz");

function grupAnahtari(e: EvrakKaydi, g: Gruplama) {
  return g === "kaynak" ? kaynakBul(e.klasor) : g === "yil" ? yilBul(e) : g === "tur" ? e.klasor : "";
}

function evrakSirala2(a: EvrakKaydi, b: EvrakKaydi, s: SiralamaSecimi) {
  const ad = a.ad.localeCompare(b.ad, "tr");
  if (s === "ad-az") return ad;
  if (s === "ad-za") return -ad;
  return yalnizTarih(a, b, s === "tarih-eski") || ad;
}

// Acilir menu: disina tiklayinca kapanir.
function AcilirMenu({ dugme, aktifMi, children, hizala = "sol" }: { dugme: React.ReactNode; aktifMi?: boolean; children: (kapat: () => void) => React.ReactNode; hizala?: "sol" | "sag" }) {
  const [acik, setAcik] = useState(false);
  const kok = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!acik) return;
    const disTik = (ev: MouseEvent) => {
      if (kok.current && !kok.current.contains(ev.target as Node)) setAcik(false);
    };
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && setAcik(false);
    document.addEventListener("mousedown", disTik);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", disTik);
      document.removeEventListener("keydown", esc);
    };
  }, [acik]);
  return (
    <div ref={kok} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={() => setAcik((a) => !a)}
        className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs lg:py-1.5 ${aktifMi ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[#6db8ff]" : "border-white/15 text-white/75 hover:bg-white/[0.06]"}`}
      >
        {dugme}
      </button>
      {acik && (
        <div role="menu" className={`absolute top-full z-20 mt-1 min-w-52 rounded-xl border border-white/15 bg-[color-mix(in_srgb,var(--background-2)_92%,black)] p-1 shadow-xl ${hizala === "sag" ? "right-0" : "left-0"}`}>
          {children(() => setAcik(false))}
        </div>
      )}
    </div>
  );
}

function MenuOgesi({ secili, onClick, children }: { secili: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={secili}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs ${secili ? "bg-[var(--accent-soft)] font-semibold text-[#6db8ff]" : "text-white/75 hover:bg-white/[0.06]"}`}
    >
      <span>{children}</span>
      {secili && <span>✓</span>}
    </button>
  );
}

function turSirasi(klasor: string, sira: string[]) {
  const i = sira.indexOf(klasor);
  return i === -1 ? 99 : i;
}

// Tarih karsilastirmasi; tarihsizler her zaman sonda. Esitlikte 0 doner.
function yalnizTarih(a: EvrakKaydi, b: EvrakKaydi, artan: boolean) {
  if (!a.evrakTarihi && !b.evrakTarihi) return 0;
  if (!a.evrakTarihi) return 1;
  if (!b.evrakTarihi) return -1;
  return artan ? a.evrakTarihi.localeCompare(b.evrakTarihi) : b.evrakTarihi.localeCompare(a.evrakTarihi);
}

function evrakSirala(a: EvrakKaydi, b: EvrakKaydi, siralama: Siralama, artan: boolean, sira: string[]) {
  const tur = turSirasi(a.klasor, sira) - turSirasi(b.klasor, sira) || a.klasor.localeCompare(b.klasor, "tr");
  const tarih = yalnizTarih(a, b, artan);
  return (siralama === "tur" ? tur || tarih : tarih || tur) || a.ad.localeCompare(b.ad, "tr");
}

function EvrakAlani({ dosyaId, evraklar, ozel, hedef, ilkSeciliId }: { dosyaId: string; evraklar: EvrakKaydi[]; ozel: boolean; hedef: EvrakHedefi; ilkSeciliId?: string | null }) {
  const KLASOR_SIRASI = HEDEF_KLASORLERI[hedef];
  const [gruplama, setGruplama] = useState<Gruplama>("tur");
  const [siralamaSecimi, setSiralamaSecimi] = useState<SiralamaSecimi>("tarih-eski");
  const [arama, setArama] = useState("");
  // Telefonda önizleme hep tam ekran görünür; evrak listesi soldan kayan çekmecedir (konum yoluna dokununca açılır).
  // Bilgisayarda liste ve önizleme yan yanadır.
  const [cekmeceAcik, setCekmeceAcik] = useState(false);
  const [mobilDuzen, setMobilDuzen] = useState<MobilDuzen>("cekmece");
  const [bolmeYuks, setBolmeYuks] = useState(280); // dikey bölmede liste yüksekliği (px)
  const surukleme = useRef<{ y: number; h: number } | null>(null);
  // Bilgisayarda liste/önizleme arasındaki ayırıcı: sürükleyerek esnetilir, çift tıklayınca varsayılana döner (tarayıcıda hatırlanır).
  const izgaraRef = useRef<HTMLDivElement>(null);
  const [listeGenisligi, setListeGenisligi] = useState<number | null>(null);
  const [ayiriciSuruklu, setAyiriciSuruklu] = useState(false);
  useEffect(() => {
    const k = Number(window.localStorage.getItem("evrak-liste-genisligi"));
    if (!(k > 0)) return;
    const z = window.setTimeout(() => setListeGenisligi(k), 0);
    return () => window.clearTimeout(z);
  }, []);
  function genislikSinirla(px: number) {
    const toplam = izgaraRef.current?.clientWidth ?? 1200;
    return Math.round(Math.min(Math.max(px, 280), Math.max(toplam - 360, 280)));
  }
  function ayiriciSurukle(e: React.PointerEvent<HTMLDivElement>) {
    const kap = izgaraRef.current;
    if (!kap) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setAyiriciSuruklu(true);
    const sol = kap.getBoundingClientRect().left;
    const tasi = (ev: PointerEvent) => setListeGenisligi(genislikSinirla(ev.clientX - sol - 8));
    const birak = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", tasi);
      window.removeEventListener("pointerup", birak);
      setAyiriciSuruklu(false);
      window.localStorage.setItem("evrak-liste-genisligi", String(genislikSinirla(ev.clientX - sol - 8)));
    };
    window.addEventListener("pointermove", tasi);
    window.addEventListener("pointerup", birak);
  }
  function ayiriciKlavye(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const mevcut = listeGenisligi ?? (listeRef.current?.getBoundingClientRect().width ?? 560);
    const yeni = genislikSinirla(mevcut + (e.key === "ArrowRight" ? 24 : -24));
    setListeGenisligi(yeni);
    window.localStorage.setItem("evrak-liste-genisligi", String(yeni));
  }
  function ayiriciSifirla() {
    setListeGenisligi(null);
    window.localStorage.removeItem("evrak-liste-genisligi");
  }
  const [seciliId, setSeciliId] = useState<string | null>(() => {
    if (ilkSeciliId && evraklar.some((e) => e.id === ilkSeciliId)) return ilkSeciliId;
    const sirali = [...evraklar].sort((a, b) => evrakSirala(a, b, "tur", true, KLASOR_SIRASI));
    return sirali[0]?.id ?? null;
  });
  // Katlama: acik gruplarin anahtarlari. Baslangicta yalniz secili evrakin grubu acik; dosya bazinda hatirlanir.
  const [acikGruplar, setAcikGruplar] = useState<Set<string>>(new Set());
  // Satir sikligi: null = otomatik (telefonda rahat, bilgisayarda sik); kullanici degistirirse hatirlanir.
  const [yogunluk, setYogunluk] = useState<"rahat" | "sik" | null>(null);
  const [yonetimAcik, setYonetimAcik] = useState(false);
  // Panelin herhangi bir yerine bırakılan dosyalar: "Evrak ekle" bölümü kendiliğinden açılır, dosyalar seçili gelir.
  const [birakilan, setBirakilan] = useState<{ anahtar: number; dosyalar: File[] } | null>(null);
  const [panelSuruklenen, setPanelSuruklenen] = useState(false);
  const panelSayac = useRef(0);
  const yuklemeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bırakma ya da sürükleme bitince (iç bölge olayı durdursa bile) vurgu kalmasın.
    const sifirla = () => {
      panelSayac.current = 0;
      setPanelSuruklenen(false);
    };
    window.addEventListener("drop", sifirla, true);
    window.addEventListener("dragend", sifirla, true);
    return () => {
      window.removeEventListener("drop", sifirla, true);
      window.removeEventListener("dragend", sifirla, true);
    };
  }, []);
  function dosyalariKabulEt(dosyalar: File[]) {
    if (dosyalar.length === 0) return;
    setBirakilan({ anahtar: Date.now(), dosyalar });
    setYonetimAcik(true);
    setTimeout(() => yuklemeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
  }
  const dosyaSurukleniyor = (e: React.DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
  const [ekleriDahilEt, setEkleriDahilEt] = useState(true);
  const listeRef = useRef<HTMLDivElement>(null);
  const onizlemeRef = useRef<HTMLDivElement>(null);
  const ekSayisi = evraklar.filter((e) => ekMi(e.ad)).length;

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase("tr");
    return q ? evraklar.filter((e) => `${e.ad} ${e.klasor}`.toLocaleLowerCase("tr").includes(q)) : evraklar;
  }, [evraklar, arama]);

  const gruplar = useMemo(() => {
    const anahtarOf = (e: EvrakKaydi) => grupAnahtari(e, gruplama);
    const harita = new Map<string, EvrakKaydi[]>();
    for (const e of filtreli) harita.set(anahtarOf(e), [...(harita.get(anahtarOf(e)) ?? []), e]);
    const listeler = [...harita.entries()].map(([k, liste]) => [k, agacSirala([...liste].sort((x, y) => evrakSirala2(x, y, siralamaSecimi)))] as const);
    const yilYonu = siralamaSecimi === "tarih-eski" ? 1 : -1; // tarih sirasi yilin yonunu da belirler
    return listeler.sort(([ka], [kb]) => {
      if (gruplama === "kaynak") return KAYNAK_SIRASI.indexOf(ka) - KAYNAK_SIRASI.indexOf(kb);
      if (gruplama === "yil") return ka === "Tarihsiz" ? 1 : kb === "Tarihsiz" ? -1 : ka.localeCompare(kb) * yilYonu;
      return turSirasi(ka, KLASOR_SIRASI) - turSirasi(kb, KLASOR_SIRASI) || ka.localeCompare(kb, "tr");
    });
  }, [filtreli, gruplama, siralamaSecimi, KLASOR_SIRASI]);

  const seciliGrup = seciliId ? gruplar.find(([, liste]) => liste.some((e) => e.id === seciliId))?.[0] ?? null : null;
  const aramaVar = arama.trim() !== "";
  const grupAcikMi = (k: string) => aramaVar || acikGruplar.has(k);
  const katlamaAnahtari = `evrak-katlama:${dosyaId}:${ozel ? "ozel" : "dosya"}:${gruplama}`;

  function acikGuncelle(fn: (onceki: Set<string>) => Set<string>) {
    setAcikGruplar((onceki) => {
      const yeni = fn(onceki);
      try {
        localStorage.setItem(katlamaAnahtari, JSON.stringify([...yeni]));
      } catch {}
      return yeni;
    });
  }

  const duzListe = useMemo(() => agacSirala([...filtreli].sort((x, y) => evrakSirala2(x, y, siralamaSecimi))), [filtreli, siralamaSecimi]);
  const secili = evraklar.find((e) => e.id === seciliId) ?? null;
  const klasorler = [...new Set(evraklar.map((e) => e.klasor).concat(KLASOR_SIRASI))];

  // Ileri/geri gezinti listede gorunen sirayi izler (klasorlu ya da tek liste; ek filtresi uygulanir).
  // "Ekleri dahil et" kapalıysa hızlı gezinti ek evrakları atlar (liste hepsini göstermeye devam eder).
  const tumSira = gruplama !== "liste" ? gruplar.flatMap(([, liste]) => liste) : duzListe;
  const gezinti = ekleriDahilEt ? tumSira : tumSira.filter((e) => !ekMi(e.ad) || e.id === seciliId);
  const sira = gezinti.findIndex((e) => e.id === seciliId);
  const onceki = sira > 0 ? gezinti[sira - 1] : null;
  const sonraki = sira >= 0 && sira < gezinti.length - 1 ? gezinti[sira + 1] : sira === -1 ? (gezinti[0] ?? null) : null;

  useEffect(() => {
    const tus = (ev: KeyboardEvent) => {
      const hedef = ev.target as HTMLElement | null;
      if (hedef && /^(INPUT|TEXTAREA|SELECT)$/.test(hedef.tagName)) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (hedef?.isContentEditable || hedef?.getAttribute("role") === "separator") return;
      // Yukarı/aşağı ok: listede görünen sırayla bir önceki / bir sonraki evrak (sayfa kaymasın diye varsayılan kaydırma engellenir).
      if (ev.key === "ArrowDown" && sonraki) {
        ev.preventDefault();
        setSeciliId(sonraki.id);
      } else if (ev.key === "ArrowUp" && onceki) {
        ev.preventDefault();
        setSeciliId(onceki.id);
      }
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [onceki, sonraki]);

  // Gruplama degisince ya da sayfa acilinca: kayitli katlama durumu varsa o, yoksa yalniz secili evrakin grubu acik.
  useEffect(() => {
    let kayit: string[] | null = null;
    try {
      const ham = localStorage.getItem(katlamaAnahtari);
      kayit = ham ? (JSON.parse(ham) as string[]) : null;
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayici deposundan (localStorage) okunur; sunucuda yoktur
    setAcikGruplar(new Set(kayit ?? (seciliGrup ? [seciliGrup] : [])));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalniz gruplama/dosya degisince yeniden yuklenir
  }, [katlamaAnahtari]);

  // Secili evrak degisince (oklar, Onceki/Sonraki) grubu kapaliysa acilir: secili evrak gizli kalmaz.
  useEffect(() => {
    if (!seciliGrup) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- secili evrakin grubu acik kalsin
    setAcikGruplar((onceki) => (onceki.has(seciliGrup) ? onceki : new Set(onceki).add(seciliGrup)));
  }, [seciliId, seciliGrup]);

  useEffect(() => {
    try {
      const k = localStorage.getItem("evrak-yogunluk");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayici deposundan sayfa acilinca bir kez okunur
      if (k === "rahat" || k === "sik") setYogunluk(k);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const d = localStorage.getItem("evrak-mobil-duzen");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayici deposundan sayfa acilinca bir kez okunur
      if (d === "cekmece" || d === "bolme" || d === "serit") setMobilDuzen(d);
      const h = Number(localStorage.getItem("evrak-bolme-yuksekligi"));
      if (h >= 140 && h <= 520) setBolmeYuks(h);
    } catch {}
  }, []);

  function mobilDuzenDegistir(d: MobilDuzen) {
    setMobilDuzen(d);
    setCekmeceAcik(false);
    try {
      localStorage.setItem("evrak-mobil-duzen", d);
    } catch {}
  }

  function yogunlukDegistir() {
    const etkin = yogunluk ?? (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches ? "sik" : "rahat");
    const yeni = etkin === "rahat" ? "sik" : "rahat";
    setYogunluk(yeni);
    try {
      localStorage.setItem("evrak-yogunluk", yeni);
    } catch {}
  }
  const dikey = yogunluk === "rahat" ? "py-3" : yogunluk === "sik" ? "py-1.5" : "py-3 lg:py-1.5";

  // Listeye dönünce açık evrak listenin ortasına gelsin (klasörü kapalıysa önce açılır).
  function listeyeDonVeOrtala() {
    setCekmeceAcik(true);
    if (seciliGrup) acikGuncelle((onceki) => new Set(onceki).add(seciliGrup));
    setTimeout(() => {
      const oge = listeRef.current?.querySelector(`[data-evrak-id="${seciliId}"]`);
      (oge ?? listeRef.current)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  }

  // Geniş ekranda ok tuşlarıyla gezerken seçili evrak liste içinde görünür kalsın.
  useEffect(() => {
    if (!seciliId || !window.matchMedia("(min-width: 1024px)").matches) return;
    listeRef.current?.querySelector(`[data-evrak-id="${seciliId}"]`)?.scrollIntoView({ block: "nearest" });
  }, [seciliId]);

  useEffect(() => {
    if (mobilDuzen !== "serit") return;
    document.querySelector(`[data-serit-id="${seciliId}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [seciliId, mobilDuzen]);

  function sec(id: string) {
    setSeciliId(id);
    // Dar ekranda (telefon) cekmece kapanir, onizleme tam ekran kalir; ustune kaydir.
    setCekmeceAcik(false);
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      setTimeout(() => onizlemeRef.current?.scrollIntoView({ block: "start" }), 30);
    }
  }

  function satir(e: EvrakKaydi, klasorGoster: boolean) {
    const ek = ekAyir(e.ad);
    // Ana evrakı listede olan ek: girintili, kısa adla ("↳ Ek 2: İmza Sirküleri").
    const sahipli = ek ? filtreli.some((x) => x.ad === ek.ana && x.klasor === e.klasor) : false;
    const ekAdedi = ek ? 0 : filtreli.filter((x) => ekAyir(x.ad)?.ana === e.ad && x.klasor === e.klasor).length;
    return (
      <button
        key={e.id}
        type="button"
        data-evrak-id={e.id}
        onClick={() => sec(e.id)}
        title={e.ad}
        className={`scroll-mt-14 flex w-full items-center justify-between gap-2 rounded-lg px-2 ${dikey} focus-visible:!outline-offset-[-2px] text-left text-sm max-lg:text-[13px] lg:grid lg:items-center ${SATIR_KOLONLARI} ${sahipli ? "ml-5 w-[calc(100%-1.25rem)] text-[13px]" : ""} ${
          e.id === seciliId ? "bg-[var(--accent-soft)] text-[#6db8ff]" : sahipli ? "text-white/60 hover:bg-white/[0.06]" : "text-white/75 hover:bg-white/[0.06]"
        }`}
      >
        <span className="min-w-0">
          <span className="block break-words leading-snug lg:line-clamp-3">
            {sahipli && ek ? `↳ Ek ${ek.no}: ${ek.etiket}` : e.ad}
            {ekAdedi > 0 && <span className="ml-2 rounded-full bg-white/[0.1] px-1.5 py-0.5 text-[10px] text-white/60">{ekAdedi} ek</span>}
          </span>
          <span className="mt-0.5 block text-[11px] text-white/45 lg:hidden">{tarihYaz(e.evrakTarihi)}{klasorGoster ? ` · ${e.klasor}` : ""}</span>
        </span>
        <span className="hidden truncate text-xs text-white/55 xl:block">{kaynakBul(e.klasor)}</span>
        <span className="hidden truncate text-xs text-white/55 lg:block">{e.klasor}</span>
        <span className="shrink-0 text-[11px] text-white/45 max-lg:hidden lg:text-xs lg:text-white/55">{tarihYaz(e.evrakTarihi)}</span>
        <span className="text-lg leading-none text-white/30 lg:hidden" aria-hidden="true">›</span>
      </button>
    );
  }

  return (
    <div
      ref={izgaraRef}
      style={listeGenisligi ? ({ "--lw": `${listeGenisligi}px` } as React.CSSProperties) : undefined}
      className={`relative grid grid-cols-1 gap-4 ${listeGenisligi ? "lg:grid-cols-[var(--lw)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"} ${ayiriciSuruklu ? "select-none" : ""}`}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Liste ve önizleme genişliğini ayarla (çift tıkla: sıfırla)"
        tabIndex={0}
        onPointerDown={ayiriciSurukle}
        onDoubleClick={ayiriciSifirla}
        onKeyDown={ayiriciKlavye}
        style={listeGenisligi ? { left: `calc(var(--lw) + 0.5rem - 8px)` } : { left: "calc((100% - 1rem) * 1.05 / 2.05 + 0.5rem - 8px)" }}
        className="group absolute inset-y-0 z-10 hidden w-4 cursor-col-resize touch-none items-center justify-center outline-none lg:flex"
      >
        <span className={`h-full w-[3px] rounded-full transition-colors group-hover:bg-[var(--accent)] group-focus-visible:bg-[var(--accent)] ${ayiriciSuruklu ? "bg-[var(--accent)]" : "bg-white/10"}`} />
        <span className="absolute top-1/2 h-10 w-[5px] -translate-y-1/2 rounded-full bg-white/35 group-hover:bg-[var(--accent)]" />
      </div>
      {cekmeceAcik && mobilDuzen === "cekmece" && <div className="fixed inset-0 z-40 bg-black/55 lg:hidden" onClick={() => setCekmeceAcik(false)} aria-hidden="true" />}
      <div
        ref={listeRef}
        style={{ "--bh": `${bolmeYuks}px` } as React.CSSProperties}
        onDragEnter={(e) => {
          if (!dosyaSurukleniyor(e)) return;
          e.preventDefault();
          panelSayac.current++;
          setPanelSuruklenen(true);
        }}
        onDragOver={(e) => {
          if (!dosyaSurukleniyor(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={(e) => {
          if (!dosyaSurukleniyor(e)) return;
          panelSayac.current = Math.max(0, panelSayac.current - 1);
          if (panelSayac.current === 0) setPanelSuruklenen(false);
        }}
        onDrop={(e) => {
          if (!dosyaSurukleniyor(e)) return;
          e.preventDefault();
          panelSayac.current = 0;
          setPanelSuruklenen(false);
          dosyalariKabulEt(Array.from(e.dataTransfer.files));
        }}
        className={`glass relative scroll-mt-4 rounded-2xl p-3 ${panelSuruklenen ? "ring-2 ring-[var(--accent)]" : ""} ${
          mobilDuzen === "cekmece"
            ? `max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:w-[82%] max-lg:max-w-sm max-lg:overflow-y-auto max-lg:rounded-none max-lg:bg-[var(--background-2)] max-lg:transition-transform ${cekmeceAcik ? "" : "max-lg:-translate-x-full max-lg:invisible"}`
            : mobilDuzen === "bolme"
              ? "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:h-[var(--bh)] max-lg:overflow-y-auto max-lg:rounded-b-none max-lg:border-t max-lg:border-white/20 max-lg:bg-[var(--background-2)]"
              : "max-lg:hidden"
        }`}
      >
        {panelSuruklenen && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-start justify-center rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[color-mix(in_srgb,var(--background-2)_82%,var(--accent))]">
            <div className="sticky top-24 mt-24 rounded-xl bg-black/40 px-5 py-4 text-center">
              <p className="text-lg font-semibold text-white">📎 Dosyayı buraya bırakın</p>
              <p className="mt-1 text-xs text-white/70">Bırakınca &ldquo;Evrak ekle&rdquo; bölümü açılır; klasör ve tarihi seçip yükleyebilirsiniz.</p>
            </div>
          </div>
        )}
        {mobilDuzen === "cekmece" && (
          <div className="mb-2 flex items-center justify-between lg:hidden">
            <span className="text-sm font-semibold text-white">Evraklar · {evraklar.length}</span>
            <button type="button" onClick={() => setCekmeceAcik(false)} aria-label="Listeyi kapat" className="flex h-11 w-11 items-center justify-center rounded-full text-lg text-white/70 hover:bg-white/10">
              ✕
            </button>
          </div>
        )}
        {mobilDuzen === "bolme" && (
          <div
            className="sticky top-0 z-20 -mx-3 -mt-3 mb-1 flex h-8 cursor-grab touch-none items-center justify-center bg-[var(--background-2)] lg:hidden"
            onPointerDown={(e) => {
              surukleme.current = { y: e.clientY, h: bolmeYuks };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (surukleme.current) setBolmeYuks(Math.max(140, Math.min(520, surukleme.current.h + (surukleme.current.y - e.clientY))));
            }}
            onPointerUp={() => {
              surukleme.current = null;
              try {
                localStorage.setItem("evrak-bolme-yuksekligi", String(bolmeYuks));
              } catch {}
            }}
            role="separator"
            aria-label="Liste yüksekliğini ayarla"
          >
            <span className="h-1.5 w-12 rounded-full bg-white/35" />
          </div>
        )}
        <BelgeTarayici dosyaId={dosyaId} klasorler={klasorler} ozel={ozel} hedef={hedef} dosyalarSecildi={dosyalariKabulEt} />
        <div className="mb-2 flex items-center gap-1.5">
          <Girdi value={arama} onChange={(e) => setArama(e.target.value)} placeholder="Evrakta ara…" className="!py-2 lg:!py-1.5" />
          <AcilirMenu dugme={<span title="Gruplama">{GRUPLAMA_SECENEKLERI.find((g) => g.anahtar === gruplama)?.simge} ▾</span>} aktifMi={gruplama !== "tur"}>
            {(kapat) =>
              GRUPLAMA_SECENEKLERI.map((g) => (
                <MenuOgesi key={g.anahtar} secili={gruplama === g.anahtar} onClick={() => { setGruplama(g.anahtar); kapat(); }}>
                  {g.simge} {g.etiket}
                </MenuOgesi>
              ))
            }
          </AcilirMenu>
          <AcilirMenu hizala="sag" dugme={<span title="Sıralama">{SIRALAMA_SECENEKLERI.find((x) => x.anahtar === siralamaSecimi)?.kisa} ▾</span>}>
            {(kapat) =>
              SIRALAMA_SECENEKLERI.map((x) => (
                <MenuOgesi key={x.anahtar} secili={siralamaSecimi === x.anahtar} onClick={() => { setSiralamaSecimi(x.anahtar); kapat(); }}>
                  {x.etiket}
                </MenuOgesi>
              ))
            }
          </AcilirMenu>
        </div>
        <p className="mb-2 px-1 text-[11px] text-white/35">
          {GRUPLAMA_SECENEKLERI.find((g) => g.anahtar === gruplama)?.etiket} · {SIRALAMA_SECENEKLERI.find((x) => x.anahtar === siralamaSecimi)?.etiket}
          {gruplama === "kaynak" && " · kaynak, klasörden türetilir (prototip)"}
        </p>

        {evraklar.length > 0 && (
          <div className="mb-1 flex flex-wrap items-center gap-1.5 px-1">
            {gruplama !== "liste" && gruplar.length > 1 && (
              <>
                <button type="button" onClick={() => acikGuncelle(() => new Set(gruplar.map(([k]) => k)))} className="min-h-9 rounded-lg px-2.5 text-xs text-[#6db8ff] hover:bg-white/[0.06]">
                  Tümünü aç
                </button>
                <button type="button" onClick={() => acikGuncelle(() => new Set())} className="min-h-9 rounded-lg px-2.5 text-xs text-[#6db8ff] hover:bg-white/[0.06]">
                  Tümünü kapat
                </button>
              </>
            )}
            <button type="button" onClick={yogunlukDegistir} className="ml-auto min-h-9 rounded-lg px-2.5 text-xs text-white/55 hover:bg-white/[0.06]" title="Satır sıklığını değiştir">
              Satırlar: {yogunluk === "rahat" ? "rahat" : yogunluk === "sik" ? "sık" : "otomatik"}
            </button>
          </div>
        )}

        {evraklar.length > 0 && (
          <div className={`mb-1 hidden gap-2 border-b border-white/10 px-2 pb-1.5 text-[11px] font-medium text-white/45 lg:grid ${SATIR_KOLONLARI}`}>
            <button type="button" className="text-left hover:text-white/80" onClick={() => setSiralamaSecimi((s) => (s === "ad-az" ? "ad-za" : "ad-az"))}>
              Ad {siralamaSecimi === "ad-az" ? "▲" : siralamaSecimi === "ad-za" ? "▼" : ""}
            </button>
            <span className="hidden xl:block">Kaynak</span>
            <span>Tür</span>
            <button type="button" className="text-left hover:text-white/80" onClick={() => setSiralamaSecimi((s) => (s === "tarih-yeni" ? "tarih-eski" : "tarih-yeni"))}>
              Tarih {siralamaSecimi === "tarih-eski" ? "▲" : siralamaSecimi === "tarih-yeni" ? "▼" : ""}
            </button>
            <span className="lg:hidden" />
          </div>
        )}

        {evraklar.length === 0 && (
          <p className="px-2 py-6 text-center text-sm text-white/40">
            {ozel ? "Özel evrakınız yok. Aşağıdan ekleyebilirsiniz." : "Henüz evrak yok."}
          </p>
        )}

        {gruplama !== "liste"
          ? gruplar.map(([klasor, liste]) => {
              const kapali = !grupAcikMi(klasor);
              const seciliBurada = kapali && klasor === seciliGrup;
              return (
                <div key={klasor} className="mb-1">
                  <button
                    type="button"
                    aria-expanded={!kapali}
                    onClick={() =>
                      acikGuncelle((onceki) => {
                        const yeni = new Set(onceki);
                        if (yeni.has(klasor)) yeni.delete(klasor);
                        else yeni.add(klasor);
                        return yeni;
                      })
                    }
                    className={`sticky top-0 z-10 flex min-h-11 w-full items-center justify-between rounded-lg bg-[color-mix(in_srgb,var(--background-2)_88%,black)] px-2 ${dikey} text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--background-2)_88%,white)]`}
                  >
                    <span>
                      <span className="inline-block w-5 text-[#6db8ff]">{kapali ? "▸" : "▾"}</span>
                      {klasor}
                      {seciliBurada && <span className="ml-2 text-[11px] text-[#f0b35a]">● seçili evrak burada</span>}
                    </span>
                    <span className="text-xs text-white/40">{liste.length}</span>
                  </button>
                  {!kapali && <div className="ml-3 border-l border-white/10 pl-1.5">{liste.map((e) => satir(e, gruplama !== "tur"))}</div>}
                </div>
              );
            })
          : duzListe.map((e) => satir(e, true))}

        <div ref={yuklemeRef} className="mt-3 border-t border-white/10 pt-2">
          {/* Tek yükleme akışı: "Belge yükle" düğmesi, sürükle-bırak ve bu bölüm aynı formu kullanır. */}
          {!yonetimAcik && (
            <p className="text-[11px] text-white/45">
              📎 Dosyaları sürükleyip bu panelin üzerine bırakabilir ya da{" "}
              <button type="button" onClick={() => setYonetimAcik(true)} className="text-[#6db8ff] hover:underline">
                Evrak ekle
              </button>
              {" "}diyebilirsiniz.
            </p>
          )}
          {yonetimAcik && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/80">Evrak ekle</span>
              <button type="button" onClick={() => setYonetimAcik(false)} className="py-1 text-xs text-[#6db8ff] hover:underline">
                Kapat ▲
              </button>
            </div>
          )}
          {yonetimAcik && <YuklemeFormu dosyaId={dosyaId} klasorler={klasorler} ozel={ozel} hedef={hedef} disaridan={birakilan} />}
        </div>
      </div>

      {mobilDuzen === "serit" && evraklar.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 overflow-x-auto border-t border-white/20 bg-[var(--background-2)] p-2 lg:hidden">
          {tumSira.map((e) => (
            <button
              key={e.id}
              type="button"
              data-serit-id={e.id}
              onClick={() => sec(e.id)}
              className={`flex h-32 w-28 shrink-0 flex-col justify-between rounded-xl border p-2 text-left ${e.id === seciliId ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-white/15 bg-white/[0.04]"}`}
            >
              <span className="text-2xl">{e.onizlemeTuru === "RESIM" ? "🖼️" : "📄"}</span>
              <span className="line-clamp-3 text-xs leading-tight text-white/90">{e.ad}</span>
              <span className="text-[10px] text-white/45">{tarihYaz(e.evrakTarihi)}</span>
            </button>
          ))}
        </div>
      )}
      <div
        ref={onizlemeRef}
        className={`glass min-h-[60vh] scroll-mt-4 rounded-2xl p-3 lg:min-h-[70vh] lg:pb-3 ${mobilDuzen === "cekmece" ? "pb-24" : mobilDuzen === "bolme" ? "pb-[calc(var(--bh)+1.5rem)]" : "pb-44"}`}
        style={{ "--bh": `${bolmeYuks}px` } as React.CSSProperties}
      >
        {secili ? (
          <Onizleme
            key={secili.id}
            dosyaId={dosyaId}
            evrak={secili}
            klasorler={klasorler}
            hedef={hedef}
            listeyeDon={listeyeDonVeOrtala}
            mobilDuzen={mobilDuzen}
            mobilDuzenDegistir={mobilDuzenDegistir}
            gezinti={{ onceki: onceki ? () => setSeciliId(onceki.id) : null, sonraki: sonraki ? () => setSeciliId(sonraki.id) : null, sira: sira >= 0 ? sira + 1 : 0, toplam: gezinti.length, ekSayisi, ekleriDahilEt, ekDegistir: setEkleriDahilEt }}
          />
        ) : (
          <p className="py-24 text-center text-sm text-white/40">Soldan bir evrak seçin.</p>
        )}
      </div>
    </div>
  );
}

function YuklemeFormu({ dosyaId, klasorler, ozel, hedef, disaridan }: { dosyaId: string; klasorler: string[]; ozel: boolean; hedef: EvrakHedefi; disaridan?: { anahtar: number; dosyalar: File[] } | null }) {
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const [secilenSayi, setSecilenSayi] = useState(0);
  return (
    <form
      className="mt-2 space-y-2"
      action={(fd) => {
        setHata("");
        if (fd.getAll("dosya").filter((d) => d instanceof File && d.size > 0).length === 0) {
          setHata("Önce en az bir dosya seçin ya da sürükleyip bırakın.");
          return;
        }
        basla(async () => {
          try {
            await evrakYukle(dosyaId, fd, hedef);
          } catch (e) {
            setHata(e instanceof Error ? e.message : "Yüklenemedi.");
          }
        });
      }}
    >
      {ozel && <input type="hidden" name="ozel" value="1" />}
      <EvrakBirakmaAlani name="dosya" onDegisti={setSecilenSayi} disaridan={disaridan} />
      <Girdi name="klasor" list="cmk-klasorler" placeholder="Klasör (ör. İfadeler)" required className="!py-1.5" />
      <datalist id="cmk-klasorler">
        {klasorler.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
      <Girdi name="evrakTarihi" type="date" className="!py-1.5" title="Boşsa dosya adından yakalanır" />
      {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
      <Dugme type="submit" boyut="kompakt" disabled={bekliyor}>
        {bekliyor ? "Yükleniyor…" : secilenSayi > 0 ? `Yükle (${secilenSayi})` : "Yükle"}
      </Dugme>
    </form>
  );
}

function Onizleme({
  dosyaId,
  evrak,
  klasorler,
  hedef,
  listeyeDon,
  mobilDuzen,
  mobilDuzenDegistir,
  gezinti,
}: {
  dosyaId: string;
  evrak: EvrakKaydi;
  klasorler: string[];
  hedef: EvrakHedefi;
  listeyeDon: () => void;
  mobilDuzen: MobilDuzen;
  mobilDuzenDegistir: (d: MobilDuzen) => void;
  gezinti: { onceki: (() => void) | null; sonraki: (() => void) | null; sira: number; toplam: number; ekSayisi: number; ekleriDahilEt: boolean; ekDegistir: (d: boolean) => void };
}) {
  const [duzenle, setDuzenle] = useState(false);
  const [menuAcik, setMenuAcik] = useState(false);
  const menuKok = useRef<HTMLDivElement>(null);
  const [bekliyor, basla] = useTransition();
  const yol = `/api/cmk-evrak/${evrak.id}`;

  useEffect(() => {
    if (!menuAcik) return;
    const disTik = (ev: Event) => {
      if (menuKok.current && !menuKok.current.contains(ev.target as Node)) setMenuAcik(false);
    };
    document.addEventListener("pointerdown", disTik);
    return () => document.removeEventListener("pointerdown", disTik);
  }, [menuAcik]);

  function whatsappPaylas() {
    basla(async () => {
      const uzanti = evrak.mimeTipi === "application/pdf" ? ".pdf" : evrak.mimeTipi.includes("udf") ? ".udf" : "";
      try {
        await evrakiPaylas(evrak.id, `${evrak.ad.replace(/[\/:*?"<>|]/g, "")}${uzanti}`, `${evrak.ad} — ekteki evrak`);
      } catch {
        window.alert("Evrak paylaşılamadı; İndir düğmesini kullanın.");
      }
    });
  }
  function evrakiSil() {
    if (window.confirm(`"${evrak.ad}" evrakı silinsin mi?`)) basla(() => evrakSil(dosyaId, evrak.id, hedef));
  }

  return (
    <div>
      <div className="mb-3 hidden items-center justify-between gap-2 rounded-xl bg-white/[0.05] p-1.5 lg:flex">
        <Dugme type="button" varyant="ikincil" boyut="kompakt" disabled={!gezinti.onceki} onClick={() => gezinti.onceki?.()}>
          ‹ Önceki
        </Dugme>
        <button type="button" onClick={listeyeDon} className="rounded-lg px-2 py-1.5 text-xs text-white/70 hover:bg-white/[0.06]" title="Listede bu evraka dön">
          {gezinti.sira > 0 ? `${gezinti.sira} / ${gezinti.toplam}` : `— / ${gezinti.toplam}`} <span className="text-[#6db8ff]">· Listede göster</span>
        </button>
        <Dugme type="button" varyant="ikincil" boyut="kompakt" disabled={!gezinti.sonraki} onClick={() => gezinti.sonraki?.()}>
          Sonraki ›
        </Dugme>
      </div>
      {gezinti.ekSayisi > 0 && (
        <label className="mb-3 flex cursor-pointer items-center gap-2 px-1 text-sm text-white/75">
          <input type="checkbox" checked={gezinti.ekleriDahilEt} onChange={(e) => gezinti.ekDegistir(e.target.checked)} className="h-4 w-4" />
          Ekleri dahil et <span className="text-xs text-white/40">(hızlı gezinti · {gezinti.ekSayisi} ek evrak)</span>
        </label>
      )}
      {/* Telefon: konum yolu. Hangi klasörde, hangi evrakta olduğun hep görünür; dokununca liste soldan açılır. */}
      <div className="sticky top-0 z-20 -mx-1 mb-1 flex h-10 items-center gap-0.5 rounded-lg border border-white/10 bg-[color-mix(in_srgb,var(--background-2)_88%,black)] px-1 lg:hidden">
        <button type="button" onClick={listeyeDon} className="flex h-9 min-w-0 flex-1 items-center gap-1 rounded-lg px-1 text-left hover:bg-white/10 active:bg-white/10" aria-label="Evrak listesini aç" title="Listeyi aç">
          <span className="flex h-9 w-8 shrink-0 items-center justify-center text-base text-white/80">☰</span>
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-white">{evrak.ad}</span>
          <span className="shrink-0 px-1 text-[11px] text-[#6db8ff]">{gezinti.sira > 0 ? `${gezinti.sira}/${gezinti.toplam}` : `—/${gezinti.toplam}`}</span>
        </button>
        <button type="button" disabled={!gezinti.onceki} onClick={() => gezinti.onceki?.()} className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-lg text-white/85 hover:bg-white/10 disabled:opacity-30" aria-label="Önceki evrak">
          ‹
        </button>
        <button type="button" disabled={!gezinti.sonraki} onClick={() => gezinti.sonraki?.()} className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-lg text-white/85 hover:bg-white/10 disabled:opacity-30" aria-label="Sonraki evrak">
          ›
        </button>
        <div ref={menuKok} className="relative shrink-0">
          <button type="button" aria-haspopup="menu" aria-expanded={menuAcik} onClick={() => setMenuAcik((a) => !a)} className="flex h-9 w-9 items-center justify-center rounded-lg text-lg text-white/85 hover:bg-white/10" aria-label="Diğer işlemler">
            ⋯
          </button>
          {menuAcik && (
            <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-white/15 bg-[color-mix(in_srgb,var(--background-2)_92%,black)] p-1 shadow-xl">
              <a role="menuitem" href={`${yol}?tur=orijinal`} onClick={() => setMenuAcik(false)} className="flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-sm text-white/85 hover:bg-white/[0.06]">⬇ İndir</a>
              <button type="button" role="menuitem" disabled={bekliyor} onClick={() => { setMenuAcik(false); whatsappPaylas(); }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06] disabled:opacity-40">💬 WhatsApp</button>
              <button type="button" role="menuitem" onClick={() => { setMenuAcik(false); setDuzenle((d) => !d); }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-white/85 hover:bg-white/[0.06]">✎ Adı / klasörü düzenle</button>
              <p className="mt-1 border-t border-white/10 px-2.5 pb-0.5 pt-2 text-[10px] uppercase tracking-wider text-white/40">Liste görünümü</p>
              {MOBIL_DUZENLER.map((d) => (
                <MenuOgesi key={d.anahtar} secili={mobilDuzen === d.anahtar} onClick={() => { mobilDuzenDegistir(d.anahtar); setMenuAcik(false); }}>
                  {d.etiket}
                </MenuOgesi>
              ))}
              <button type="button" role="menuitem" disabled={bekliyor} onClick={() => { setMenuAcik(false); evrakiSil(); }} className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-lg border-t border-white/10 px-2.5 text-left text-sm text-[#ff7a70] hover:bg-white/[0.06] disabled:opacity-40">🗑 Sil</button>
            </div>
          )}
        </div>
      </div>
      <p className="mb-1.5 px-1 text-[11px] text-white/45 lg:hidden">
        {evrak.klasor} · {tarihYaz(evrak.evrakTarihi)} · {boyutYaz(evrak.boyutBayt)}
      </p>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 max-lg:hidden">
        <div>
          <h3 className="text-base font-semibold text-white">{evrak.ad}</h3>
          <p className="text-xs text-white/40">
            {evrak.klasor} · {tarihYaz(evrak.evrakTarihi)} · {boyutYaz(evrak.boyutBayt)}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`${yol}?tur=orijinal`}>
            <Dugme type="button" varyant="ikincil" boyut="kompakt">
              İndir
            </Dugme>
          </a>
          <Dugme
            type="button"
            varyant="ikincil"
            boyut="kompakt"
            disabled={bekliyor}
            onClick={() =>
              basla(async () => {
                const uzanti = evrak.mimeTipi === "application/pdf" ? ".pdf" : evrak.mimeTipi.includes("udf") ? ".udf" : "";
                try {
                  await evrakiPaylas(evrak.id, `${evrak.ad.replace(/[\/:*?"<>|]/g, "")}${uzanti}`, `${evrak.ad} — ekteki evrak`);
                } catch {
                  window.alert("Evrak paylaşılamadı; İndir düğmesini kullanın.");
                }
              })
            }
          >
            WhatsApp
          </Dugme>
          <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => setDuzenle((d) => !d)}>
            Adı / klasörü düzenle
          </Dugme>
          <Dugme
            type="button"
            varyant="tehlike"
            boyut="kompakt"
            disabled={bekliyor}
            onClick={() => {
              if (window.confirm(`"${evrak.ad}" evrakı silinsin mi?`)) basla(() => evrakSil(dosyaId, evrak.id, hedef));
            }}
          >
            Sil
          </Dugme>
        </div>
      </div>

      {duzenle && (
        <form
          className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-white/10 p-3 sm:grid-cols-4"
          action={(fd) => {
            basla(async () => {
              await evrakGuncelle(dosyaId, evrak.id, fd, hedef);
              setDuzenle(false);
            });
          }}
        >
          <Girdi name="ad" defaultValue={evrak.ad} required />
          <Girdi name="klasor" list="cmk-klasorler-duzen" defaultValue={evrak.klasor} required />
          <datalist id="cmk-klasorler-duzen">
            {klasorler.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          <Girdi name="evrakTarihi" type="date" defaultValue={evrak.evrakTarihi ?? ""} />
          <Dugme type="submit" boyut="kompakt" disabled={bekliyor}>
            Kaydet
          </Dugme>
        </form>
      )}

      {evrak.onizlemeTuru === "PDF" && <PdfGoruntuleyici yol={yol} ad={evrak.ad} />}
      {evrak.onizlemeTuru === "RESIM" && <SayfaGoruntuleyici yol={yol} ad={evrak.ad} cokSayfaliMi={evrak.mimeTipi === "image/tiff"} />}
      {evrak.onizlemeTuru === "METIN" && (
        <iframe src={`${yol}?tur=html`} title={evrak.ad} className="h-[78vh] w-full rounded-xl bg-[#e9ebf0]" />
      )}
      {evrak.onizlemeTuru === "YOK" && (
        <p className="py-24 text-center text-sm text-white/40">Bu evrak türü için önizleme yok; indirerek açabilirsiniz.</p>
      )}
    </div>
  );
}

// Taranmis evrakin (TIF/resim) tum sayfalarini alt alta gosterir; kaydirdikca
// ya da oklarla gezildikce "Sayfa x / y" gostergesi guncellenir.
function SayfaGoruntuleyici({ yol, ad, cokSayfaliMi }: { yol: string; ad: string; cokSayfaliMi: boolean }) {
  const [sayfaSayisi, setSayfaSayisi] = useState<number | null>(cokSayfaliMi ? null : 1);
  const [aktif, setAktif] = useState(1);
  const kapsayici = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cokSayfaliMi) return;
    let iptal = false;
    fetch(`${yol}?tur=bilgi`)
      .then((r) => r.json())
      .then((v: { sayfa?: number }) => {
        if (!iptal) setSayfaSayisi(v.sayfa ?? 1);
      })
      .catch(() => {
        if (!iptal) setSayfaSayisi(1);
      });
    return () => {
      iptal = true;
    };
  }, [yol, cokSayfaliMi]);

  useEffect(() => {
    const kok = kapsayici.current;
    if (!kok || !sayfaSayisi) return;
    const gozlemci = new IntersectionObserver(
      (girdiler) => {
        const gorunen = girdiler.filter((g) => g.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (gorunen) setAktif(Number((gorunen.target as HTMLElement).dataset.sayfa));
      },
      { root: kok, threshold: [0.3, 0.6, 0.9] },
    );
    kok.querySelectorAll("[data-sayfa]").forEach((el) => gozlemci.observe(el));
    return () => gozlemci.disconnect();
  }, [sayfaSayisi]);

  function git(no: number) {
    const hedef = Math.min(Math.max(1, no), sayfaSayisi ?? 1);
    kapsayici.current?.querySelector(`[data-sayfa="${hedef}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  if (sayfaSayisi === null) return <p className="py-24 text-center text-sm text-white/40">Sayfalar hazırlanıyor…</p>;

  return (
    <div>
      <div className="mb-2 flex items-center justify-center gap-3 text-sm text-white/80">
        <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => git(aktif - 1)} disabled={aktif <= 1}>
          ‹ Önceki
        </Dugme>
        <span className="min-w-28 text-center font-medium">
          Sayfa {aktif} / {sayfaSayisi}
        </span>
        <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => git(aktif + 1)} disabled={aktif >= sayfaSayisi}>
          Sonraki ›
        </Dugme>
      </div>
      <div ref={kapsayici} className="max-h-[75vh] space-y-3 overflow-y-auto rounded-xl bg-[#e9ebf0] p-3">
        {Array.from({ length: sayfaSayisi }, (_, i) => i + 1).map((no) => (
          <div key={no} data-sayfa={no} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cokSayfaliMi ? `${yol}?tur=sayfa&no=${no}` : yol}
              alt={`${ad} — sayfa ${no}`}
              loading="lazy"
              className="mx-auto w-full max-w-3xl bg-[#ffffff] shadow"
            />
            <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-[#ffffff]">
              {no} / {sayfaSayisi}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
