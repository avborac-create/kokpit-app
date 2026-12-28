"use client";

import { SatirYildizi } from "@/core/hizli-dosya/canta-deposu";
import { SUZGEC_GORUNUMLERI, suzgecGorunumuYaz, useSuzgecGorunumu } from "./suzgec-gorunumu";
import { Fragment, useSyncExternalStore, useState, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import type { davaDosyalariniListele } from "@/modules/dava-dosyasi/lib/queries";
import { DAVA_DOSYALARI_SUTUN_ACIKLAMALARI } from "@/core/tablo-duzeni/dava-dosyalari-sutunlari";
import {
  kokpitNoGoster,
  buroNoGoster,
} from "@/modules/dava-dosyasi/lib/kokpit-no";
import { dosyaNoAyristir, sorusturmaMi } from "@/modules/dava-dosyasi/lib/dosya-kimligi";
import { etiketleriKaydet } from "@/core/arayuz-etiketi/actions";
import { sutunSirasiniVarsayilanYap } from "@/core/tablo-duzeni/actions";
import { SurukleSirala } from "@/core/ui/surukle-sirala";
import { MuvekkilHucresi, IlgiliKisiGorunumSecici } from "./ilgili-kisi-gorunumu";
import { KonuHucresi } from "./konu-hucresi";
import { konuTuru } from "@/modules/dava-dosyasi/lib/davanin-konusu";
import { SifatHucresi, type SifatSecenegi } from "./sifat-hucresi";
import { TopluIslemCubugu } from "./toplu-islem-cubugu";
import { torbaKumeMi } from "@/modules/dava-dosyasi/lib/kume-torba";
import { kumeLideriniBelirle } from "@/modules/dava-dosyasi/lib/kume-actions";
import { birimAdiniKisalt } from "@/modules/dava-dosyasi/lib/birim-kisaltma";
import { CMKDurumSecici } from "@/modules/cmk-dosyalari/components/cmk-durum-secici";
import { BOS_FILTRE, SutunFiltresi, filtreleriAbone, filtreleriOku, filtreleriYaz } from "./sutun-filtresi";

type Dosya = Awaited<ReturnType<typeof davaDosyalariniListele>>[number];

// Müvekkil sıfatı metni: liste değeri varsa onun adı; eski kayıtlarda enum'dan türetilir.
export function sifatMetni(dosya: Dosya): string {
  if (dosya.muvekkilSifatiDegeri?.etiket) return dosya.muvekkilSifatiDegeri.etiket;
  if (dosya.muvekkilSifati === "BORCLU") return "Borçlu";
  if (dosya.muvekkilSifati === "DIGER") return dosya.muvekkilSifatiDiger || "Diğer";
  return "Alacaklı";
}

// Sütun anahtarı -> hücre içeriği. Görünür sütun kümesi/sırası admin
// tarafında (Ayarlar > Sütun Düzeni) belirlenir - bu harita sadece NASIL
// render edileceğini tanımlar (bkz. dava-dosyalari/page.tsx).
// Tür sütunu kısa tutulur: Hukuk / Ceza / Soruşturma / İdari / İcra / AYM.
// Konu ayrı sütunda; diğer dosya türleri (İhtar vb.) kendi adıyla görünür.
function turMetni(dosya: Dosya): string {
  const kod = dosya.tur?.kod;
  const yargi = dosya.yargiKolu?.etiket;
  if (kod === "dava_dosyasi" && (!yargi || yargi === "Ceza") && sorusturmaMi(dosya.birimAdi, dosya.dosyaNo)) {
    return "Soruşturma";
  }
  return kod === "icra_dosyasi"
    ? "İcra"
    : kod === "dava_dosyasi" && yargi
      ? yargi === "Anayasa Mahkemesi"
        ? "AYM"
        : yargi
      : (dosya.tur?.etiket.replace(/ Dosyası$/, "") ?? "—");
}

// Dosya No yalnız "2026/1" kısmıdır; "Esas / Talimat / Değişik İş" ayrı Dosya Tipi sütununda.
function dosyaNoMetni(dosya: Dosya): string {
  const ayri = dosyaNoAyristir(dosya.dosyaNo);
  return ayri ? `${ayri.yil}/${ayri.sira}` : (dosya.dosyaNo ?? "—");
}
function dosyaTipiMetni(dosya: Dosya): string {
  return dosyaNoAyristir(dosya.dosyaNo)?.tur || "—";
}

// Her zaman içeriğinin tamamı görünecek kadar geniş olan sütunlar (elle daraltılamaz).
const HER_ZAMAN_SIGAN_SUTUNLAR = ["dosyaNo", "dosyaTipi"];

// Genişlik ölçümü için sütunun düz metni (otomatik daralma).
const OLCU_METINLERI: Record<string, (dosya: Dosya) => string> = {
  kayitNo: (d) => kokpitNoGoster(d),
  buroNo: (d) => String(buroNoGoster(d.buroNo) ?? ""),
  dosyaNo: (d) => dosyaNoMetni(d),
  dosyaTipi: (d) => dosyaTipiMetni(d),
  tur: (d) => turMetni(d),
  birimAdi: (d) => (d.birimAdi ? birimAdiniKisalt(d.birimAdi) : "—"),
  konu: (d) => d.konu ?? "",
  karsiTaraflar: (d) =>
    (d.karsiTaraflar[0]?.karsiTaraf.ad ?? "—") + (d.karsiTaraflar.length > 1 ? ` +${d.karsiTaraflar.length - 1}` : ""),
  sifat: (d) => sifatMetni(d),
  davaKonusu: (d) => d.davaKonusu ?? "+ konu ekle",
  muvekkiller: (d) =>
    d.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || "—",
  durum: (d) => d.durum.etiket,
  asama: (d) => d.durumKodu?.etiket ?? "—",
  sorumluAvukat: (d) => d.sorumluAvukat?.adSoyad ?? "—",
};

// Sutun filtresi: sutundaki (birden cok olabilen) degerler. Bos olan "—" sayilir.
const FILTRE_DEGERLERI: Record<string, (dosya: Dosya) => string[]> = {
  tur: (d) => [turMetni(d)],
  dosyaTipi: (d) => [dosyaTipiMetni(d)],
  birimAdi: (d) => [d.birimAdi ?? "—"],
  karsiTaraflar: (d) => (d.karsiTaraflar.length > 0 ? d.karsiTaraflar.map((kt) => kt.karsiTaraf.ad) : ["—"]),
  sifat: (d) => [sifatMetni(d)],
  davaKonusu: (d) => [d.davaKonusu?.trim() || "—"],
  muvekkiller: (d) => (d.muvekkiller.length > 0 ? d.muvekkiller.map((m) => m.musteri.adSoyadUnvan) : ["—"]),
  durum: (d) => [d.durum.etiket],
  asama: (d) => [d.durumKodu?.etiket ?? "—"],
  sorumluAvukat: (d) => [d.sorumluAvukat?.adSoyad ?? "—"],
};

const KARAKTER_GENISLIGI = 7.4;

type DurumSecenekleri = { durumKodlari: { deger: string; etiket: string }[]; asamalar: { deger: string; etiket: string }[] };

const SUTUN_HUCRELERI: Record<string, (dosya: Dosya, sifatlar: SifatSecenegi[], durumSec: DurumSecenekleri) => ReactNode> = {
  kayitNo: (dosya) => (
    <Link
      href={`/kokpit/dava-dosyalari/${dosya.id}`}
      className="truncate font-medium text-[#6db8ff] underline decoration-[#6db8ff]/40 underline-offset-4 hover:decoration-[#6db8ff]"
    >
      {kokpitNoGoster(dosya)}
    </Link>
  ),
  buroNo: (dosya) => buroNoGoster(dosya.buroNo),
  dosyaNo: (dosya) => dosyaNoMetni(dosya),
  dosyaTipi: (dosya) => dosyaTipiMetni(dosya),
  tur: (dosya) => {
    const borcluIcra = dosya.muvekkilSifati === "BORCLU" && dosya.tur?.kod === "icra_dosyasi";
    const metin = borcluIcra ? "Borçlu İcra" : turMetni(dosya);
    return <span className="truncate">{metin}</span>;
  },
  // Görünüm kısaltması ("Mahkemesi" → "Mah."): kayıtlı ad, arama ve süzgeç değerleri aynen kalır.
  birimAdi: (dosya) => (dosya.birimAdi ? birimAdiniKisalt(dosya.birimAdi) : "—"),
  // Listede yalnız ilk kaydedilen karşı taraf; fazlası "+N" ile, tamamı imleç üstüne gelince.
  karsiTaraflar: (dosya) => {
    const adlar = dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad);
    if (adlar.length === 0) return "—";
    if (adlar.length === 1) return adlar[0];
    return (
      <span className="flex min-w-0 items-center gap-1.5" title={adlar.join(", ")}>
        <span className="truncate">{adlar[0]}</span>
        <span className="shrink-0 rounded-full bg-white/10 px-1.5 text-xs text-white/60">+{adlar.length - 1}</span>
      </span>
    );
  },
  sifat: (dosya, sifatlar) => (
    <SifatHucresi dosyaId={dosya.id} metin={sifatMetni(dosya)} secilenId={dosya.muvekkilSifatiId} sifatlar={sifatlar} />
  ),
  davaKonusu: (dosya) => {
    const tur = konuTuru(turMetni(dosya));
    return <KonuHucresi dosyaId={dosya.id} konu={dosya.davaKonusu?.trim() ?? ""} kutuAdi={tur.ad} oneriler={tur.oneriler} />;
  },
  muvekkiller: (dosya) => (
    <MuvekkilHucresi
      muvekkiller={dosya.muvekkiller.map((m) => m.musteri.adSoyadUnvan)}
      ilgiliKisiler={dosya.ilgiliKisiler.map((k) => ({ ad: k.musteri.adSoyadUnvan, sifat: k.sifat }))}
    />
  ),
  // Durum Kodu (dış durum: Açık/Kapalı) ve Aşama (iç durum: durum çizgisi): satırda yerinde değişir, geri alınabilir.
  durum: (dosya, _s, sec) => (
    <CMKDurumSecici
      id={dosya.id}
      alan="durumKodu"
      deger={dosya.durumId}
      secenekler={sec.durumKodlari.some((x) => x.deger === dosya.durumId) ? sec.durumKodlari : [...sec.durumKodlari, { deger: dosya.durumId, etiket: `${dosya.durum.etiket} (pasif)` }]}
    />
  ),
  asama: (dosya, _s, sec) => (
    <CMKDurumSecici
      id={dosya.id}
      alan="asama"
      deger={dosya.durumKoduId ?? ""}
      secenekler={!dosya.durumKoduId || !dosya.durumKodu || sec.asamalar.some((x) => x.deger === dosya.durumKoduId) ? sec.asamalar : [...sec.asamalar, { deger: dosya.durumKoduId, etiket: `${dosya.durumKodu.etiket} (pasif)` }]}
    />
  ),
  sorumluAvukat: (dosya) => dosya.sorumluAvukat?.adSoyad ?? "—",
};

