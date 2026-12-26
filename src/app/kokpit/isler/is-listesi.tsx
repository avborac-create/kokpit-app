"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useOptimistic, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { durumDegistir, eksiBakiyeErtele, eksiBakiyeIstendi, isEkle, isSirala, odakDegistir, operasyonYapildi, oncelikDegistir, sinifDegistir, smmKestim, sorumluDegistir, surecAsamasiDegistir } from "./actions";
import { DURUMLAR, ONCELIKLER, SINIFLAR, SUREC_ASAMALARI, TURLER, durumBilgisi, oncelikBilgisi, surecAsamasiBilgisi, oncelikSirasi, sinifBilgisi, turBilgisi, zamanBaskisiBilgisi } from "./durum";
import { periyotBilgisi } from "./hafta";
import { OdakDugmesi } from "./odak-dugmesi";
import { IslemMenusu } from "@/modules/dava-dosyasi/components/ekonomi/islem-menusu";
import { surukleBaslat } from "./surukle";
import { Avatar } from "./avatar";
import { DosyaBilgisi } from "./dosya-bilgisi";
import type { DosyaOzeti } from "./dosya-ozeti";
import { TelefonGorevEkrani } from "./telefon-gorev-ekrani";
import { TakvimGorunumu } from "./takvim-gorunumu";
import type { Oge } from "../takvim/tipler";
import { kuralaGore, kurallariCoz, type SiraKurali } from "./siralama";
import { SiralamaAyari, type SiraModu } from "./siralama-ayari";

export type Is = {
  sira: number | null;
  id: string;
  dosyaId: string;
  dosya?: DosyaOzeti;
  baslik: string;
  durum: string;
  tur: string;
  sinif: string;
  oncelik: string;
  surecAsamasi: string;
  hedef: number;
  periyot: string;
  zamanBaskisi: string;
  yargiTuruId: string;
  yapilan: number;
  sorumluId: string | null;
  sorumluAd: string;
  atayanAd: string;
  vade: string;
  yorumSayisi: number;
  maddeToplam: number;
  maddeTamam: number;
  yardimBenim: boolean;
  yardimIsteyen: string;
  destekMi: boolean;
  tarih: string;
};

const alan = "alan-bmw [color-scheme:dark]";

const GORUNUMLER = [
  { k: "liste", ad: "Liste" },
  { k: "pano", ad: "Kanban" },
  { k: "takvim", ad: "Takvim" },
] as const;
type Gorunum = (typeof GORUNUMLER)[number]["k"];

// Kullanicinin sectigi gorunum tarayicida saklanir (herkes kendi arzusuna gore).
const GRUPLAMALAR = [
  { k: "durum", ad: "Duruma göre" },
  { k: "sinif", ad: "Sınıfa göre" },
  { k: "tur", ad: "Tarza göre" },
] as const;
type Gruplama = (typeof GRUPLAMALAR)[number]["k"];

// Siralama tercihi: "oto" = son gun ve oncelik; "kural" = kisinin siralama kurallari; bos = surukle-birak sirasi.
const SIRA_ANAHTARI = "kokpit_gorev_siralama";
const siraOku = () => {
  try {
    return localStorage.getItem(SIRA_ANAHTARI);
  } catch {
    return null;
  }
};
const siraTercihi = (modu: SiraModu) => {
  try {
    localStorage.setItem(SIRA_ANAHTARI, modu === "kendi" ? "" : modu);
  } catch {
    // saklanamazsa kendi sirasi kullanilir
  }
  window.dispatchEvent(new Event("kokpit-gorev-gorunum"));
};

const KURAL_ANAHTARI = "kokpit_gorev_sira_kurallari";
const kuralOku = () => {
  try {
    return localStorage.getItem(KURAL_ANAHTARI);
  } catch {
    return null;
  }
};
const kurallariYaz = (k: SiraKurali[]) => {
  try {
    localStorage.setItem(KURAL_ANAHTARI, JSON.stringify(k));
  } catch {
    // saklanamazsa varsayilan kurallar kullanilir
  }
  window.dispatchEvent(new Event("kokpit-gorev-gorunum"));
};

// Bilgisayarda ekran duzeni: bos = sade (Notion), "klasik" = ayrintili eski ekran.
const MASAUSTU_ANAHTARI = "kokpit_gorev_masaustu";
const masaustuOku = () => {
  try {
    return localStorage.getItem(MASAUSTU_ANAHTARI);
  } catch {
    return null;
  }
};
const masaustuYaz = (v: "" | "klasik") => {
  try {
    localStorage.setItem(MASAUSTU_ANAHTARI, v);
  } catch {
    // saklanamazsa sade ekran kullanilir
  }
  window.dispatchEvent(new Event("kokpit-gorev-gorunum"));
};

const GORUNUM_ANAHTARI = "kokpit_gorev_gorunum";
const GORUNUM_OLAYI = "kokpit-gorev-gorunum";
function gorunumAbone(f: () => void) {
  window.addEventListener("storage", f);
  window.addEventListener(GORUNUM_OLAYI, f);
  return () => {
    window.removeEventListener("storage", f);
    window.removeEventListener(GORUNUM_OLAYI, f);
  };
}
function gorunumOku(): string | null {
  try {
    return localStorage.getItem(GORUNUM_ANAHTARI);
  } catch {
    return null;
  }
}
function gorunumYaz(k: Gorunum) {
  try {
    localStorage.setItem(GORUNUM_ANAHTARI, k);
  } catch {
    // saklanamazsa yalniz bu oturumda gecerli olmaz
  }
  window.dispatchEvent(new Event(GORUNUM_OLAYI));
}

// Tasnif satirinin kisisel duzeni (bu tarayicida saklanir): etiket adi, gizleme, silme (geri getirilebilir), siralama.
// Yalniz arayuz etiketidir; gorevlerdeki kayitli sinif/tur degerlerine dokunmaz.
type TasnifAyari = { ad: Record<string, string>; gizli: string[]; silinen: string[]; sira: string[] };
const TASNIF_ANAHTARI = "kokpit_gorev_tasnif_duzeni";
const TASNIF_OLAYI = "kokpit-gorev-tasnif-duzeni";
const TASNIF_BOS: TasnifAyari = { ad: {}, gizli: [], silinen: [], sira: [] };
function tasnifAbone(f: () => void) {
  window.addEventListener("storage", f);
  window.addEventListener(TASNIF_OLAYI, f);
  return () => {
    window.removeEventListener("storage", f);
    window.removeEventListener(TASNIF_OLAYI, f);
  };
}
function tasnifOku(): string | null {
  try {
    return localStorage.getItem(TASNIF_ANAHTARI);
  } catch {
    return null;
  }
}
function tasnifYaz(a: TasnifAyari | null) {
  try {
    if (a) localStorage.setItem(TASNIF_ANAHTARI, JSON.stringify(a));
    else localStorage.removeItem(TASNIF_ANAHTARI);
  } catch {
    // saklanamazsa yalniz bu oturumda gecerli olmaz
  }
  window.dispatchEvent(new Event(TASNIF_OLAYI));
}
function tasnifCoz(ham: string | null): TasnifAyari {
  if (!ham) return TASNIF_BOS;
  try {
    const v = JSON.parse(ham);
    return {
      ad: v && typeof v.ad === "object" && v.ad ? v.ad : {},
      gizli: Array.isArray(v?.gizli) ? v.gizli : [],
      silinen: Array.isArray(v?.silinen) ? v.silinen : [],
      sira: Array.isArray(v?.sira) ? v.sira : [],
    };
  } catch {
    return TASNIF_BOS;
  }
}