const VARSAYILAN_GENISLIK = 130;
const VARSAYILAN_GENISLIKLER: Record<string, number> = {
  kayitNo: 110,
  buroNo: 60,
  tur: 90,
  birimAdi: 232,
  dosyaNo: 100,
  dosyaTipi: 100,
  konu: 220,
  sifat: 110,
  davaKonusu: 200,
  muvekkiller: 175,
  karsiTaraflar: 219,
  sorumluAvukat: 120,
  durum: 120,
  asama: 170,
};

const MIN_GENISLIK = 56;

// Bu ekrana ozel, tarayici basina (localStorage) bir tercih - "kullanici
// sutun genisliklerini elle ayarlayabilsin" talebi geregi kisiye ozel kalir
// (admin tarafindaki sutun SIRASI/gorunurlugu ise ayri, ortak bir ayardir).
// v2: eski kayıtlar sürüklemede TÜM sütunların varsayılan genişliğini de saklıyordu; bu da otomatik
// sıkışmayı engelliyordu. Artık yalnızca elle ayarlanan sütun saklanır, eski kayıtlar yok sayılır.
const GENISLIK_ANAHTARI = "kokpit-dava-dosyalari-sutun-genislikleri-v2";
const dinleyiciler = new Set<() => void>();

// KRITIK: useSyncExternalStore, getSnapshot'un referansca AYNI kalan bir
// deger dondurmesini sart kosar - bkz. ayni desenin diger kullanimi olan
// kenar-cubugu.tsx. Ham localStorage degeri degismedigi surece onbellekten
// AYNI referansi donuyoruz, aksi halde sonsuz render dongusune girilir.
let onbellek: { ham: string | null; sonuc: Record<string, number> | null } = {
  ham: undefined as unknown as string,
  sonuc: null,
};

function genislikleriOku(): Record<string, number> | null {
  let ham: string | null;
  try {
    ham = localStorage.getItem(GENISLIK_ANAHTARI);
  } catch {
    ham = null;
  }
  if (ham === onbellek.ham) return onbellek.sonuc;

  let sonuc: Record<string, number> | null = null;
  if (ham) {
    try {
      const ayristirilan = JSON.parse(ham) as Record<string, unknown>;
      const gecerli: Record<string, number> = {};
      for (const [anahtar, deger] of Object.entries(ayristirilan)) {
        if (
          typeof deger === "number" &&
          Number.isFinite(deger) &&
          deger >= MIN_GENISLIK
        ) {
          gecerli[anahtar] = deger;
        }
      }
      sonuc = gecerli;
    } catch {
      sonuc = null;
    }
  }
  onbellek = { ham, sonuc };
  return sonuc;
}

function genislikleriYaz(genislikler: Record<string, number>) {
  try {
    localStorage.setItem(GENISLIK_ANAHTARI, JSON.stringify(genislikler));
  } catch {
    // localStorage erisilemez (gizli sekme vb.) - sessizce yok say
  }
  dinleyiciler.forEach((dinleyici) => dinleyici());
}

// Kisiye ozel gizlenen sutunlar (ayni onbellekli useSyncExternalStore deseni).
const GIZLI_ANAHTARI = "kokpit-dava-dosyalari-gizli-sutunlar";
const gizliDinleyiciler = new Set<() => void>();
let gizliOnbellek: { ham: string | null; sonuc: string[] } = { ham: undefined as unknown as string, sonuc: [] };
const BOS_LISTE: string[] = [];

function gizlileriOku(): string[] {
  let ham: string | null;
  try {
    ham = localStorage.getItem(GIZLI_ANAHTARI);
  } catch {
    ham = null;
  }
  if (ham === gizliOnbellek.ham) return gizliOnbellek.sonuc;
  let sonuc = BOS_LISTE;
  if (ham) {
    try {
      const l = JSON.parse(ham);
      if (Array.isArray(l)) sonuc = l.filter((x): x is string => typeof x === "string");
    } catch {
      sonuc = BOS_LISTE;
    }
  }
  gizliOnbellek = { ham, sonuc };
  return sonuc;
}

function gizlileriYaz(liste: string[]) {
  try {
    localStorage.setItem(GIZLI_ANAHTARI, JSON.stringify(liste));
  } catch {
    // localStorage erisilemez - sessizce yok say
  }
  gizliDinleyiciler.forEach((d) => d());
}

// Kisiye ozel sutun sirasi (basliklari surukleyerek ya da Sutunlar menusundeki oklarla); tarayicida saklanir.
const TELEFON_BASLANGIC_SIRASI = ["sifat", "muvekkiller", "karsiTaraflar", "tur", "dosyaNo", "dosyaTipi", "birimAdi", "durum", "asama", "davaKonusu", "kayitNo"];
function darEkranAbone(cb: () => void) {
  const m = window.matchMedia("(max-width: 767px)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
// Liste tasarımı adayları (A/B/C/D): satır yüksekliği ve yazı sıkılığı; yalnız bu cihazda saklanır, veriye dokunmaz.
const LISTE_TASARIMLARI = [
  { kod: "A", ad: "A · Rahat", ipucu: "Bugünkü geniş satırlar" },
  { kod: "B", ad: "B · Kompakt", ipucu: "Dar satır, aday tablo sıkılığı" },
  { kod: "C", ad: "C · Sıkı", ipucu: "En dar satır, küçük yazı" },
  { kod: "D", ad: "D · Sıkı + sabit ilk sütun", ipucu: "Sıkı satır; ilk sütun sağa kaydırınca sabit kalır" },
] as const;
type ListeTasarimi = (typeof LISTE_TASARIMLARI)[number]["kod"];
const LISTE_TASARIMI_ANAHTARI = "dosyalar-liste-tasarimi";
const SIRA_ANAHTARI = "kokpit-dava-dosyalari-sutun-sirasi";

// Hazır sütun sırası düzenleri (A/B/C): kişisel sıra + gizli sütunlar olarak bu cihazda saklanır.
// Yalnız görünümü değiştirir; "Varsayılana dön" ikisini de temizler. Kokpit No gizlenemez, yoksa sona konur.
const SUTUN_DUZENLERI: { kod: string; ad: string; ipucu: string; sutunlar: string[] }[] = [
  { kod: "A", ad: "A · Kimlik önce", ipucu: "Sıfat, Müvekkil, Karşı Taraf solda", sutunlar: ["sifat", "muvekkiller", "karsiTaraflar", "tur", "dosyaNo", "dosyaTipi", "birimAdi", "durum", "asama"] },
  { kod: "B", ad: "B · Numara önce", ipucu: "Kokpit No ve Dosya No solda", sutunlar: ["kayitNo", "dosyaNo", "dosyaTipi", "sifat", "muvekkiller", "karsiTaraflar", "birimAdi", "durum"] },
  { kod: "C", ad: "C · Durum önce", ipucu: "Durum Kodu solda", sutunlar: ["durum", "sifat", "muvekkiller", "karsiTaraflar", "dosyaNo", "dosyaTipi", "birimAdi", "tur", "asama"] },
];
const siraDinleyicileri = new Set<() => void>();
let siraOnbellek: { ham: string | null; sonuc: string[] } = { ham: undefined as unknown as string, sonuc: [] };

function siraOku(): string[] {
  let ham: string | null;
  try {
    ham = localStorage.getItem(SIRA_ANAHTARI);
  } catch {
    ham = null;
  }
  if (ham === siraOnbellek.ham) return siraOnbellek.sonuc;
  let sonuc = BOS_LISTE;
  if (ham) {
    try {
      const l = JSON.parse(ham);
      if (Array.isArray(l)) sonuc = l.filter((x): x is string => typeof x === "string");
    } catch {
      sonuc = BOS_LISTE;
    }
  }
  siraOnbellek = { ham, sonuc };
  return sonuc;
}

function siraYaz(liste: string[]) {
  try {
    if (liste.length === 0) localStorage.removeItem(SIRA_ANAHTARI);
    else localStorage.setItem(SIRA_ANAHTARI, JSON.stringify(liste));
  } catch {
    // localStorage erisilemez - sessizce yok say
  }
  siraDinleyicileri.forEach((d) => d());
}

function siraAbone(d: () => void) {
  siraDinleyicileri.add(d);
  return () => siraDinleyicileri.delete(d);
}

function gizlileriAbone(d: () => void) {
  gizliDinleyiciler.add(d);
  return () => gizliDinleyiciler.delete(d);
}

function genislikleriAbone(dinleyici: () => void) {
  dinleyiciler.add(dinleyici);
  return () => dinleyiciler.delete(dinleyici);
}

// Uzun metinlerin satir yuksekligini sismesine izin vermek yerine tek
// satirda kalip "..." ile kesilmesi icin - tam metin `title` ile imlec
// uzerine gelince gorulebilir. Genislik <col>/table-fixed ile disaridan
// belirlendigi icin burada sabit bir maxWidth gerekmiyor.
function Hucre({ children }: { children: ReactNode }) {
  const metin = typeof children === "string" ? children : undefined;
  return (
    <div className="truncate" title={metin}>
      {children}
    </div>
  );
}

function SutunBasligi({
  etiket,
  aciklama,
  genislik,
  suruklemeBaslat,
  ilk,
  bas,
  filtre,
  siralanabilir,
  suruklenen,
  hedefMi,
  hedefSag,
  suruklemeBasladi,
  suruklemeUzerinde,
  suruklemeBirakildi,
  suruklemeBitti,
  etiketKaydet,
}: {
  filtre?: ReactNode;
  ilk?: boolean;
  bas?: ReactNode;
  etiket: string;
  aciklama?: string;
  genislik: number;
  suruklemeBaslat: (e: React.PointerEvent) => void;
  siralanabilir: boolean;
  suruklenen: boolean;
  hedefMi: boolean;
  hedefSag: boolean;
  suruklemeBasladi: () => void;
  // sag: imlec basligin sag yarisinda mi (sutun ondan SONRA birakilir), degilse ondan ONCE.
  suruklemeUzerinde: (sag: boolean) => void;
  suruklemeBirakildi: (sag: boolean) => void;
  suruklemeBitti: () => void;
  // Verilirse (yonetici) baslik yerinde yeniden adlandirilabilir.
  etiketKaydet?: (yeni: string) => Promise<void>;
}) {
  const [duzenliyor, setDuzenliyor] = useState(false);
  const [deger, setDeger] = useState(etiket);
  const [, basla] = useTransition();
  // Genislik tutamacindan baslayan hareket, baslik surukleme (sira) olarak yorumlanmasin.
  const genislikTutuyor = useRef(false);

  function duzenlemeyiBaslat() {
    setDeger(etiket);
    setDuzenliyor(true);
  }
  function kaydet() {
    const yeni = deger.trim();
    setDuzenliyor(false);
    if (!etiketKaydet || yeni === etiket) return;
    basla(async () => {
      try {
        await etiketKaydet(yeni);
      } catch {
        // yetki/ag hatasi: baslik eski haliyle kalir
      }
    });
  }

  return (
    <th
      className={`group/baslik relative select-none whitespace-nowrap py-2 text-left text-sm font-medium ${ilk ? "pl-2.5 pr-2" : "px-2"} ${siralanabilir && !duzenliyor ? "cursor-grab" : ""} ${suruklenen ? "opacity-40" : ""} ${hedefMi ? (hedefSag ? "shadow-[inset_-3px_0_0_var(--accent)]" : "shadow-[inset_3px_0_0_var(--accent)]") : ""}`}
      style={{ width: genislik }}
      draggable={siralanabilir && !duzenliyor}
      onDragStart={(e) => {
        if (genislikTutuyor.current) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.setData("text/plain", etiket);
        e.dataTransfer.effectAllowed = "move";
        suruklemeBasladi();
      }}
      onDragOver={(e) => {
        if (!siralanabilir) return;
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        suruklemeUzerinde(e.clientX > r.left + r.width / 2);
      }}
      onDrop={(e) => {
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        suruklemeBirakildi(e.clientX > r.left + r.width / 2);
      }}
      onDragEnd={suruklemeBitti}
    >
      <div className="flex items-center gap-2 pr-2">
        {bas}
        {duzenliyor ? (
          <input
            autoFocus
            value={deger}
            maxLength={40}
            onChange={(e) => setDeger(e.target.value)}
            onBlur={kaydet}
            onKeyDown={(e) => {
              if (e.key === "Enter") kaydet();
              if (e.key === "Escape") setDuzenliyor(false);
            }}
            aria-label="Sütun adı"
            title="Enter: kaydet · Esc: vazgeç · boş bırakırsanız varsayılan ad döner"
            className="alan-bmw min-w-0 flex-1 select-text !px-1.5 !py-0.5 text-sm"
          />
        ) : (
          <>
            <span className="truncate" title={aciklama ?? etiket}>
              {etiket}
            </span>
            {etiketKaydet && (
              <button
                type="button"
                onClick={duzenlemeyiBaslat}
                aria-label={`${etiket} sütun adını değiştir`}
                title="Sütun adını değiştir"
                className="hidden shrink-0 text-white/40 hover:text-white group-hover/baslik:inline [@media(pointer:coarse)]:inline"
              >
                ✎
              </button>
            )}
          </>
        )}
        {!duzenliyor && filtre}
      </div>
      {/* Sutun kenarindan surukleyerek genislik ayarlama tutamaci - drag&drop
          (HTML5 draggable) ile karismasin diye ayri bir pointer temelli
          surukleme kullanir (fare + dokunmatik); draggable={false} native
          surukleme baslatmasini bu tutamac uzerinde bastirir. touch-none
          tarayicinin yatay kaydirma/zoom jestini tutamac uzerinde engeller.
          Mobilde parmakla tutulabilsin diye daha genis (w-5), ince imlecli
          cihazlarda (md+) ince (w-2). Gorunur ince cizgi sutun sinirini gosterir. */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`${etiket} sütun genişliği`}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          genislikTutuyor.current = true;
          window.addEventListener("pointerup", () => (genislikTutuyor.current = false), { once: true });
          suruklemeBaslat(e);
        }}
        className="group absolute right-0 top-0 flex h-full w-5 cursor-col-resize touch-none justify-end md:w-2"
      >
        <span className="h-full w-0.5 bg-white/25 group-hover:bg-white/40 group-active:bg-[var(--accent)] md:bg-transparent" />
      </div>
    </th>
  );
}

// Kume blogunun ince sari cercevesi: globals.css icindeki .kume-cerceve-* siniflari.
const CERCEVE_BASLIK = "kume-cerceve-baslik";
const CERCEVE_ALT_BASLIK = "kume-cerceve-alt";
const CERCEVE_UYE = "kume-cerceve-uye";
const CERCEVE_SON = "kume-cerceve-uye kume-cerceve-son";