// Sol panelde: serbest meslek makbuzu kesilmesi beklenen vekalet ucreti girisleri. "SMM kestim" kutusu isaretlenince uyari kalkar.
function SmmUyarilari({ uyarilar }: { uyarilar: { id: string; baslik: string; dosyaId: string; dosya?: DosyaOzeti }[] }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  if (uyarilar.length === 0) return null;
  return (
    <section aria-label="SMM kesme uyarıları" className="rounded-2xl border border-[#ffb340]/40 bg-[#ffb340]/[0.08] p-2.5">
      <h3 className="mb-2 flex items-center justify-between gap-2 px-1 text-sm font-semibold text-[#ffb340]">
        <span>SMM kesme uyarıları</span>
        <span className="rounded-full bg-[#ffb340]/25 px-2 text-xs">{uyarilar.length}</span>
      </h3>
      <ul className="flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
        {uyarilar.map((u) => (
          <li key={u.id} className="rounded-lg bg-black/20 px-2.5 py-2 text-xs text-white/80">
            <DosyaBilgisi baslik={u.baslik} dosya={u.dosya} href={`/kokpit/dava-dosyalari/${u.dosyaId}?sekme=ekonomi`} />
            <label className="mt-1.5 flex cursor-pointer items-center gap-2 font-medium text-white">
              <input
                type="checkbox"
                disabled={bekliyor}
                checked={false}
                onChange={() =>
                  basla(async () => {
                    const s = await smmKestim(u.id);
                    if (s.hata) setHata(s.hata);
                    else router.refresh();
                  })
                }
              />
              SMM kestim
            </label>
          </li>
        ))}
      </ul>
      {hata && <p className="mt-1 text-xs text-red-300">{hata}</p>}
    </section>
  );
}