function KumeBaslikSatiri({ baslik, kolonSayisi, degistir, yenile }: { baslik: KumeBasligi; kolonSayisi: number; degistir: () => void; yenile: () => void }) {
  const [yonet, setYonet] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const lider = baslik.uyeler.find((d) => d.id === baslik.liderId);
  function liderYap(id: string) {
    setHata("");
    basla(async () => {
      const s = await kumeLideriniBelirle(baslik.id, id);
      if (!s.ok) return setHata(s.hata);
      setYonet(false);
      yenile();
    });
  }
  return (
    <tr className={`bg-amber-300/[0.035] ${CERCEVE_BASLIK} ${baslik.daraltik && !lider ? CERCEVE_ALT_BASLIK : ""}`}>
      <td colSpan={kolonSayisi + 1} className="px-3 py-0.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={degistir} aria-label={baslik.daraltik ? "Kümeyi aç" : "Kümeyi daralt"} className="text-xs text-white/60">{baslik.daraltik ? "▶" : "▼"}</button>
          <span className="font-semibold text-amber-200">{baslik.ad}</span>
          <span className="text-white/45" title={baslik.ekonomiModu === "KUME" ? "Küme bazında ekonomi" : "Münferit ekonomi"}>Küme · {baslik.uyeler.length}</span>
          {lider ? (
            <span className="text-white/55">★ {kokpitNoGoster(lider)}</span>
          ) : (
            <span className="font-medium text-amber-300">⚠ lider yok</span>
          )}
          <button type="button" onClick={() => setYonet(!yonet)} className="rounded-full border border-white/20 px-1.5 text-[11px] leading-4 text-white/75 hover:bg-white/10">{lider ? "değiştir" : "Lider seç"}</button>
        </div>
        {yonet && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {baslik.uyeler.map((d) => (
              <button key={d.id} type="button" disabled={bekliyor || d.id === baslik.liderId} onClick={() => liderYap(d.id)} className="rounded-md border border-white/20 px-2 py-1 text-xs text-white/85 hover:bg-white/10 disabled:opacity-40">
                {kokpitNoGoster(d)} lider olsun
              </button>
            ))}
            <span className="self-center text-xs text-white/40">Geçmişi dosya kartındaki küme kutusunda görünür.</span>
          </div>
        )}
        {hata && <p className="mt-1 text-xs text-red-300">{hata}</p>}
      </td>
    </tr>
  );
}

type KumeBasligi = { id: string; ad: string; liderId: string | null; ekonomiModu: string; uyeler: Dosya[]; daraltik: boolean };
type Satir = { dosya: Dosya; seviye: 0 | 1; altSayisi: number; kumeBasligi?: KumeBasligi; kumeUyesi?: boolean; kumeSon?: boolean; gizli?: boolean };

// Gorunen listede >=2 dosyasi olan GERCEK kumeleri (musteri torbasi degil) baslikli blok yapar:
// lider ilk sirada, uyeler girintili. Diger dosyalar eski ana/alt agaciyla dizilir.
function kumeliSatirlar(dosyalar: Dosya[], daraltilmis: Set<string>): Satir[] {
  const gruplar = new Map<string, Dosya[]>();
  for (const d of dosyalar) {
    const g = d.uyusmazlikGrubu;
    if (!g || torbaKumeMi(g.ad, g.musteri.adSoyadUnvan)) continue;
    gruplar.set(g.id, [...(gruplar.get(g.id) ?? []), d]);
  }
  const kumeler = [...gruplar.entries()].filter(([, u]) => u.length >= 2);
  const kumedeki = new Set(kumeler.flatMap(([, u]) => u.map((d) => d.id)));
  const sira = new Map(dosyalar.map((d, i) => [d.id, i]));
  const geri = agacSatirlari(dosyalar.filter((d) => !kumedeki.has(d.id)), daraltilmis);
  const bloklar = kumeler.map(([id, uyeler]) => {
    const g = uyeler[0].uyusmazlikGrubu!;
    const sirali = [...uyeler].sort((a, b) => (a.id === g.liderDosyaId ? -1 : b.id === g.liderDosyaId ? 1 : (sira.get(a.id) ?? 0) - (sira.get(b.id) ?? 0)));
    const daraltik = daraltilmis.has(`k:${id}`);
    const baslik: KumeBasligi = { id, ad: g.ad, liderId: g.liderDosyaId, ekonomiModu: g.ekonomiModu, uyeler: sirali, daraltik };
    return { ilk: Math.min(...uyeler.map((d) => sira.get(d.id) ?? 0)), satirlar: sirali.map((d, i): Satir => {
      const liderGorunur = daraltik && g.liderDosyaId === d.id; // katlaninca lider gorunur kalir
      return { dosya: d, seviye: 1, altSayisi: 0, kumeUyesi: true, kumeSon: liderGorunur || i === sirali.length - 1, gizli: daraltik && !liderGorunur, kumeBasligi: i === 0 ? baslik : undefined };
    }) };
  }).sort((a, b) => a.ilk - b.ilk);
  const sonuc: Satir[] = [];
  let bi = 0;
  for (const r of geri) {
    while (bi < bloklar.length && bloklar[bi].ilk < (sira.get(r.dosya.id) ?? 0)) sonuc.push(...bloklar[bi++].satirlar);
    sonuc.push(r);
  }
  while (bi < bloklar.length) sonuc.push(...bloklar[bi++].satirlar);
  return sonuc;
}

// Duz listeyi agaca cevirir: alt dosyalar ana dosyasinin hemen altina, altSiraNo
// sirasiyla girintili dizilir. Ana dosyasi (arama/durum filtresi yuzunden)
// listede olmayan bir alt dosya tek basina, kendi "KN-19/1" numarasiyla
// gorunur. Daraltilmis ana dosyalarin alt satirlari atlanir.
function agacSatirlari(dosyalar: Dosya[], daraltilmis: Set<string>): Satir[] {
  const idler = new Set(dosyalar.map((d) => d.id));
  const altlar = new Map<string, Dosya[]>();
  for (const d of dosyalar) {
    if (d.anaDosya && idler.has(d.anaDosya.id)) {
      const liste = altlar.get(d.anaDosya.id) ?? [];
      liste.push(d);
      altlar.set(d.anaDosya.id, liste);
    }
  }
  const satirlar: Satir[] = [];
  for (const d of dosyalar) {
    if (d.anaDosya && idler.has(d.anaDosya.id)) continue;
    const cocuklar = (altlar.get(d.id) ?? []).sort(
      (a, b) => (a.altSiraNo ?? 0) - (b.altSiraNo ?? 0),
    );
    satirlar.push({ dosya: d, seviye: 0, altSayisi: cocuklar.length });
    if (!daraltilmis.has(d.id)) {
      for (const c of cocuklar)
        satirlar.push({ dosya: c, seviye: 1, altSayisi: 0 });
    }
  }
  return satirlar;
}

const secenekSinifi = (secili: boolean) =>
  `rounded-full px-3 py-1 text-xs font-medium ${secili ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`;

// Tablo üstü araç satırının açılır menüsü; aynı anda yalnız biri açık kalır.
function AracMenusu({ etiket, ad, hiza = "sag", children }: { etiket: string; ad?: string; hiza?: "sol" | "sag"; children: ReactNode }) {
  return (
    <details name="dosyalar-arac-menusu" className="relative">
      <summary title={ad} aria-label={ad} className="cursor-pointer list-none rounded-full px-3 py-1 text-white/60 hover:bg-white/10 hover:text-white [&::-webkit-details-marker]:hidden">
        {etiket}
      </summary>
      <div
        data-kaydirma
        className={`absolute z-30 mt-1 max-h-[70vh] w-72 overflow-y-auto rounded-xl border border-white/20 bg-[var(--yuzey,#1c2432)] p-2 text-left shadow-2xl max-md:fixed max-md:inset-x-3 max-md:w-auto max-md:max-h-[60vh] ${hiza === "sol" ? "left-0" : "right-0"}`}
      >
        {children}
      </div>
    </details>
  );
}