// Sol panelde: eksi bakiye veren dosyada muvekkilden para istenmesi hatirlatmasi. "Istedim" kapatir; "Ertele" ileri tarih secer.
function EksiBakiyeUyarilari({ uyarilar, ertelenen, bugun }: { uyarilar: { id: string; baslik: string; dosyaId: string; dosya?: DosyaOzeti; tutar?: number }[]; ertelenen: number; bugun: string }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  const [aciktaki, setAciktaki] = useState<string | null>(null);
  const [tarih, setTarih] = useState("");
  if (uyarilar.length === 0 && ertelenen === 0) return null;
  const yarin = new Date(new Date(`${bugun}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
  const islem = (f: () => Promise<{ hata?: string }>) =>
    basla(async () => {
      const s = await f();
      if (s.hata) setHata(s.hata);
      else {
        setHata("");
        setAciktaki(null);
        router.refresh();
      }
    });
  return (
    <section aria-label="Bakiye hatırlatmaları" className="rounded-2xl border border-[#ff7a70]/40 bg-[#ff7a70]/[0.08] p-2.5">
      <h3 className="mb-2 flex items-center justify-between gap-2 px-1 text-sm font-semibold text-[#ff7a70]">
        <span>Müvekkilden bakiye istenecek</span>
        <span className="rounded-full bg-[#ff7a70]/25 px-2 text-xs">{uyarilar.length}</span>
      </h3>
      <ul className="flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
        {uyarilar.map((u) => (
          <li key={u.id} className="rounded-lg bg-black/20 px-2.5 py-2 text-xs text-white/80">
            <DosyaBilgisi baslik={u.baslik} dosya={u.dosya} href={`/kokpit/dava-dosyalari/${u.dosyaId}?sekme=ekonomi`} />
            {!!u.tutar && <p className="mt-1 text-sm font-semibold text-[#ff7a70]">{u.tutar.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}</p>}
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button type="button" disabled={bekliyor} onClick={() => islem(() => eksiBakiyeIstendi(u.id))} className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-white hover:bg-white/20">
                İstedim
              </button>
              <button
                type="button"
                onClick={() => {
                  setAciktaki(aciktaki === u.id ? null : u.id);
                  setTarih(yarin);
                }}
                className="rounded-md px-2 py-0.5 text-white/70 hover:bg-white/10 hover:text-white"
              >
                Ertele…
              </button>
            </div>
            {aciktaki === u.id && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <input type="date" value={tarih} min={yarin} onChange={(e) => setTarih(e.target.value)} className="alan-bmw [color-scheme:dark] !py-0.5 text-xs" aria-label="Hatırlatma tarihi" />
                <button type="button" disabled={bekliyor || !tarih} onClick={() => islem(() => eksiBakiyeErtele(u.id, tarih))} className="rounded-md bg-[var(--accent)]/30 px-2 py-0.5 font-medium text-white hover:bg-[var(--accent)]/50">
                  Bu tarihte hatırlat
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {ertelenen > 0 && <p className="mt-1.5 px-1 text-xs text-white/50">{ertelenen} hatırlatma ileri bir tarihe ertelendi.</p>}
      {hata && <p className="mt-1 text-xs text-red-300">{hata}</p>}
    </section>
  );
}

export function IsListesi({ klasikUst, delegasyonNotu, yonetici = false, ustDugmeler, odakIdleri = [], isler: sunucuIsleri, kisiler, benimId, secili, bugun, seciliId, takvimOgeleri = [], smmUyarilari = [], eksiUyarilari = [], eksiErtelenen = 0 }: { klasikUst?: ReactNode; delegasyonNotu?: ReactNode; yonetici?: boolean; ustDugmeler?: ReactNode; odakIdleri?: string[]; takvimOgeleri?: (Oge & { sahipId: string })[]; smmUyarilari?: { id: string; baslik: string; dosyaId: string; dosya?: DosyaOzeti }[]; eksiUyarilari?: { id: string; baslik: string; dosyaId: string; dosya?: DosyaOzeti; tutar?: number }[]; eksiErtelenen?: number; isler: Is[]; kisiler: { id: string; adSoyad: string }[]; yargiTurleri?: { id: string; ad: string }[]; benimId: string; secili: string; bugun: string; seciliId?: string }) {
  const yonlendirici = useRouter();
  // Surukleyince sonuc hemen gorunsun; sunucu yanitlayinca gercek veriye donulur.
  const [isler, iyimser] = useOptimistic(sunucuIsleri, (eski, degisen: { id: string; sira?: number | null; durum?: string; sorumluId?: string | null; sorumluAd?: string }[]) => {
    const m = new Map(degisen.map((x) => [x.id, x]));
    return eski.map((i) => (m.has(i.id) ? { ...i, ...m.get(i.id) } : i));
  });
  const siraHam = useSyncExternalStore(gorunumAbone, siraOku, () => null);
  const siraModu: SiraModu = siraHam === "oto" || siraHam === "kural" ? siraHam : "kendi";
  const kendiSiram = siraModu === "kendi";
  const kuralHam = useSyncExternalStore(gorunumAbone, kuralOku, () => null);
  const kurallar = useMemo(() => kurallariCoz(kuralHam), [kuralHam]);
  const klasik = useSyncExternalStore(gorunumAbone, masaustuOku, () => null) === "klasik";
  const [geriAl, setGeriAl] = useState<{ metin: string; calistir: () => Promise<void> } | null>(null);
  const kayitliGorunum = useSyncExternalStore(gorunumAbone, gorunumOku, () => null);
  const gorunum: Gorunum = GORUNUMLER.some((g) => g.k === kayitliGorunum) ? (kayitliGorunum as Gorunum) : "liste";
  const [baslik, setBaslik] = useState("");
  const [sorumlu, setSorumlu] = useState(benimId);
  const [hata, setHata] = useState("");
  const [tamamlananlar, setTamamlananlar] = useState(false);
  const [gruplama, setGruplama] = useState<Gruplama>("durum");
  const [tasnif, setTasnif] = useState(""); // "" = tumu; "sinif:ANA" / "sinif:YOK" / "tur:SUREC"
  const [yeniSinif, setYeniSinif] = useState("");
  const tasnifHam = useSyncExternalStore(tasnifAbone, tasnifOku, () => null);
  const tasnifAyar = useMemo(() => tasnifCoz(tasnifHam), [tasnifHam]);
  const [listeGrup, setListeGrup] = useState<"yok" | "durum" | "oncelik" | "sinif" | "tur" | "sorumlu" | "vade">("yok");
  const [katlanan, setKatlanan] = useState<string[]>([]);
  const [tasnifDuzenle, setTasnifDuzenle] = useState(false);
  const etiketAdi = (k: string, varsayilan: string) => tasnifAyar.ad[k]?.trim() || varsayilan;
  const [bekliyor, basla] = useTransition();

  // Soldaki kisi panelinde secili olan: "buro" (herkes) ya da bir kisinin id'si. Adres cubugunda tasinir.
  const tumBuro = secili === "buro";
  const gorevHref = (id: string) => `/kokpit/isler?kisi=${secili}&is=${id}`;
  const seciliAd = tumBuro ? "Tüm büro" : (kisiler.find((c) => c.id === secili)?.adSoyad ?? "—");
  const bensem = secili === benimId;

  const benim = (i: Is) => i.sorumluId === benimId || i.yardimBenim;
  // Secili kisinin gorevleri (kendisi ise yardim istenenler dahil) ya da tum buro.
  const kisininIsleri = isler.filter((i) => tumBuro || (bensem ? benim(i) : i.sorumluId === secili));
  const tasnifUyar = (i: Is, t: string) => {
    if (!t) return true;
    const [ne, deger] = t.split(":");
    return ne === "sinif" ? (deger === "YOK" ? !i.sinif : i.sinif === deger) : i.tur === deger;
  };
  const turdeki = kisininIsleri.filter((i) => tasnifUyar(i, tasnif));
  const acikSayisi = (id: string) => isler.filter((i) => i.sorumluId === id && i.durum !== "TAMAMLANDI" && i.tur !== "OPERASYONEL").length;
  const acikSonGun = (i: Is) => i.zamanBaskisi === "SON_GUN" && i.durum !== "TAMAMLANDI";
  // Son gunlu (acik) gorevler en ustte, tarihi en yakin olan once; digerlerinin sirasi korunur.
  const sonGunSirasi = (a: Is, b: Is) => (acikSonGun(a) === acikSonGun(b) ? (acikSonGun(a) ? (a.vade || "9999").localeCompare(b.vade || "9999") : oncelikSirasi(a.oncelik) - oncelikSirasi(b.oncelik)) : acikSonGun(a) ? -1 : 1);
  // Kendi sirasi acikken: henuz siralanmamis (yeni) gorevler otomatik sirayla en ustte, siralananlar kullanicinin dizdigi gibi.
  const sirala_ = (a: Is, b: Is) => {
    if (siraModu === "kural") return kuralaGore(kurallar)(a, b) || sonGunSirasi(a, b);
    if (!kendiSiram) return sonGunSirasi(a, b);
    if (a.sira === null || b.sira === null) return a.sira === b.sira ? sonGunSirasi(a, b) : a.sira === null ? -1 : 1;
    return a.sira - b.sira;
  };
  const gorunen = turdeki
    .filter((i) => i.tur === "OPERASYONEL" || tamamlananlar || i.durum !== "TAMAMLANDI")
    .sort(sirala_);

  // Odak = "Yapiliyor" durumundakiler ve Odak kutusundakiler.
  const telefonGrubu = (i: Is) => (i.durum !== "TAMAMLANDI" && odakIdleri.includes(i.id) ? "BASLATILDI" : i.durum);

  // Durum degisikligi (geri alinabilir). Odak disina tasinan gorev Odak kutusundan da cikar.
  const durumYaz = async (i: Is, durum: string) => {
    const kutudan = odakIdleri.includes(i.id) && durum !== "BASLATILDI" && durum !== "TAMAMLANDI";
    if (i.durum !== durum) await durumDegistir(i.id, durum);
    if (kutudan) await odakDegistir(i.id);
    return kutudan;
  };
  const geriDurum = async (i: Is, kutudan: boolean) => {
    await durumDegistir(i.id, i.durum);
    if (kutudan) await odakDegistir(i.id);
  };
  function durumAta(i: Is, durum: string) {
    basla(async () => {
      iyimser([{ id: i.id, durum }]);
      const kutudan = await durumYaz(i, durum);
      // Sade durum degisikliginde uygulamanin kendi "Geri al" bildirimi cikar; Odak kutusu da degistiyse ikisini birden geri alan bu bildirim gosterilir.
      if (kutudan) setGeriAl({ metin: "Görev Odak'tan çıkarıldı.", calistir: () => geriDurum(i, kutudan) });
      yonlendirici.refresh();
    });
  }
  // Sorumluyu listede yerinde degistirir; "Geri al" eski sorumluya dondurur.
  function sorumluAta(i: Is, yeni: string) {
    const eski = i.sorumluId ?? "";
    if (yeni === eski) return;
    const ad = kisiler.find((c) => c.id === yeni)?.adSoyad ?? "Atanmadı";
    basla(async () => {
      iyimser([{ id: i.id, sorumluId: yeni || null, sorumluAd: ad }]);
      await sorumluDegistir(i.id, yeni);
      setGeriAl({ metin: `Sorumlu: ${ad}`, calistir: () => sorumluDegistir(i.id, eski) });
      yonlendirici.refresh();
    });
  }
  // Surukle-birak: hedef gruptaki yeni sirayi yazar; baska duruma birakilirsa durumu da degistirir.
  function surukleBitti(grup: string, ids: string[], kaynakGrup: string, id: string) {
    const i = isler.find((x) => x.id === id);
    if (!i) return;
    const yeni = ids.map((x, n) => ({ id: x, sira: n }));
    const eski = ids.map((x) => ({ id: x, sira: isler.find((y) => y.id === x)?.sira ?? null }));
    const durumDegisir = grup !== kaynakGrup && DURUMLAR.some((d) => d.anahtar === grup) && i.tur !== "OPERASYONEL";
    if (grup !== kaynakGrup && !durumDegisir) return;
    basla(async () => {
      iyimser(durumDegisir ? [...yeni, { id, sira: ids.indexOf(id), durum: grup }] : yeni);
      const kutudan = durumDegisir ? await durumYaz(i, grup) : false;
      await isSirala(yeni);
      setGeriAl({
        metin: durumDegisir ? "Görev taşındı." : "Sıra güncellendi.",
        calistir: async () => {
          await isSirala(eski);
          if (durumDegisir) await geriDurum(i, kutudan);
        },
      });
      yonlendirici.refresh();
    });
  }
  function siraSifirla() {
    const eski = gorunen.filter((i) => i.sira !== null).map((i) => ({ id: i.id, sira: i.sira }));
    if (eski.length === 0) return;
    basla(async () => {
      iyimser(eski.map((x) => ({ id: x.id, sira: null })));
      await isSirala(eski.map((x) => ({ id: x.id, sira: null })));
      setGeriAl({ metin: "Sıralama sıfırlandı.", calistir: () => isSirala(eski) });
      yonlendirici.refresh();
    });
  }
  const tutamak = (id: string) =>
    kendiSiram ? (
      <button type="button" aria-label="Sürükleyip sırala" title="Sürükleyip sırala" onPointerDown={(e) => surukleBaslat(e, id, (g, ids, k) => surukleBitti(g, ids, k, id))} className="shrink-0 cursor-grab touch-none select-none text-base leading-none text-white/30 hover:text-white/70">
        ⠿
      </button>
    ) : null;

  function ekle(vade = "", metin = baslik) {
    setHata("");
    basla(async () => {
      const s = await isEkle(metin, tumBuro ? sorumlu : secili, "", "", "", vade, yeniSinif);
      if (s.hata) setHata(s.hata);
      else if (s.id) {
        setBaslik("");
        yonlendirici.push(gorevHref(s.id));
      }
    });
  }

  const vadeRenk = (i: Is) => (i.vade && i.durum !== "TAMAMLANDI" && i.vade < bugun ? "#ff7a70" : "rgba(255,255,255,0.6)");
  const vadeYaz = (v: string) => (v ? new Date(v + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : "—");
  const DurumRozeti = ({ i }: { i: Is }) => {
    const d = durumBilgisi(i.durum);
    return i.tur === "OPERASYONEL" ? (
      <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: i.yapilan >= i.hedef ? "#22c55e26" : "#14b8c426", color: i.yapilan >= i.hedef ? "#22c55e" : "#14b8c4" }}>
        {periyotBilgisi(i.periyot).bu} {i.yapilan}/{i.hedef}
      </span>
    ) : (
      <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: d.renk + "26", color: d.renk }}>
        {d.ad}
      </span>
    );
  };

  const TasnifRozetleri = ({ i }: { i: Is }) => {
    const sn = sinifBilgisi(i.sinif);
    const t = turBilgisi(i.tur);
    return (
      <>
        {sn && (
          <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: sn.renk + "26", color: sn.renk }}>
            {etiketAdi(`sinif:${sn.anahtar}`, sn.ad)}
          </span>
        )}
        <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: t.renk + "26", color: t.renk }}>
          {etiketAdi(`tur:${t.anahtar}`, t.kisa)}
        </span>
      </>
    );
  };
  const SinifSecici = ({ i }: { i: Is }) => (
    <select
      value={i.sinif}
      aria-label="Sınıf"
      disabled={bekliyor}
      onChange={(e) => basla(async () => { await sinifDegistir(i.id, e.target.value); yonlendirici.refresh(); })}
      className="rounded-full border border-white/15 bg-transparent px-2 py-0.5 text-xs text-white/70 [color-scheme:dark]"
    >
      <option value="">Sınıfsız</option>
      {SINIFLAR.map((x) => (
        <option key={x.anahtar} value={x.anahtar}>
          {x.ad}
        </option>
      ))}
    </select>
  );

  // Liste satiri: tek satir, kompakt (kullanici kurali "tablolar hep kompakt"; Liquid Glass 32/40 px sira).
  // Durum nokta + kelime (Fluent: anlam rengi sus degildir), islemler tek "⋯" menusunde (Material/Fluent).
  function Satir({ i }: { i: Is }) {
    const op = i.tur === "OPERASYONEL";
    const d = durumBilgisi(i.durum);
    const z = zamanBaskisiBilgisi(i.zamanBaskisi);
    const sn = sinifBilgisi(i.sinif);
    const gecikti = !!i.vade && i.durum !== "TAMAMLANDI" && i.vade < bugun;
    const odakta = odakIdleri.includes(i.id);
    return (
      <li data-surukle-id={i.id} className={`flex min-h-10 items-center gap-3 border-b border-[var(--glass-cizgi)] px-3 last:border-b-0 hover:bg-white/[0.05] ${seciliId === i.id ? "bg-[var(--accent-soft)]" : ""}`}>
        {tutamak(i.id)}
        <Link href={gorevHref(i.id)} scroll={false} className="flex min-w-0 flex-1 items-center gap-2 py-2">
          {oncelikBilgisi(i.oncelik) && (
            <span title={`Öncelik ${i.oncelik}: ${oncelikBilgisi(i.oncelik)?.aciklama}`} className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none" style={{ background: (oncelikBilgisi(i.oncelik)?.renk ?? "") + "33", color: oncelikBilgisi(i.oncelik)?.renk }}>
              {i.oncelik}
            </span>
          )}
          <span className="min-w-0 truncate text-sm font-medium text-white">{i.baslik}</span>
          {surecAsamasiBilgisi(i.surecAsamasi) && (
            <span className="hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline" style={{ background: (surecAsamasiBilgisi(i.surecAsamasi)?.renk ?? "") + "26", color: surecAsamasiBilgisi(i.surecAsamasi)?.renk }}>
              {surecAsamasiBilgisi(i.surecAsamasi)?.ad}
            </span>
          )}
          <span className="hidden shrink-0 text-xs text-white/55 sm:inline">
            {etiketAdi(`tur:${i.tur}`, turBilgisi(i.tur).kisa)}
            {sn ? ` · ${etiketAdi(`sinif:${sn.anahtar}`, sn.ad)}` : ""}
          </span>
          {odakta && <span title="Odak kutusunda" className="shrink-0 text-xs">🎯</span>}
          {i.yardimBenim && i.sorumluId !== benimId && <span title={i.destekMi ? "Destek" : "Yardım"} className="shrink-0 text-xs">🤝</span>}
          {i.maddeToplam > 0 && <span className="hidden shrink-0 text-xs text-white/55 md:inline">☑ {i.maddeTamam}/{i.maddeToplam}</span>}
          {i.yorumSayisi > 0 && <span className="hidden shrink-0 text-xs text-white/55 md:inline">💬 {i.yorumSayisi}</span>}
        </Link>
        {z && i.durum !== "TAMAMLANDI" && <span className="hidden shrink-0 text-xs font-semibold text-[var(--danger)] sm:inline">{z.tarihEtiketi}</span>}
        <span className="inline-flex shrink-0 items-center gap-2 text-sm text-white/70">
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: op ? (i.yapilan >= i.hedef ? "#4cc38a" : "#6aa6f0") : d.renk }} />
          {op ? `${periyotBilgisi(i.periyot).bu} ${i.yapilan}/${i.hedef}` : d.ad}
        </span>
        <span className={`w-16 shrink-0 text-right text-sm tabular-nums ${gecikti ? "font-semibold text-[var(--danger)]" : "text-white/60"}`}>{vadeYaz(i.vade)}</span>
        <span title={i.sorumluAd} className="shrink-0"><Avatar ad={i.sorumluAd} /></span>
        {op && i.yapilan < i.hedef && benim(i) && (
          <button type="button" disabled={bekliyor} onClick={() => basla(async () => { await operasyonYapildi(i.id); yonlendirici.refresh(); })} className="shrink-0 rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-white/85 hover:bg-white/10 disabled:opacity-50">
            Yaptım ✓
          </button>
        )}
        <IslemMenusu>
          {i.durum !== "TAMAMLANDI" && <OdakDugmesi isId={i.id} odakta={odakta} />}
          {[...SUREC_ASAMALARI.map((x) => ({ k: x.anahtar as string, ad: `Aşama: ${x.ad}` })), { k: "", ad: "Aşamayı kaldır" }]
            .filter((x) => x.k !== (i.surecAsamasi || ""))
            .map((x) => (
              <button key={"s" + (x.k || "yok")} type="button" disabled={bekliyor} onClick={() => basla(async () => { await surecAsamasiDegistir(i.id, x.k); yonlendirici.refresh(); })}>
                {x.ad}
              </button>
            ))}
          {[...ONCELIKLER.map((x) => ({ k: x.anahtar as string, ad: `Öncelik ${x.ad} yap` })), { k: "", ad: "Önceliği kaldır" }]
            .filter((x) => x.k !== (i.oncelik || ""))
            .map((x) => (
              <button key={"o" + (x.k || "yok")} type="button" disabled={bekliyor} onClick={() => basla(async () => { await oncelikDegistir(i.id, x.k); yonlendirici.refresh(); })}>
                {x.ad}
              </button>
            ))}
          {[...SINIFLAR.map((x) => ({ k: x.anahtar as string, ad: `${x.ad} yap` })), { k: "", ad: "Sınıfsız yap" }]
            .filter((x) => x.k !== (i.sinif || ""))
            .map((x) => (
              <button key={x.k || "yok"} type="button" disabled={bekliyor} onClick={() => basla(async () => { await sinifDegistir(i.id, x.k); yonlendirici.refresh(); })}>
                {x.ad}
              </button>
            ))}
          {i.dosyaId && <Link href={`/kokpit/dava-dosyalari/${i.dosyaId}?sekme=gorevler`}>Dosyaya git</Link>}
          <Link href={gorevHref(i.id)} scroll={false}>Ayrıntıyı aç</Link>
        </IslemMenusu>
      </li>
    );
  }

  const sayi = (t: string) => kisininIsleri.filter((i) => tasnifUyar(i, t) && (i.tur === "OPERASYONEL" || tamamlananlar || i.durum !== "TAMAMLANDI")).length;
  const tasnifSecenekleri = [
    { k: "", ad: "Tümü", renk: "#ffffff" },
    ...SINIFLAR.map((x) => ({ k: `sinif:${x.anahtar}`, ad: x.ad, renk: x.renk as string })),
    { k: "sinif:YOK", ad: "Sınıfsız", renk: "#94a3b8" },
    ...TURLER.map((x) => ({ k: `tur:${x.anahtar}`, ad: x.kisa, renk: x.renk as string })),
  ];
  // Kisisel duzen uygulanmis liste: siralama + gorunen ad; gizlenenler duzenleme disinda cikmaz.
  const siraNo = (k: string) => {
    const n = tasnifAyar.sira.indexOf(k || "tumu");
    return n < 0 ? 1000 + tasnifSecenekleri.findIndex((t) => t.k === k) : n;
  };
  const duzenliSecenekler = tasnifSecenekleri
    .map((t) => ({ ...t, anahtar: t.k || "tumu", gorunenAd: tasnifAyar.ad[t.k || "tumu"]?.trim() || t.ad }))
    .sort((x, y) => siraNo(x.k) - siraNo(y.k));
  // Silinenler satirdan ve duzenleme listesinden cikar; "Geri getir" ile donerler.
  const silinenSecenekler = duzenliSecenekler.filter((t) => t.k !== "" && tasnifAyar.silinen.includes(t.anahtar));
  const kalanSecenekler = duzenliSecenekler.filter((t) => !silinenSecenekler.includes(t));
  const gorunenSecenekler = kalanSecenekler.filter((t) => tasnifDuzenle || t.k === "" || !tasnifAyar.gizli.includes(t.anahtar));
  const ayarKaydet = (a: TasnifAyari) => tasnifYaz(a.gizli.length || a.silinen.length || a.sira.length || Object.keys(a.ad).length ? a : null);
  const adDegistir = (anahtar: string, ad: string, varsayilan: string) => {
    const yeni = { ...tasnifAyar.ad };
    if (ad.trim() && ad.trim() !== varsayilan) yeni[anahtar] = ad;
    else delete yeni[anahtar];
    ayarKaydet({ ...tasnifAyar, ad: yeni });
  };
  const gizleDegistir = (anahtar: string) => {
    const gizli = tasnifAyar.gizli.includes(anahtar) ? tasnifAyar.gizli.filter((g) => g !== anahtar) : [...tasnifAyar.gizli, anahtar];
    ayarKaydet({ ...tasnifAyar, gizli });
    if (!tasnifAyar.gizli.includes(anahtar) && tasnif === (anahtar === "tumu" ? "" : anahtar)) setTasnif("");
  };
  const sil = (anahtar: string) => {
    ayarKaydet({ ...tasnifAyar, silinen: [...tasnifAyar.silinen, anahtar] });
    if (tasnif === anahtar) setTasnif("");
  };
  const geriGetir = (anahtar: string) => ayarKaydet({ ...tasnifAyar, silinen: tasnifAyar.silinen.filter((x) => x !== anahtar) });
  const tasi = (anahtar: string, yon: -1 | 1) => {
    const sira = kalanSecenekler.map((t) => t.anahtar);
    const n = sira.indexOf(anahtar);
    const m = n + yon;
    if (m < 0 || m >= sira.length) return;
    [sira[n], sira[m]] = [sira[m], sira[n]];
    ayarKaydet({ ...tasnifAyar, sira });
  };
  const tasnifSatiri = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tasnif">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-white/40">Tasnif</span>
        {gorunenSecenekler.map((t) => {
          const aktif = tasnif === t.k;
          const gizli = tasnifAyar.gizli.includes(t.anahtar);
          return (
            <button key={t.anahtar} type="button" onClick={() => setTasnif(t.k)} className="rounded-full border px-3 py-1 text-sm font-medium" style={{ opacity: gizli ? 0.45 : 1, ...(aktif ? { background: t.renk + "33", borderColor: t.renk, color: t.renk === "#ffffff" ? "#fff" : t.renk } : { borderColor: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.65)" }) }}>
              {t.gorunenAd} <span className="text-white/45">{sayi(t.k)}</span>
            </button>
          );
        })}
        <button type="button" onClick={() => setTasnifDuzenle((v) => !v)} className="ml-1 rounded-full border border-white/15 px-3 py-1 text-xs text-white/60 hover:bg-white/10" aria-expanded={tasnifDuzenle}>
          {tasnifDuzenle ? "Düzenlemeyi bitir" : "✎ Düzenle"}
        </button>
      </div>
      {tasnifDuzenle && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="mb-2 text-xs text-white/55">Yalnız sizin ekranınızdaki etiketleri değiştirir; görevlerdeki kayıtlı sınıf ve tür bilgisi aynen kalır. Gizlediğiniz ya da sildiğiniz etiketi buradan istediğiniz an geri getirebilirsiniz.</p>
          <ul className="space-y-1.5">
            {kalanSecenekler.map((t, n) => {
              const gizli = tasnifAyar.gizli.includes(t.anahtar);
              const asil = tasnifSecenekleri.find((x) => x.k === t.k)!.ad;
              return (
                <li key={t.anahtar} className="flex flex-wrap items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.renk }} />
                  <input
                    defaultValue={tasnifAyar.ad[t.anahtar] ?? asil}
                    maxLength={24}
                    aria-label={`${asil} etiket adı`}
                    onBlur={(e) => adDegistir(t.anahtar, e.target.value, asil)}
                    className="w-40 rounded-md border border-white/15 bg-transparent px-2 py-1 text-sm text-white"
                  />
                  <button type="button" disabled={n === 0} onClick={() => tasi(t.anahtar, -1)} aria-label="Öne al" className="rounded border border-white/15 px-2 py-0.5 text-xs text-white/70 disabled:opacity-30">↑</button>
                  <button type="button" disabled={n === kalanSecenekler.length - 1} onClick={() => tasi(t.anahtar, 1)} aria-label="Sona al" className="rounded border border-white/15 px-2 py-0.5 text-xs text-white/70 disabled:opacity-30">↓</button>
                  {t.k !== "" && (
                    <button type="button" onClick={() => gizleDegistir(t.anahtar)} className="rounded border border-white/15 px-2 py-0.5 text-xs text-white/70 hover:bg-white/10">
                      {gizli ? "Göster" : "Gizle"}
                    </button>
                  )}
                  {t.k !== "" && (
                    <button type="button" onClick={() => sil(t.anahtar)} aria-label={`${t.gorunenAd} etiketini sil`} className="rounded border border-[var(--danger)]/50 px-2 py-0.5 text-xs text-[var(--danger)] hover:bg-white/10">
                      Sil
                    </button>
                  )}
                  {t.gorunenAd !== asil && <span className="text-xs text-white/40">(asıl ad: {asil})</span>}
                </li>
              );
            })}
          </ul>
          {silinenSecenekler.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/50">
              <span>Silinenler:</span>
              {silinenSecenekler.map((t) => (
                <button key={t.anahtar} type="button" onClick={() => geriGetir(t.anahtar)} className="rounded-full border border-white/15 px-2.5 py-1 text-white/70 hover:bg-white/10">
                  {t.gorunenAd} · Geri getir
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => { tasnifYaz(null); setTasnif(""); }} className="mt-2 text-xs text-white/60 underline hover:text-white">Varsayılana dön</button>
        </div>
      )}
    </div>
  );
  const filtreSatirlari = (
    <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-white/60">
      <input type="checkbox" checked={tamamlananlar} onChange={(e) => setTamamlananlar(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
      Tamamlananları da göster
    </label>
  );

  const kisiSirasi = [...kisiler].sort((a, b) => Number(b.id === benimId) - Number(a.id === benimId));
  const kisiOgesi = (aktif: boolean) => `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm md:w-full ${aktif ? "bg-[var(--accent)]/20 font-semibold text-white" : "text-white/70 hover:bg-white/10"}`;

  const takvimGorunumu = (
        <TakvimGorunumu
          gorevler={turdeki.filter((i) => i.tur !== "OPERASYONEL" && (tamamlananlar || i.durum !== "TAMAMLANDI" || !!i.vade)).map((i) => ({ id: i.id, baslik: i.baslik, durum: i.durum, vade: i.vade, sorumluAd: i.sorumluAd, sinif: i.sinif }))}
          ogeler={takvimOgeleri.filter((o) => tumBuro || o.sahipId === secili)}
          bugun={bugun}
          gorevHref={gorevHref}
          seciliId={seciliId}
          ekle={(b, g) => ekle(g, b)}
          bekliyor={bekliyor}
        />
  );

  // Delegasyon: baskasina atanmis acik isler. Yonetici hepsini, digerleri yalniz kendi actiklarini gorur.
  const benimAdim = kisiler.find((c) => c.id === benimId)?.adSoyad;
  const delegeler = isler.filter((i) => i.sorumluId && i.sorumluId !== benimId && i.durum !== "TAMAMLANDI" && (yonetici || i.atayanAd === benimAdim)).sort(sirala_);

  // Bana atanan isler: sorumlusu ben olup baskasinin verdigi (ya da yardimim istenen) acik isler.
  const banaAtananlar = isler.filter((i) => i.durum !== "TAMAMLANDI" && ((i.sorumluId === benimId && i.atayanAd !== benimAdim && i.atayanAd !== "—") || (i.yardimBenim && i.sorumluId !== benimId))).sort(sirala_);

  const telefon = (
    <TelefonGorevEkrani
      gorevler={gorunen}
      delegeler={delegeler}
      banaAtananlar={banaAtananlar}
      secili={secili}
      kisiSec={(id) => yonlendirici.push(`/kokpit/isler?kisi=${id}`)}
      tasnif={tasnif}
      tasnifSec={setTasnif}
      tasnifSecenekleri={kalanSecenekler.filter((t) => t.k === "" || !tasnifAyar.gizli.includes(t.anahtar)).map((t) => ({ k: t.k, ad: t.gorunenAd }))}
      tamamlananlar={tamamlananlar}
      tamamlananSec={setTamamlananlar}
      siraModu={siraModu}
      siraSec={siraTercihi}
      delegasyonNotu={delegasyonNotu}
      baslikAdi={bensem ? "" : `${seciliAd} görevleri`}
      klasikeDon={() => masaustuYaz("klasik")}
      seciliId={seciliId}
      git={(id) => yonlendirici.push(gorevHref(id), { scroll: false })}
      hizliEkle={(metin) => basla(async () => { setHata(""); const s = await isEkle(metin, tumBuro ? sorumlu : secili, "", "", "", "", ""); if (s.hata) setHata(s.hata); yonlendirici.refresh(); })}
      bugun={bugun}
      odakIdleri={odakIdleri}
      benimId={benimId}
      kisiler={kisiler}
      sorumluAta={sorumluAta}
      gorevHref={gorevHref}
      bekliyor={bekliyor}
      ustDugmeler={ustDugmeler}
      takvim={takvimGorunumu}
      suzgecler={tasnifSatiri}
      altUyarilar={
        <>
          {hata && <p className="text-sm text-red-300">{hata}</p>}
          {(eksiUyarilari.length > 0 || eksiErtelenen > 0) && (
            <details>
              <summary className="cursor-pointer py-2 text-sm text-[#ff7a70]">Müvekkilden bakiye istenecek ({eksiUyarilari.length})</summary>
              <EksiBakiyeUyarilari uyarilar={eksiUyarilari} ertelenen={eksiErtelenen} bugun={bugun} />
            </details>
          )}
          {smmUyarilari.length > 0 && (
            <details>
              <summary className="cursor-pointer py-2 text-sm text-[#ffb340]">SMM kesme uyarıları ({smmUyarilari.length})</summary>
              <SmmUyarilari uyarilar={smmUyarilari} />
            </details>
          )}
        </>
      }
      ekle={ekle}
      durumAta={durumAta}
      grupla={telefonGrubu}
      sirala={surukleBitti}
      kendiSiram={kendiSiram}
      siralama={<SiralamaAyari modu={siraModu} modSec={siraTercihi} kurallar={kurallar} kurallariYaz={kurallariYaz} siraSifirla={siraSifirla} />}
      asamaAta={(id, v) => basla(async () => { await surecAsamasiDegistir(id, v); yonlendirici.refresh(); })}
      oncelikAta={(id, v) => basla(async () => { await oncelikDegistir(id, v); yonlendirici.refresh(); })}
      sinifAta={(id, v) => basla(async () => { await sinifDegistir(id, v); yonlendirici.refresh(); })}
      yaptim={(id) => basla(async () => { await operasyonYapildi(id); yonlendirici.refresh(); })}
    />
  );

  return (
    <>
    {geriAl && (
      <div role="status" className="popover fixed inset-x-3 bottom-24 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-white md:bottom-6">
        <span className="flex-1">{geriAl.metin}</span>
        <button type="button" disabled={bekliyor} onClick={() => { const g = geriAl; setGeriAl(null); basla(async () => { await g.calistir(); yonlendirici.refresh(); }); }} className="font-semibold text-[var(--accent)]">Geri al</button>
        <button type="button" aria-label="Bildirimi kapat" onClick={() => setGeriAl(null)} className="text-white/50">✕</button>
      </div>
    )}
    <div className={klasik ? "md:hidden" : "md:mt-3"}>{telefon}</div>
    {klasik && (
      <div className="mb-4 flex flex-col items-start gap-3 max-md:hidden">
        <button type="button" onClick={() => masaustuYaz("")} className="rounded-full border border-[var(--accent)]/60 px-3 py-1.5 text-sm text-white hover:bg-white/10">
          Sade görünüme dön
        </button>
        {klasikUst}
      </div>
    )}
    <div className={klasik ? "flex flex-col gap-4 max-md:hidden md:flex-row md:items-start" : "hidden"}>
      {/* Telegram gibi sol panel: kisiler. Birine tiklayinca sagda onun gorevleri acilir, ona yazilan gorev ona atanir. */}
      <div className="flex flex-col gap-3 md:sticky md:top-3 md:w-60 md:shrink-0">
      <nav aria-label="Kişiler" className="flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.04] p-2 md:flex-col md:overflow-visible">
        <Link href="/kokpit/isler?kisi=buro" className={kisiOgesi(tumBuro)}>
          <span className="min-w-0 flex-1 truncate">Tüm büro</span>
        </Link>
        {kisiSirasi.map((c) => {
          const n = acikSayisi(c.id);
          return (
            <Link key={c.id} href={`/kokpit/isler?kisi=${c.id}`} className={kisiOgesi(secili === c.id)}>
              <Avatar ad={c.adSoyad} />
              <span className="min-w-0 flex-1 truncate">{c.adSoyad}</span>
              {n > 0 && <span className="rounded-full bg-white/15 px-2 text-xs font-semibold text-white/85">{n}</span>}
            </Link>
          );
        })}
      </nav>
      <EksiBakiyeUyarilari uyarilar={eksiUyarilari} ertelenen={eksiErtelenen} bugun={bugun} />
      <SmmUyarilari uyarilar={smmUyarilari} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-white max-md:hidden">{bensem ? "Benim görevlerim" : seciliAd}</h2>
          <div className="flex gap-1 rounded-full border border-white/15 p-1 md:ml-auto" role="tablist" aria-label="Görünüm">
            {GORUNUMLER.map((g) => (
              <button key={g.k} type="button" role="tab" aria-selected={gorunum === g.k} onClick={() => gorunumYaz(g.k)} className={`rounded-full px-3.5 py-1 text-sm ${gorunum === g.k ? "bg-[var(--accent)] font-semibold text-white" : "text-white/65 hover:bg-white/10"}`}>
                {g.ad}
              </button>
            ))}
          </div>
        </div>

        {/* Gorev yaz: secili kisiye atanir (tum buroda kime oldugu secilir). */}
        <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 sm:flex-row">
          <input value={baslik} onChange={(e) => setBaslik(e.target.value)} onKeyDown={(e) => e.key === "Enter" && baslik.trim() && ekle()} placeholder={tumBuro ? "Görev yazın…" : bensem ? "Kendinize görev yazın…" : `${seciliAd} için görev yazın…`} className={`${alan} sm:min-w-0 sm:flex-1`} />
          <select value={yeniSinif} onChange={(e) => setYeniSinif(e.target.value)} aria-label="Sınıf" className={`${alan} sm:w-36`}>
            <option value="">Sınıfsız</option>
            {SINIFLAR.map((x) => (
              <option key={x.anahtar} value={x.anahtar}>
                {x.ad}
              </option>
            ))}
          </select>
          {tumBuro && (
            <select value={sorumlu} onChange={(e) => setSorumlu(e.target.value)} aria-label="Kime" className={`${alan} sm:w-56`}>
              {kisiler.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id === benimId ? `${c.adSoyad} (ben)` : c.adSoyad}
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={() => ekle()} disabled={bekliyor || !baslik.trim()} className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {(tumBuro ? sorumlu !== benimId : !bensem) ? "Ata" : "Ekle"}
          </button>
        </div>
        {hata && <p className="text-sm text-red-300">{hata}</p>}

      {tasnifSatiri}
      {gorunum !== "takvim" && (
        <div className="flex items-start gap-2">
          <span className="pt-1.5 text-xs text-white/45">Sıralama</span>
          <SiralamaAyari modu={siraModu} modSec={siraTercihi} kurallar={kurallar} kurallariYaz={kurallariYaz} siraSifirla={siraSifirla} />
        </div>
      )}
      {gorunum === "pano" && (
        <div className="flex flex-wrap items-center gap-1.5 max-md:hidden" role="group" aria-label="Gruplama">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-white/40">Kanban sütunları</span>
          {GRUPLAMALAR.map((g) => (
            <button key={g.k} type="button" onClick={() => setGruplama(g.k)} className={`rounded-full border px-3 py-1 text-sm font-medium ${gruplama === g.k ? "border-[var(--accent)] bg-[var(--accent)]/20 text-white" : "border-white/15 text-white/65 hover:bg-white/10"}`}>
              {g.ad}
            </button>
          ))}
        </div>
      )}
      {(gorunum === "liste" || gorunum === "takvim" || gruplama !== "durum") && filtreSatirlari}

      {gorunum === "takvim" && takvimGorunumu}
      {gorunum === "takvim" && (
        <p className="text-xs text-white/45">
          Takvimde duruşma, toplantı gibi kayıtlar kişiye atanmışsa burada da görünür; yeni takvim kaydı girmek için <Link href="/kokpit/takvim" className="text-[#8fd8ff] hover:underline">Büro Takvimi</Link> sayfasını kullanın.
        </p>
      )}

      {gorunum === "liste" && (
        <div className="flex flex-wrap items-center gap-1.5 max-md:hidden" role="group" aria-label="Gruplandır">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-white/40">Gruplandır</span>
          {([["yok", "Yok"], ["durum", "Duruma göre"], ["oncelik", "Önceliğe göre"], ["sinif", "Sınıfa göre"], ["tur", "Türe göre"], ["sorumlu", "Sorumluya göre"], ["vade", "Tarihe göre"]] as const).map(([k, ad]) => (
            <button key={k} type="button" onClick={() => { setListeGrup(k); setKatlanan([]); }} className={`rounded-full border px-3 py-1 text-sm font-medium ${listeGrup === k ? "border-[var(--accent)] bg-[var(--accent)]/20 text-white" : "border-white/15 text-white/65 hover:bg-white/10"}`}>
              {ad}
            </button>
          ))}
        </div>
      )}

      {gorunum === "liste" && listeGrup === "yok" && (
        <ul data-surukle-grup="duz" className="flex flex-col overflow-hidden rounded-xl border border-[var(--glass-cizgi)] bg-[var(--yuzey)]">
          {gorunen.length === 0 && <li className="px-1 py-6 text-center text-sm text-white/45">Bu görünümde görev yok.</li>}
          {gorunen.map((i) => (
            <Satir key={i.id} i={i} />
          ))}
        </ul>
      )}

      {gorunum === "liste" && listeGrup !== "yok" && (() => {
        const gecmisMi = (i: Is) => !!i.vade && i.durum !== "TAMAMLANDI" && i.vade < bugun;
        const gruplar: { k: string; ad: string; renk: string; uyar: (i: Is) => boolean }[] =
          listeGrup === "durum"
            ? DURUMLAR.map((d) => ({ k: d.anahtar, ad: d.ad, renk: d.renk, uyar: (i: Is) => i.durum === d.anahtar }))
            : listeGrup === "oncelik"
              ? [...ONCELIKLER.map((o) => ({ k: o.anahtar as string, ad: `Öncelik ${o.ad} · ${o.aciklama}`, renk: o.renk as string, uyar: (i: Is) => i.oncelik === o.anahtar })), { k: "YOK", ad: "Önceliksiz", renk: "#94a3b8", uyar: (i: Is) => !i.oncelik }]
            : listeGrup === "sinif"
              ? [...SINIFLAR.map((x) => ({ k: x.anahtar as string, ad: etiketAdi(`sinif:${x.anahtar}`, x.ad), renk: x.renk as string, uyar: (i: Is) => i.sinif === x.anahtar })), { k: "YOK", ad: etiketAdi("sinif:YOK", "Sınıfsız"), renk: "#94a3b8", uyar: (i: Is) => !i.sinif }]
              : listeGrup === "tur"
                ? TURLER.map((x) => ({ k: x.anahtar as string, ad: etiketAdi(`tur:${x.anahtar}`, x.kisa), renk: x.renk as string, uyar: (i: Is) => i.tur === x.anahtar }))
                : listeGrup === "sorumlu"
                  ? [...new Set(gorunen.map((i) => i.sorumluAd))].sort((a, b) => a.localeCompare(b, "tr")).map((ad) => ({ k: ad, ad: ad || "Sorumlusuz", renk: "#94a3b8", uyar: (i: Is) => i.sorumluAd === ad }))
                  : [
                      { k: "gecmis", ad: "Süresi geçmiş", renk: "#ef4444", uyar: gecmisMi },
                      { k: "bugun", ad: "Bugün", renk: "#f59e0b", uyar: (i: Is) => !gecmisMi(i) && i.vade === bugun },
                      { k: "ileri", ad: "İleri tarihli", renk: "#3b82f6", uyar: (i: Is) => !gecmisMi(i) && !!i.vade && i.vade > bugun },
                      { k: "tarihsiz", ad: "Tarihsiz", renk: "#94a3b8", uyar: (i: Is) => !i.vade },
                    ];
        return (
          <div className="flex flex-col gap-3">
            {gorunen.length === 0 && <p className="px-1 py-6 text-center text-sm text-white/45">Bu görünümde görev yok.</p>}
            {gruplar.map((g) => {
              const uyan = gorunen.filter(g.uyar);
              if (uyan.length === 0) return null;
              const kapali = katlanan.includes(g.k);
              return (
                <section key={g.k} className="overflow-hidden rounded-xl border border-[var(--glass-cizgi)] bg-[var(--yuzey)]">
                  <button type="button" aria-expanded={!kapali} onClick={() => setKatlanan((k) => (k.includes(g.k) ? k.filter((x) => x !== g.k) : [...k, g.k]))} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold hover:bg-white/5">
                    <span className="text-white/50">{kapali ? "▸" : "▾"}</span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.renk }} />
                    <span style={{ color: g.renk }}>{g.ad}</span>
                    <span className="text-white/45">{uyan.length}</span>
                  </button>
                  {!kapali && (
                    <ul data-surukle-grup={`liste-${g.k}`} className="flex flex-col border-t border-white/10">
                      {uyan.map((i) => (
                        <Satir key={i.id} i={i} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        );
      })()}

      {gorunum === "pano" && (() => {
        const durumdaMi = gruplama === "durum";
        const sutunlar: { k: string; ad: string; renk: string; uyar: (i: Is) => boolean }[] =
          gruplama === "sinif"
            ? [...SINIFLAR.map((x) => ({ k: x.anahtar as string, ad: x.ad as string, renk: x.renk as string, uyar: (i: Is) => i.sinif === x.anahtar })), { k: "YOK", ad: "Sınıfsız", renk: "#94a3b8", uyar: (i: Is) => !i.sinif }]
            : gruplama === "tur"
              ? TURLER.map((x) => ({ k: x.anahtar as string, ad: x.ad as string, renk: x.renk as string, uyar: (i: Is) => i.tur === x.anahtar }))
              : DURUMLAR.map((d) => ({ k: d.anahtar as string, ad: d.ad as string, renk: d.renk as string, uyar: (i: Is) => i.durum === d.anahtar }));
        const kartlar = (durumdaMi ? [...turdeki] : turdeki.filter((i) => tamamlananlar || i.durum !== "TAMAMLANDI")).sort(sirala_);
        return (
          <div className="grid gap-3 overflow-x-auto pb-2" style={{ gridTemplateColumns: `repeat(${sutunlar.length},minmax(220px,1fr))` }}>
            {sutunlar.map((d, di) => {
              const kolon = kartlar.filter(d.uyar);
              const sonraki = durumdaMi ? DURUMLAR[di + 1] : undefined;
              return (
                <div key={d.k} data-surukle-grup={d.k} className="rounded-xl bg-white/[0.04] p-2.5">
                  <h3 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold" style={{ color: d.renk }}>
                    {d.ad}
                    <span className="text-white/45">{kolon.length}</span>
                  </h3>
                  <div className="flex flex-col gap-2">
                    {kolon.map((i) => (
                      <div key={i.id} data-surukle-id={i.id} className={`rounded-xl border bg-[var(--background-2)] p-2.5 ${seciliId === i.id ? "border-[var(--accent)]" : "border-white/10"}`}>
                        {tutamak(i.id)}
                        <Link href={gorevHref(i.id)} scroll={false} className="block text-sm font-medium text-white hover:underline">
                          {i.baslik}
                        </Link>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {durumdaMi ? <TasnifRozetleri i={i} /> : <DurumRozeti i={i} />}
                        </div>
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-white/55">
                          <Avatar ad={i.sorumluAd} />
                          <span className="truncate">{i.sorumluAd}</span>
                          {i.maddeToplam > 0 && (
                            <span className="ml-1">
                              ☑ {i.maddeTamam}/{i.maddeToplam}
                            </span>
                          )}
                          {i.vade && (
                            <span className="ml-auto whitespace-nowrap" style={{ color: vadeRenk(i) }}>
                              {vadeYaz(i.vade)}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {i.durum !== "TAMAMLANDI" && <OdakDugmesi isId={i.id} odakta={odakIdleri.includes(i.id)} />}
                          {gruplama !== "sinif" && <SinifSecici i={i} />}
                        </div>
                        {gruplama === "sinif" && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {[...SINIFLAR.map((x) => ({ k: x.anahtar as string, ad: x.ad as string })), { k: "", ad: "Sınıfsız" }].filter((x) => x.k !== i.sinif).map((x) => (
                              <button key={x.k || "yok"} type="button" disabled={bekliyor} onClick={() => basla(async () => { await sinifDegistir(i.id, x.k); yonlendirici.refresh(); })} className="rounded-lg border border-white/12 px-2 py-1 text-xs text-white/65 hover:bg-white/10 disabled:opacity-40">
                                → {x.ad}
                              </button>
                            ))}
                          </div>
                        )}
                        {sonraki && (
                          <button type="button" disabled={bekliyor} onClick={() => basla(async () => { await durumDegistir(i.id, sonraki.anahtar); yonlendirici.refresh(); })} className="mt-2 w-full rounded-lg border border-white/12 py-1 text-xs text-white/65 hover:bg-white/10 disabled:opacity-40">
                            {sonraki.ad} →
                          </button>
                        )}
                      </div>
                    ))}
                    {kolon.length === 0 && <p className="px-1 py-3 text-center text-xs text-white/35">Boş</p>}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}
      </div>
    </div>
    </>
  );
}