export function DosyalarTablosu({
  dosyalar: tumDosyalar,
  gorunurSutunlar: tumSutunlar,
  sutunEtiketleri,
  varsayilanEtiketler,
  etiketDuzenlenebilir,
  silmeYetkisiVar,
  durumlar,
  asamalar,
  avukatlar,
  sifatlar,
}: {
  dosyalar: Dosya[];
  gorunurSutunlar: string[];
  sutunEtiketleri: Record<string, string>;
  varsayilanEtiketler: Record<string, string>;
  etiketDuzenlenebilir: boolean;
  silmeYetkisiVar: boolean;
  durumlar: { id: string; etiket: string }[];
  asamalar: { id: string; etiket: string }[];
  avukatlar: { id: string; adSoyad: string }[];
  sifatlar: SifatSecenegi[];
}) {
  const durumSec: DurumSecenekleri = {
    durumKodlari: durumlar.map((d) => ({ deger: d.id, etiket: d.etiket })),
    asamalar: asamalar.map((d) => ({ deger: d.id, etiket: d.etiket })),
  };
  // Görünüm: A = sade liste (varsayılan), C = satır kenarında Açık/Kapalı rengi + üstte Hepsi/Açık/Kapalı çipleri.
  // Seçim bu cihazda hatırlanır; kayıtlı veriye dokunmaz.
  const [gorunum, setGorunum] = useState<"A" | "C">("A");
  const [duzen, setDuzen] = useState<"A" | "B" | "C">("A");
  const [listeTasarimi, setListeTasarimi] = useState<ListeTasarimi>("B");
  function listeTasarimiDegistir(k: ListeTasarimi) {
    setListeTasarimi(k);
    window.localStorage.setItem(LISTE_TASARIMI_ANAHTARI, k);
  }
  function duzenDegistir(k: "A" | "B" | "C") {
    setDuzen(k);
    window.localStorage.setItem("dosyalar-arac-satiri", k);
  }
  const suzgecGorunumu = useSuzgecGorunumu();
  const [acikKapali, setAcikKapali] = useState<"hepsi" | "acik" | "kapali">("hepsi");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- cihazda saklanan seçim yalnızca istemcide okunabilir
    if (window.localStorage.getItem("dosyalar-liste-gorunumu") === "C") setGorunum("C");
    const kayitliTasarim = window.localStorage.getItem(LISTE_TASARIMI_ANAHTARI);
    if (kayitliTasarim === "A" || kayitliTasarim === "B" || kayitliTasarim === "C" || kayitliTasarim === "D") setListeTasarimi(kayitliTasarim);
    const kayitliDuzen = window.localStorage.getItem("dosyalar-arac-satiri");
    if (kayitliDuzen === "B" || kayitliDuzen === "C") setDuzen(kayitliDuzen);
  }, []);
  function gorunumDegistir(g: "A" | "C") {
    setGorunum(g);
    if (g === "A") setAcikKapali("hepsi");
    window.localStorage.setItem("dosyalar-liste-gorunumu", g);
  }
  const sutunFiltreleri = useSyncExternalStore(filtreleriAbone, filtreleriOku, () => BOS_FILTRE);
  const etkinFiltreSayisi = Object.keys(sutunFiltreleri).length;
  const kapaliSayi = tumDosyalar.filter((d) => d.durum.kod === "kapali").length;
  const dosyalar = tumDosyalar.filter((d) => gorunum === "A" || acikKapali === "hepsi" || (acikKapali === "kapali") === (d.durum.kod === "kapali")).filter((d) =>
    Object.entries(sutunFiltreleri).every(([sutun, gizli]) => {
      const al = FILTRE_DEGERLERI[sutun];
      return !al || al(d).some((v) => !gizli.includes(v));
    }),
  );
  function filtreDegerleri(sutun: string): string[] {
    const al = FILTRE_DEGERLERI[sutun];
    const kume = new Set<string>();
    for (const d of tumDosyalar) for (const v of al(d)) kume.add(v);
    return [...kume].sort((a, b) => a.localeCompare(b, "tr-TR"));
  }
  function filtreDegistir(sutun: string, gizli: string[]) {
    const yeni = { ...sutunFiltreleri };
    if (gizli.length === 0) delete yeni[sutun];
    else yeni[sutun] = gizli;
    filtreleriYaz(yeni);
  }
  const gizliSutunlar = useSyncExternalStore(gizlileriAbone, gizlileriOku, () => BOS_LISTE);
  // Kisiye ozel sira (varsa) yonetici sirasinin ustune biner; listede olmayan sutunlar sona eklenir.
  const kayitliKisiSirasi = useSyncExternalStore(siraAbone, siraOku, () => BOS_LISTE);
  // Telefonda (dar ekran) kişisel sıra yoksa aday tablodaki "Kimlik önce" sırası başlangıç olur: Sıfat ve Müvekkil solda görünür.
  const darEkran = useSyncExternalStore(darEkranAbone, () => window.matchMedia("(max-width: 767px)").matches, () => false);
  const kisiSirasi = kayitliKisiSirasi.length === 0 && darEkran ? TELEFON_BASLANGIC_SIRASI : kayitliKisiSirasi;
  const siraliSutunlar = [...kisiSirasi.filter((a) => tumSutunlar.includes(a)), ...tumSutunlar.filter((a) => !kisiSirasi.includes(a))];
  const gorunurSutunlar = siraliSutunlar.filter((a) => !gizliSutunlar.includes(a));
  const [suruklenenSutun, setSuruklenenSutun] = useState<string | null>(null);
  const [hedefSutun, setHedefSutun] = useState<string | null>(null);
  const [hedefSag, setHedefSag] = useState(false);
  // sonra=true: kaynak, hedefin sagina; false: soluna konur. hedef null ise en sona.
  function sutunTasi(kaynak: string, hedef: string | null, sonra: boolean) {
    if (kaynak === hedef) return;
    const liste = siraliSutunlar.filter((a) => a !== kaynak);
    if (hedef === null) liste.push(kaynak);
    else {
      const hi = liste.indexOf(hedef);
      if (hi < 0) return;
      liste.splice(hi + (sonra ? 1 : 0), 0, kaynak);
    }
    siraYaz(liste);
  }
  function sutunKaydir(anahtar: string, yon: -1 | 1) {
    const hedef = siraliSutunlar[siraliSutunlar.indexOf(anahtar) + yon];
    if (hedef) sutunTasi(anahtar, hedef, yon === 1);
  }
  const [varsayilanMesaji, setVarsayilanMesaji] = useState("");
  async function siraVarsayilanYap() {
    if (!window.confirm("Şu anki sütun sırası bütün kullanıcılar için varsayılan olsun mu? (Kişisel sırasını kendisi değiştirmiş olanlar kendi sırasında kalır.)")) return;
    try {
      await sutunSirasiniVarsayilanYap("dava-dosyalari", siraliSutunlar);
      siraYaz([]); // artik kisisel sira gereksiz: varsayilan zaten bu
      setVarsayilanMesaji("Bu sıralama herkes için varsayılan yapıldı.");
    } catch {
      setVarsayilanMesaji("Kaydedilemedi; yönetici yetkisi gerekir.");
    }
  }
  async function sutunAdiniKaydet(anahtar: string, yeni: string) {
    await etiketleriKaydet({
      [`tablo.dava-dosyalari.sutun.${anahtar}`]: yeni === varsayilanEtiketler[anahtar] ? "" : yeni,
    });
  }
  function sutunGizlemeDegistir(anahtar: string) {
    if (anahtar === "kayitNo") return; // dosyayi acan baglanti bu sutunda
    if (gizliSutunlar.includes(anahtar)) gizlileriYaz(gizliSutunlar.filter((a) => a !== anahtar));
    else if (gorunurSutunlar.length > 1) gizlileriYaz([...gizliSutunlar, anahtar]);
  }
  const kayitliGenislikler = useSyncExternalStore(
    genislikleriAbone,
    genislikleriOku,
    () => null,
  );
  // Surukleme SIRASINDA canli onizleme icin gecici state; birak (mouseup)
  // aninda kalici hale (localStorage) yazilir.
  const [taslakGenislikler, setTaslakGenislikler] = useState<Record<
    string,
    number
  > | null>(null);
  const [daraltilmis, setDaraltilmis] = useState<Set<string>>(new Set());
  const blokSatirlari = kumeliSatirlar(dosyalar, daraltilmis);
  const satirlar = blokSatirlari.filter((s) => !s.gizli);
  const kumeBasliklari = new Map(blokSatirlari.flatMap((s) => (s.kumeBasligi ? [[s.kumeBasligi.id, s.kumeBasligi.liderId] as const] : [])));
  // Toplu secim: yalnizca listede gorunen satirlar gecerlidir (silinen/filtrelenen kayitlar otomatik duser).
  const [secim, setSecim] = useState<Set<string>>(new Set());
  const router = useRouter();
  const ilkEk = 0;
  // Secim modu: kapaliyken onay kutulari gizlidir; acikken tablonun ilk (sabit, solda) sutunu olur.
  const [secimModu, setSecimModu] = useState(false);
  const secimSutunu = secimModu ? 40 : 0;
  function secimModunuDegistir() {
    if (secimModu) setSecim(new Set());
    setSecimModu(!secimModu);
  }
  // Dosyayi acma: parmakla tek dokunus, fare ile cift tiklama. Metin secilmisse (uzun basma /
  // surukleme) satir acilmaz; onay kutusu, baglanti, dugme gibi ogelere basmak da acmaz.
  function satirdanAc(e: React.MouseEvent, id: string, dokunmatik: boolean) {
    if ((e.target as HTMLElement).closest("a,button,input,label,select,details")) return;
    if (window.getSelection()?.toString()) return;
    // Dokunmatik: secim varken dokunus isaretler, yokken dosyayi acar (Gmail/Drive davranisi).
    if (dokunmatik && secimModu) {
      secimiDegistir(id);
      return;
    }
    router.push(`/kokpit/dava-dosyalari/${id}`);
  }
  const gorunenIdler = satirlar.map((s) => s.dosya.id);
  const seciliIdler = gorunenIdler.filter((id) => secim.has(id));
  const hepsiSecili =
    gorunenIdler.length > 0 && seciliIdler.length === gorunenIdler.length;
  function secimiDegistir(id: string) {
    setSecim((o) => {
      const y = new Set(o);
      if (!y.delete(id)) y.add(id);
      return y;
    });
  }
  // Masaustu: klavye ile gezinme. Aktif satir vurgulanir; ok tuslari tasir, Enter acar,
  // bosluk isaretler.
  const [aktifId, setAktifId] = useState<string | null>(null);
  const siraliIdler = satirlar.map((s) => s.dosya.id).join(",");
  useEffect(() => {
    function tus(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && t.closest("input,textarea,select,[contenteditable=true],button,a,summary")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const idler = siraliIdler ? siraliIdler.split(",") : [];
      if (idler.length === 0) return;
      const i = aktifId ? idler.indexOf(aktifId) : -1;
      let yeni: string | null = null;
      if (e.key === "ArrowDown") yeni = idler[Math.min(i + 1, idler.length - 1)];
      else if (e.key === "ArrowUp") yeni = idler[i <= 0 ? 0 : i - 1];
      else if (e.key === "Home") yeni = idler[0];
      else if (e.key === "End") yeni = idler[idler.length - 1];
      else if (e.key === "Enter" && i >= 0) {
        e.preventDefault();
        router.push(`/kokpit/dava-dosyalari/${idler[i]}`);
        return;
      } else if (e.key === " " && i >= 0 && secimModu) {
        e.preventDefault();
        secimiDegistir(idler[i]);
        return;
      } else if (e.key === "Escape" && aktifId) {
        setAktifId(null);
        return;
      }
      if (!yeni) return;
      e.preventDefault();
      setAktifId(yeni);
      document.querySelector(`tr[data-satir-id="${yeni}"]`)?.scrollIntoView({ block: "nearest" });
    }
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  });
  function hepsiniDegistir() {
    setSecim(hepsiSecili ? new Set() : new Set(gorunenIdler));
  }
  const anaDosyaIdleri = satirlar
    .filter((s) => s.altSayisi > 0)
    .map((s) => s.dosya.id);
  // Daraltilmis ana dosyalarin da listesi (satirlar daraltilinca alt satirlari
  // icermez ama ana satirin kendisi hep vardir).
  function tumunuGenislet() {
    setDaraltilmis(new Set());
  }
  function tumunuDaralt() {
    setDaraltilmis(new Set(anaDosyaIdleri));
  }
  function agaciDegistir(id: string) {
    setDaraltilmis((onceki) => {
      const yeni = new Set(onceki);
      if (!yeni.delete(id)) yeni.add(id);
      return yeni;
    });
  }
  // Kullanici elle ayarlamadiysa sutun, icerigi kisaysa (ornegin 3-4 karakter) otomatik daralir;
  // varsayilan genislikten buyumez.
  const otomatik: Record<string, number> = {};
  const sigmaGenisligi: Record<string, number> = {};
  gorunurSutunlar.forEach((anahtar, i) => {
    const olcu = OLCU_METINLERI[anahtar];
    if (!olcu) return;
    const baslik = sutunEtiketleri[anahtar] ?? anahtar;
    let enUzun = 0;
    for (const { dosya } of satirlar) enUzun = Math.max(enUzun, olcu(dosya).length);
    const secici = anahtar === "durum" || anahtar === "asama";
    // İçerik: kısa veri asla kesilmez. İlk sütunda yıldız, ağaç girintisi ve "N alt" rozeti için pay var.
    const icerik = Math.ceil(enUzun * (secici ? 6.6 : KARAKTER_GENISLIGI) + (i === 0 ? 112 : secici ? 30 : 18));
    // Başlık: yazı + süzgeç simgesi her zaman görünür.
    const baslikMin = Math.ceil(baslik.length * KARAKTER_GENISLIGI + 44);
    // Çok uzun metinler (müvekkil listesi vb.) 380 px'te kesilir; kalanı imleçle ya da elle genişletilerek görülür.
    const tam = Math.max(baslikMin, Math.min(icerik, secici ? 600 : 380));
    if (secici || HER_ZAMAN_SIGAN_SUTUNLAR.includes(anahtar)) {
      otomatik[anahtar] = tam;
      sigmaGenisligi[anahtar] = tam;
    } else {
      otomatik[anahtar] = tam;
    }
  });
  const genislikler: Record<string, number> = {
    ...VARSAYILAN_GENISLIKLER,
    ...otomatik,
    ...kayitliGenislikler,
    ...taslakGenislikler,
  };
  // Elle ayarlanmış/kaydedilmiş genişlik bu sütunlarda içeriği kesemez.
  for (const [a, tam] of Object.entries(sigmaGenisligi)) genislikler[a] = Math.max(tam, kayitliGenislikler?.[a] ?? 0, taslakGenislikler?.[a] ?? 0);
  const toplamGenislik =
    gorunurSutunlar.reduce(
      (t, a) => t + (genislikler[a] ?? VARSAYILAN_GENISLIK),
      0,
    ) +
    secimSutunu;

  function genislikSuruklemeBaslat(
    anahtar: string,
    baslangicE: React.PointerEvent,
  ) {
    const baslangicX = baslangicE.clientX;
    const baslangicGenislik = genislikler[anahtar] ?? VARSAYILAN_GENISLIK;
    const temel = {
      ...VARSAYILAN_GENISLIKLER,
      ...otomatik,
      ...kayitliGenislikler,
    };

    function hareket(e: PointerEvent) {
      const yeni = Math.max(
        MIN_GENISLIK,
        baslangicGenislik + (e.clientX - baslangicX),
      );
      setTaslakGenislikler((onceki) => ({
        ...(onceki ?? temel),
        [anahtar]: yeni,
      }));
    }
    function birak() {
      window.removeEventListener("pointermove", hareket);
      window.removeEventListener("pointerup", birak);
      window.removeEventListener("pointercancel", birak);
      setTaslakGenislikler((guncel) => {
        if (guncel && guncel[anahtar] !== undefined) genislikleriYaz({ ...kayitliGenislikler, [anahtar]: guncel[anahtar] });
        return null;
      });
    }
    window.addEventListener("pointermove", hareket);
    window.addEventListener("pointerup", birak);
    window.addEventListener("pointercancel", birak);
  }

  const sutunPaneli = (
    <>
        <p className="px-2 pt-1 text-xs font-semibold text-white/70">Sütunlar</p>
        <p className="px-2 pb-1 text-xs text-white/40">Sırayı değiştirmek için ⠿ tutamacını basılı tutup sürükleyin (tablo başlığını da sürükleyebilirsiniz). Yanlış olursa “Sıralamayı varsayılana döndür”.</p>
        <SurukleSirala
          onSirala={siraYaz}
          satirSinifi="rounded-lg px-2 hover:bg-white/10"
          ogeler={siraliSutunlar.map((anahtar) => ({
            anahtar,
            ad: sutunEtiketleri[anahtar] ?? anahtar,
            icerik: (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 py-1 text-sm text-white">
                <input
                  type="checkbox"
                  className="onay-kutusu"
                  checked={!gizliSutunlar.includes(anahtar)}
                  disabled={anahtar === "kayitNo"}
                  onChange={() => sutunGizlemeDegistir(anahtar)}
                />
                <span className="truncate">{sutunEtiketleri[anahtar] ?? anahtar}</span>
              </label>
            ),
          }))}
        />
        {etiketDuzenlenebilir && kisiSirasi.length > 0 && (
          <button type="button" onClick={siraVarsayilanYap} className="mt-1 w-full rounded-lg px-2 py-2 text-left text-sm font-semibold text-[var(--link)] hover:bg-white/10">
            Bu sıralamayı herkes için varsayılan yap
          </button>
        )}
        {varsayilanMesaji && <p className="px-2 py-1 text-xs text-white/60">{varsayilanMesaji}</p>}
        {kisiSirasi.length > 0 && (
          <button type="button" onClick={() => siraYaz([])} className="mt-1 w-full rounded-lg px-2 py-2 text-left text-sm text-[var(--link)] hover:bg-white/10">
            Sıralamayı varsayılana döndür
          </button>
        )}
        {kayitliGenislikler && Object.keys(kayitliGenislikler).length > 0 && (
          <button type="button" onClick={() => genislikleriYaz({})} className="mt-1 w-full rounded-lg px-2 py-2 text-left text-sm text-[var(--link)] hover:bg-white/10">
            Sütun genişliklerini otomatiğe döndür
          </button>
        )}
        {gizliSutunlar.length > 0 && (
          <button type="button" onClick={() => gizlileriYaz([])} className="mt-1 w-full rounded-lg px-2 py-2 text-left text-sm text-[var(--link)] hover:bg-white/10">
            Tümünü göster
          </button>
        )}
    </>
  );
  function sutunDuzeniUygula(sutunlar: string[]) {
    const liste = sutunlar.includes("kayitNo") ? sutunlar : [...sutunlar, "kayitNo"];
    siraYaz(liste);
    gizlileriYaz(tumSutunlar.filter((a) => !liste.includes(a)));
  }
  const satirPaneli = (
    <div>
      <div className="md:hidden">
        <p className="pb-1 text-xs font-semibold text-white/70">Süzgeç alanı (yalnız bu cihaz)</p>
        <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Süzgeç alanı">
          {SUZGEC_GORUNUMLERI.map((g) => (
            <button key={g.kod} type="button" title={g.ipucu} onClick={() => suzgecGorunumuYaz(g.kod)} aria-pressed={suzgecGorunumu === g.kod} className={secenekSinifi(suzgecGorunumu === g.kod)}>
              {g.ad}
            </button>
          ))}
        </div>
      </div>
      <p className="pb-1 text-xs font-semibold text-white/70">Liste tasarımı (yalnız bu cihaz)</p>
      <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Liste tasarımı">
        {LISTE_TASARIMLARI.map((t) => (
          <button key={t.kod} type="button" title={t.ipucu} onClick={() => listeTasarimiDegistir(t.kod)} aria-pressed={listeTasarimi === t.kod} className={secenekSinifi(listeTasarimi === t.kod)}>
            {t.ad}
          </button>
        ))}
      </div>
      <p className="pb-1 text-xs font-semibold text-white/70">Sütun sırası (yalnız bu cihaz)</p>
      <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Sütun sırası">
        {SUTUN_DUZENLERI.map((d) => (
          <button key={d.kod} type="button" title={d.ipucu} onClick={() => sutunDuzeniUygula(d.sutunlar)} className={secenekSinifi(false)}>
            {d.ad}
          </button>
        ))}
        <button type="button" onClick={() => { siraYaz([]); gizlileriYaz([]); }} className={secenekSinifi(false)}>
          Varsayılana dön
        </button>
      </div>
      <p className="pb-1 text-xs font-semibold text-white/70">Satır görünümü</p>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Satır görünümü">
        {([["A", "Sade", "Sade liste"], ["C", "Renk şeritli", "Satır kenarında Açık/Kapalı rengi ve Hepsi/Açık/Kapalı süzgeci"]] as const).map(([g, e, t]) => (
          <button key={g} type="button" title={t} onClick={() => gorunumDegistir(g)} aria-pressed={gorunum === g} className={secenekSinifi(gorunum === g)}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
  const kumePaneli = anaDosyaIdleri.length > 0 && (
    <div>
      <p className="pb-1 text-xs font-semibold text-white/70">Kümeler</p>
      <div className="flex flex-wrap gap-1">
        <button type="button" onClick={tumunuGenislet} disabled={daraltilmis.size === 0} className={`${secenekSinifi(false)} disabled:opacity-40`}>
          Tümünü genişlet
        </button>
        <button type="button" onClick={tumunuDaralt} disabled={daraltilmis.size >= anaDosyaIdleri.length} className={`${secenekSinifi(false)} disabled:opacity-40`}>
          Tümünü daralt
        </button>
      </div>
    </div>
  );
  const duzenPaneli = (
    <div>
      <p className="pb-1 text-xs font-semibold text-white/70">Araç satırı düzeni (yalnız bu cihaz)</p>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Araç satırı düzeni">
        {([["A", "Tek menü"], ["B", "İki katman"], ["C", "Simgeler"]] as const).map(([k, e]) => (
          <button key={k} type="button" onClick={() => duzenDegistir(k)} aria-pressed={duzen === k} className={secenekSinifi(duzen === k)}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
  const bolum = "mt-2 border-t border-white/10 px-2 pt-2";
  const dugme = "rounded-full px-3 py-1 text-white/60 hover:bg-white/10 hover:text-white";
  const acikKapaliCipleri =
    gorunum === "C" &&
    ([["hepsi", `Hepsi ${tumDosyalar.length}`], ["acik", `Açık ${tumDosyalar.length - kapaliSayi}`], ["kapali", `Kapalı ${kapaliSayi}`]] as const).map(([k, e]) => (
      <button
        key={k}
        type="button"
        onClick={() => setAcikKapali(k)}
        aria-pressed={acikKapali === k}
        className={`rounded-full px-3 py-1 font-medium ${acikKapali === k ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.06] text-white/70 hover:bg-white/10"}`}
      >
        {e}
      </button>
    ));
  const filtreleriTemizle = (
    <button type="button" onClick={() => filtreleriYaz({})} className="rounded-full px-3 py-1 text-[var(--link)] hover:bg-white/10">
      Filtreleri temizle ✕
    </button>
  );
  const secDugmesi = (icerik: string) => (
    <button
      type="button"
      onClick={secimModunuDegistir}
      aria-pressed={secimModu}
      aria-label={secimModu ? "Seçimi bitir" : "Seç"}
      title={secimModu ? "Seçimi bitir" : "Seç"}
      className={`rounded-full px-3 py-1 hover:bg-white/10 ${secimModu ? "bg-white/15 font-semibold text-white" : "text-white/60 hover:text-white"}`}
    >
      {icerik}
    </button>
  );
  const gizliEki = gizliSutunlar.length > 0 ? ` (${gizliSutunlar.length} gizli)` : "";

  let aracSatiri;
  if (duzen === "B") {
    aracSatiri = (
      <div className="mb-2 text-xs">
        {etkinFiltreSayisi > 0 && (
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/40 px-3 py-0.5 text-amber-300">
            <span>Sütun filtresi: {dosyalar.length} / {tumDosyalar.length} dosya gösteriliyor</span>
            {filtreleriTemizle}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {secDugmesi(secimModu ? "Seçimi bitir" : "Seç")}
          <AracMenusu etiket={`Sütunlar${gizliEki}`} hiza="sol">{sutunPaneli}</AracMenusu>
          {anaDosyaIdleri.length > 0 && (
            <button type="button" onClick={daraltilmis.size > 0 ? tumunuGenislet : tumunuDaralt} className={dugme}>
              {daraltilmis.size > 0 ? "Kümeleri aç" : "Kümeleri kapat"}
            </button>
          )}
          {acikKapaliCipleri}
          <span className="ml-auto">
            <AracMenusu etiket="Satır ayarı ▾">
              <div className="px-2 pt-1"><IlgiliKisiGorunumSecici /></div>
              <div className={bolum}>{satirPaneli}</div>
              <div className={bolum}>{duzenPaneli}</div>
            </AracMenusu>
          </span>
        </div>
      </div>
    );
  } else if (duzen === "C") {
    aracSatiri = (
      <div className="mb-2 flex flex-wrap items-center justify-end gap-1 text-xs">
        {etkinFiltreSayisi > 0 && (
          <span className="mr-auto flex items-center gap-1 text-white/50">
            {dosyalar.length} / {tumDosyalar.length} dosya
            {filtreleriTemizle}
          </span>
        )}
        {acikKapaliCipleri}
        {secDugmesi("☑")}
        <AracMenusu etiket={`▦${gizliSutunlar.length > 0 ? ` ${gizliSutunlar.length}` : ""}`} ad={`Sütunlar${gizliEki}`}>{sutunPaneli}</AracMenusu>
        {anaDosyaIdleri.length > 0 && (
          <AracMenusu etiket="⛶" ad="Kümeleri genişlet / daralt">
            <div className="px-2 py-1">{kumePaneli}</div>
          </AracMenusu>
        )}
        <AracMenusu etiket="👤" ad="İlgili kişi gösterimi">
          <div className="px-2 py-1"><IlgiliKisiGorunumSecici /></div>
        </AracMenusu>
        <AracMenusu etiket="◐" ad="Satır görünümü ve araç satırı düzeni">
          <div className="px-2 py-1">{satirPaneli}</div>
          <div className={bolum}>{duzenPaneli}</div>
        </AracMenusu>
      </div>
    );
  } else {
    aracSatiri = (
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2 text-xs">
        {etkinFiltreSayisi > 0 && (
          <>
            <span className="text-white/50">
              Sütun filtresi: {dosyalar.length} / {tumDosyalar.length} dosya gösteriliyor
            </span>
            {filtreleriTemizle}
          </>
        )}
        {secDugmesi(secimModu ? "Seçimi bitir" : "Seç")}
        <AracMenusu etiket={`⚙ Görünüm${gizliSutunlar.length > 0 ? ` (${gizliSutunlar.length} sütun gizli)` : ""}`}>
          {sutunPaneli}
          <div className={bolum}><IlgiliKisiGorunumSecici /></div>
          <div className={bolum}>{satirPaneli}</div>
          {kumePaneli && <div className={bolum}>{kumePaneli}</div>}
          <div className={bolum}>{duzenPaneli}</div>
        </AracMenusu>
        {acikKapaliCipleri}
      </div>
    );
  }

  return (
    <>
      {aracSatiri}
      <div data-liste={listeTasarimi} className={`glass overflow-x-auto rounded-2xl`}>
        <table
          data-sutun-ayari="kapali"
          className="table-fixed text-left text-sm [@media(pointer:coarse)]:[--ac-sutun:52px]"
          style={{ width: `calc(${toplamGenislik}px + var(--ac-sutun, 0px) + ${secimSutunu}px)` }}
        >
          <colgroup>
            {secimModu && <col style={{ width: secimSutunu }} />}
            {gorunurSutunlar.map((anahtar) => (
              <col
                key={anahtar}
                style={{ width: genislikler[anahtar] ?? VARSAYILAN_GENISLIK }}
              />
            ))}
            <col className="hidden [@media(pointer:coarse)]:table-column" style={{ width: 52 }} />
          </colgroup>
          <thead className="text-white/50">
            <tr>
              {secimModu && (
                <th className="sticky left-0 z-10 bg-[var(--yuzey,#1c2432)] p-0">
                  <div className="flex h-9 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={hepsiSecili}
                      ref={(el) => {
                        if (el) el.indeterminate = seciliIdler.length > 0 && !hepsiSecili;
                      }}
                      onChange={hepsiniDegistir}
                      aria-label="Tümünü seç"
                      title="Tümünü seç"
                      className="onay-kutusu"
                    />
                  </div>
                </th>
              )}
              {gorunurSutunlar.map((anahtar) => (
                <SutunBasligi
                  key={anahtar}
                  ilk={anahtar === gorunurSutunlar[0]}
                  etiket={sutunEtiketleri[anahtar] ?? anahtar}
                  aciklama={DAVA_DOSYALARI_SUTUN_ACIKLAMALARI[anahtar]}
                  genislik={genislikler[anahtar] ?? VARSAYILAN_GENISLIK}
                  filtre={
                    FILTRE_DEGERLERI[anahtar] ? (
                      <SutunFiltresi
                        etiket={sutunEtiketleri[anahtar] ?? anahtar}
                        degerler={filtreDegerleri(anahtar)}
                        gizli={sutunFiltreleri[anahtar] ?? []}
                        degistir={(g) => filtreDegistir(anahtar, g)}
                        
                      />
                    ) : undefined
                  }
                  suruklemeBaslat={(e) => genislikSuruklemeBaslat(anahtar, e)}
                  siralanabilir
                  suruklenen={suruklenenSutun === anahtar}
                  hedefMi={hedefSutun === anahtar && suruklenenSutun !== null && suruklenenSutun !== anahtar}
                  hedefSag={hedefSag}
                  suruklemeBasladi={() => setSuruklenenSutun(anahtar)}
                  suruklemeUzerinde={(sag) => {
                    if (!suruklenenSutun) return;
                    setHedefSutun(anahtar);
                    setHedefSag(sag);
                  }}
                  suruklemeBirakildi={(sag) => {
                    if (suruklenenSutun) sutunTasi(suruklenenSutun, anahtar, sag);
                    setSuruklenenSutun(null);
                    setHedefSutun(null);
                  }}
                  suruklemeBitti={() => {
                    setSuruklenenSutun(null);
                    setHedefSutun(null);
                  }}
                  etiketKaydet={etiketDuzenlenebilir ? (yeni) => sutunAdiniKaydet(anahtar, yeni) : undefined}
                />
              ))}
              {/* Son sutunun sagindaki bos alan: buraya birakilan sutun en sona gider. */}
              <th
                aria-hidden
                className="p-0"
                onDragOver={(e) => {
                  if (suruklenenSutun) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (suruklenenSutun) sutunTasi(suruklenenSutun, null, true);
                  setSuruklenenSutun(null);
                  setHedefSutun(null);
                }}
              />
              <th className="sticky right-0 hidden w-[52px] bg-[var(--yuzey,#1c2432)] p-0 [@media(pointer:coarse)]:table-cell" />
            </tr>
          </thead>
          <tbody>
            {blokSatirlari.map(({ dosya, seviye, altSayisi, kumeBasligi, kumeUyesi, kumeSon, gizli }) => (
              <Fragment key={dosya.id}>
                {kumeBasligi && (
                  <KumeBaslikSatiri
                    baslik={kumeBasligi}
                    kolonSayisi={gorunurSutunlar.length + (secimModu ? 1 : 0)}
                    degistir={() => agaciDegistir(`k:${kumeBasligi.id}`)}
                    yenile={() => router.refresh()}
                  />
                )}
                {!gizli && (
              <tr
                key={dosya.id}
                data-satir-id={dosya.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a,button,input,label,select,details")) return;
                  setAktifId(dosya.id);
                  if (window.matchMedia("(pointer: coarse)").matches) satirdanAc(e, dosya.id, true);
                }}
                onDoubleClick={(e) => {
                  if (!window.matchMedia("(pointer: coarse)").matches) satirdanAc(e, dosya.id, false);
                }}
                className={`group/satir border-t border-white/[0.06] ${kumeSon ? CERCEVE_SON : kumeUyesi ? CERCEVE_UYE : ""} hover:bg-white/[0.04] [@media(pointer:fine)]:cursor-pointer ${secim.has(dosya.id) ? "bg-[var(--accent-soft)]" : ""} ${aktifId === dosya.id ? "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] shadow-[inset_3px_0_0_var(--accent)]" : gorunum === "C" ? (dosya.durum.kod === "kapali" ? "opacity-60 shadow-[inset_4px_0_0_#ff6b60]" : "shadow-[inset_4px_0_0_#3ecf8e]") : ""}`}
              >
                {secimModu && (
                  <td className={`sticky left-0 z-10 p-0 ${secim.has(dosya.id) ? "bg-[color-mix(in_srgb,var(--yuzey,#1c2432),var(--accent)_22%)]" : "bg-[var(--yuzey,#1c2432)]"}`}>
                    <div className="flex h-8 items-center justify-center">
                      <input
                        type="checkbox"
                        checked={secim.has(dosya.id)}
                        onChange={() => secimiDegistir(dosya.id)}
                        aria-label="Dosyayı seç"
                        className="onay-kutusu"
                      />
                    </div>
                  </td>
                )}
                {gorunurSutunlar.map((anahtar, sutunIndex) => (
                  <td
                    key={anahtar}
                    className={`${sutunIndex === 0 ? "pl-2.5 pr-2" : "px-2"} py-1 [@media(pointer:coarse)]:py-1 ${anahtar === "konu" ? "text-white/85" : "text-white/60"}`}
                  >
                    {sutunIndex === 0 ? (
                      <div className="flex items-center gap-1">
                        <span className="shrink-0" style={{ width: seviye * 18 }} />
                        {seviye === 1 ? (
                          kumeUyesi ? (
                            <span className={`w-3.5 shrink-0 ${kumeBasliklari.get(dosya.uyusmazlikGrubu?.id ?? "") === dosya.id ? "text-amber-300" : "text-white/35"}`} title={kumeBasliklari.get(dosya.uyusmazlikGrubu?.id ?? "") === dosya.id ? "Lider dosya" : "Üye dosya"}>{kumeBasliklari.get(dosya.uyusmazlikGrubu?.id ?? "") === dosya.id ? "★" : "└"}</span>
                          ) : (
                            <span className="w-3.5 shrink-0 text-white/35">└</span>
                          )
                        ) : altSayisi > 0 ? (
                          <button
                            type="button"
                            onClick={() => agaciDegistir(dosya.id)}
                            aria-label={
                              daraltilmis.has(dosya.id)
                                ? "Alt dosyaları göster"
                                : "Alt dosyaları gizle"
                            }
                            className="flex h-4 w-3.5 shrink-0 items-center justify-center rounded text-white/60 hover:bg-white/10"
                          >
                            <span
                              className={`text-xs transition-transform ${daraltilmis.has(dosya.id) ? "-rotate-90" : ""}`}
                            >
                              ▼
                            </span>
                          </button>
                        ) : (
                          <span className="w-3.5 shrink-0" />
                        )}
                        <SatirYildizi dosyaId={dosya.id} />
                        <div className="min-w-0 flex-1">
                          <Hucre>{SUTUN_HUCRELERI[anahtar]?.(dosya, sifatlar, durumSec)}</Hucre>
                        </div>
                        {altSayisi > 0 && (
                          <span className="shrink-0 text-xs text-white/40">
                            {altSayisi} alt
                          </span>
                        )}
                      </div>
                    ) : (
                      <Hucre>{SUTUN_HUCRELERI[anahtar]?.(dosya, sifatlar, durumSec)}</Hucre>
                    )}
                  </td>
                ))}
                {(
                  <td className="sticky right-0 hidden bg-[var(--yuzey,#1c2432)] p-0 [@media(pointer:coarse)]:table-cell">
                    <div className="flex items-center justify-center px-2">
                      <button
                        type="button"
                        onClick={() => router.push(`/kokpit/dava-dosyalari/${dosya.id}`)}
                        aria-label="Dosyayı aç"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-white/55 active:bg-white/15 active:text-white"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                      </button>
                    </div>
                  </td>
                )}
              </tr>
                )}
              </Fragment>
            ))}
            {dosyalar.length === 0 && (
              <tr>
                <td
                  colSpan={gorunurSutunlar.length + 1}
                  className="px-4 py-8 text-center text-white/40"
                >
                  Kayıt bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {seciliIdler.length > 0 && (
        <TopluIslemCubugu
          secililer={seciliIdler.map((id) => ({
            id,
            etiket: kokpitNoGoster(
              satirlar.find((s) => s.dosya.id === id)!.dosya,
            ),
          }))}
          durumlar={durumlar}
          avukatlar={avukatlar}
          kumeOnerisi={(() => { const d = satirlar.find((x) => seciliIdler.includes(x.dosya.id))?.dosya; return `${d?.karsiTaraflar[0]?.karsiTaraf.ad ?? d?.konu ?? ""} olayı`; })()}
          silmeYetkisiVar={silmeYetkisiVar}
          temizle={() => setSecim(new Set())}
        />
      )}
    </>
  );
}
