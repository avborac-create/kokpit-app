"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  bolumEkle,
  bolumGeriAl,
  bolumKaydet,
  bolumleriSirala,
  bolumOzelYap,
  bolumSil,
  dokumanGetir,
  dokumanOlustur,
  dokumanlariListele,
  surumeDon,
  surumleriListele,
  surumOnizle,
  type BolumVeri,
  type DokumanOzeti,
  type SurumVeri,
} from "../lib/actions";
import { TanikSorulari, type TanikVeri } from "./tanik-sorulari";

type Gorunum = "sekme" | "kart";
const ONERILEN_BASLIKLAR = ["Tanık soruları", "Deliller", "Hukuki dayanak", "Savunma planı", "Yapılacaklar"];
const tarihSaat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" });
const girdiSinifi = "rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const dugme = "min-h-9 rounded-lg border border-white/15 bg-white/[0.07] px-3 text-sm text-white hover:bg-white/[0.12] disabled:opacity-40";
const simge = "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm text-white/65 hover:bg-white/10 hover:text-white";

// Duruşmaya hazırlık dokümanı: sabit başlıklar (Beyanlar, Gizli silahlar) + istenen kadar başlık.
// Görünüm (sekmeler / kartlar) kullanıcıya bırakılmıştır. Her değişiklik otomatik kaydedilir, sürümleri saklanır.
export function DurusmaDokumaniPaneli({ dosyaId, durusmaTarihi }: { dosyaId: string; durusmaTarihi?: string | null }) {
  const [dokumanlar, setDokumanlar] = useState<DokumanOzeti[] | null>(null);
  const [aktifId, setAktifId] = useState<string | null>(null);
  const [bolumler, setBolumler] = useState<BolumVeri[]>([]);
  const [silinenler, setSilinenler] = useState<{ id: string; ad: string }[]>([]);
  const [gorunum, setGorunum] = useState<Gorunum>("sekme");
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [kapali, setKapali] = useState<Set<string>>(new Set());
  const [sakla, setSakla] = useState<Set<string>>(new Set());
  const [durum, setDurum] = useState("");
  const [hata, setHata] = useState("");
  const [geriAl, setGeriAl] = useState<{ mesaj: string; fn: () => void } | null>(null);
  const [yeniAcik, setYeniAcik] = useState(false);
  const [surumPenceresi, setSurumPenceresi] = useState<{ bolum: BolumVeri; liste: SurumVeri[]; onizleme: string | null } | null>(null);
  const [yenileSayac, setYenileSayac] = useState<Record<string, number>>({});
  // Cikti penceresi: hangi basliklar PDF/Word'e girsin (ozel basliklar varsayilan olarak disarida).
  const [cikti, setCikti] = useState<Set<string> | null>(null);

  // Yazilan metin senkron tutulur; kayit 1 sn sessizlikten sonra arka planda gider.
  const htmlHaritasi = useRef(new Map<string, string>());
  const zamanlayicilar = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const bekleyen = useRef(new Set<string>());
  // Tanik sorulari (JSON veri) icin ayni mantik: son hal haritada, kayit 1 sn sessizlikten sonra.
  const veriBekleyen = useRef(new Map<string, TanikVeri>());
  const veriZamanlayicilar = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const hataYaz = (e: unknown) => setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");

  const dokumanAc = useCallback(async (id: string) => {
    setAktifId(id);
    setHata("");
    try {
      const s = await dokumanGetir(id);
      htmlHaritasi.current = new Map(s.bolumler.map((b) => [b.id, b.html]));
      setBolumler(s.bolumler);
      setSilinenler(s.silinenler);
      setSeciliId((o) => (o && s.bolumler.some((b) => b.id === o) ? o : (s.bolumler[0]?.id ?? null)));
    } catch (e) {
      hataYaz(e);
    }
  }, []);

  useEffect(() => {
    try {
      const g = localStorage.getItem("durusma-dokumani-gorunum");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayici deposundan sayfa acilinca bir kez okunur
      if (g === "sekme" || g === "kart") setGorunum(g);
    } catch {}
    dokumanlariListele(dosyaId)
      .then((l) => {
        setDokumanlar(l);
        if (l[0]) void dokumanAc(l[0].id);
        else setYeniAcik(true);
      })
      .catch((e) => {
        setDokumanlar([]);
        hataYaz(e);
      });
  }, [dosyaId, dokumanAc]);

  function gorunumDegistir(g: Gorunum) {
    setGorunum(g);
    try {
      localStorage.setItem("durusma-dokumani-gorunum", g);
    } catch {}
  }

  function bekleyenleriKaydet(id: string) {
    if (!bekleyen.current.has(id)) return;
    bekleyen.current.delete(id);
    const html = htmlHaritasi.current.get(id) ?? "";
    setDurum("Kaydediliyor…");
    setBolumler((l) => l.map((x) => (x.id === id ? { ...x, html } : x)));
    bolumKaydet(id, { html })
      .then(() => setDurum(`Kaydedildi ${tarihSaat.format(new Date())}`))
      .catch((e) => {
        bekleyen.current.add(id);
        setDurum("");
        hataYaz(e);
      });
  }

  function yazildi(id: string, html: string) {
    htmlHaritasi.current.set(id, html);
    bekleyen.current.add(id);
    setDurum("Yazılıyor…");
    const eski = zamanlayicilar.current.get(id);
    if (eski) clearTimeout(eski);
    zamanlayicilar.current.set(id, setTimeout(() => bekleyenleriKaydet(id), 1000));
  }

  function veriKaydet(id: string) {
    const v = veriBekleyen.current.get(id);
    if (!v) return;
    veriBekleyen.current.delete(id);
    setDurum("Kaydediliyor…");
    bolumKaydet(id, { veri: v })
      .then(() => setDurum(`Kaydedildi ${tarihSaat.format(new Date())}`))
      .catch((e) => {
        if (!veriBekleyen.current.has(id)) veriBekleyen.current.set(id, v);
        setDurum("");
        hataYaz(e);
      });
  }

  function veriYazildi(id: string, v: TanikVeri) {
    setBolumler((l) => l.map((x) => (x.id === id ? { ...x, veri: v } : x)));
    veriBekleyen.current.set(id, v);
    setDurum("Yazılıyor…");
    const eski = veriZamanlayicilar.current.get(id);
    if (eski) clearTimeout(eski);
    veriZamanlayicilar.current.set(id, setTimeout(() => veriKaydet(id), 1000));
  }

  // Sayfadan ayrilirken bekleyen yazilar kaybolmasin.
  useEffect(() => {
    const zamanlayici = zamanlayicilar.current;
    const bek = bekleyen.current;
    const harita = htmlHaritasi.current;
    const vZaman = veriZamanlayicilar.current;
    const vBek = veriBekleyen.current;
    return () => {
      zamanlayici.forEach((t) => clearTimeout(t));
      vZaman.forEach((t) => clearTimeout(t));
      bek.forEach((id) => void bolumKaydet(id, { html: harita.get(id) ?? "" }));
      vBek.forEach((v, id) => void bolumKaydet(id, { veri: v }));
    };
  }, []);

  function tumunuKaydet() {
    [...bekleyen.current].forEach(bekleyenleriKaydet);
    [...veriBekleyen.current.keys()].forEach(veriKaydet);
  }

  async function yeniDokuman(baslik: string, tarih: string, kopya: boolean) {
    try {
      const id = await dokumanOlustur(dosyaId, baslik, tarih || null, kopya ? (aktifId ?? undefined) : undefined);
      const l = await dokumanlariListele(dosyaId);
      setDokumanlar(l);
      setYeniAcik(false);
      await dokumanAc(id);
    } catch (e) {
      hataYaz(e);
    }
  }

  async function baslikEkle(ad: string, tur: "SERBEST" | "TANIK" = "SERBEST") {
    if (!aktifId) return;
    try {
      const b = await bolumEkle(aktifId, ad, tur);
      htmlHaritasi.current.set(b.id, b.html);
      setBolumler((l) => [...l, b]);
      setSeciliId(b.id);
      setKapali((k) => {
        const y = new Set(k);
        y.delete(b.id);
        return y;
      });
    } catch (e) {
      hataYaz(e);
    }
  }

  function adDegistir(b: BolumVeri, ad: string) {
    const temiz = ad.trim();
    if (!temiz || temiz === b.ad) return;
    setBolumler((l) => l.map((x) => (x.id === b.id ? { ...x, ad: temiz } : x)));
    bolumKaydet(b.id, { ad: temiz }).catch(hataYaz);
  }

  function sirala(idler: string[]) {
    setBolumler((l) => idler.map((id) => l.find((b) => b.id === id)).filter((b): b is BolumVeri => !!b));
    if (aktifId) bolumleriSirala(aktifId, idler).catch(hataYaz);
  }

  function tasi(id: string, yon: -1 | 1) {
    const idler = bolumler.map((b) => b.id);
    const i = idler.indexOf(id);
    const j = i + yon;
    if (i < 0 || j < 0 || j >= idler.length) return;
    [idler[i], idler[j]] = [idler[j], idler[i]];
    sirala(idler);
  }

  function ozelDegistir(b: BolumVeri) {
    const yeni = !b.ozel;
    setBolumler((l) => l.map((x) => (x.id === b.id ? { ...x, ozel: yeni } : x)));
    bolumOzelYap(b.id, yeni).catch((e) => {
      setBolumler((l) => l.map((x) => (x.id === b.id ? { ...x, ozel: b.ozel } : x)));
      hataYaz(e);
    });
  }

  function sil(b: BolumVeri) {
    bekleyenleriKaydet(b.id);
    veriKaydet(b.id);
    bolumSil(b.id)
      .then(() => {
        setBolumler((l) => l.filter((x) => x.id !== b.id));
        setSilinenler((s) => [{ id: b.id, ad: b.ad }, ...s]);
        setSeciliId((o) => (o === b.id ? (bolumler.find((x) => x.id !== b.id)?.id ?? null) : o));
        setGeriAl({ mesaj: `“${b.ad}” silindi`, fn: () => void geriGetir(b.id) });
        setTimeout(() => setGeriAl(null), 8000);
      })
      .catch(hataYaz);
  }

  async function geriGetir(id: string) {
    try {
      const b = await bolumGeriAl(id);
      htmlHaritasi.current.set(b.id, b.html);
      setBolumler((l) => [...l, b]);
      setSilinenler((s) => s.filter((x) => x.id !== id));
      setSeciliId(b.id);
      setGeriAl(null);
    } catch (e) {
      hataYaz(e);
    }
  }

  async function surumleriAc(b: BolumVeri) {
    bekleyenleriKaydet(b.id);
    veriKaydet(b.id);
    try {
      setSurumPenceresi({ bolum: b, liste: await surumleriListele(b.id), onizleme: null });
    } catch (e) {
      hataYaz(e);
    }
  }

  async function surumeDonus(surumId: string) {
    try {
      const b = await surumeDon(surumId);
      htmlHaritasi.current.set(b.id, b.html);
      setBolumler((l) => l.map((x) => (x.id === b.id ? b : x)));
      setYenileSayac((s) => ({ ...s, [b.id]: (s[b.id] ?? 0) + 1 }));
      setSurumPenceresi(null);
      setDurum("Önceki sürüme dönüldü (geri dönmek için Sürümler'e bakın)");
    } catch (e) {
      hataYaz(e);
    }
  }

  function bicim(komut: string) {
    document.execCommand(komut);
  }

  if (dokumanlar === null) return <p className="p-4 text-sm text-white/50">Doküman yükleniyor…</p>;

  const aktif = dokumanlar.find((d) => d.id === aktifId) ?? null;
  const secili = bolumler.find((b) => b.id === seciliId) ?? bolumler[0] ?? null;

  /* eslint-disable react-hooks/refs -- yalniz olay isleyicileri ref okur; render sirasinda cagrilmaz */
  const bolumGovdesi = (b: BolumVeri) => (
    <BolumAlani
      key={`${b.id}:${yenileSayac[b.id] ?? 0}`}
      bolum={b}
      ilkHtml={b.html}
      ilkVeri={b.veri}
      onVeri={(v) => veriYazildi(b.id, v)}
      bulanik={sakla.has(b.id)}
      onYazildi={(h) => yazildi(b.id, h)}
      onOdak={() => {}}
      onAyril={() => bekleyenleriKaydet(b.id)}
      onAd={(ad) => adDegistir(b, ad)}
      onOzel={() => ozelDegistir(b)}
      onSakla={() => setSakla((s) => { const y = new Set(s); if (y.has(b.id)) y.delete(b.id); else y.add(b.id); return y; })}
      onSurum={() => void surumleriAc(b)}
      onSil={() => sil(b)}
    />
  );
  /* eslint-enable react-hooks/refs */

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {aktif && (
          <select value={aktifId ?? ""} onChange={(e) => { tumunuKaydet(); void dokumanAc(e.target.value); }} className={`${girdiSinifi} min-w-0 max-w-[60%]`} aria-label="Doküman">
            {dokumanlar.map((d) => (
              <option key={d.id} value={d.id}>{d.baslik}</option>
            ))}
          </select>
        )}
        <button type="button" className={dugme} onClick={() => setYeniAcik((a) => !a)}>
          {yeniAcik ? "Vazgeç" : "+ Yeni duruşma dokümanı"}
        </button>
        {aktif && (
          <button type="button" className={dugme} onClick={() => { tumunuKaydet(); setCikti(new Set(bolumler.filter((b) => !b.ozel).map((b) => b.id))); }}>
            ⬇ Çıktı al
          </button>
        )}
        {aktif && (
          <div className="ml-auto flex overflow-hidden rounded-lg border border-white/15" role="group" aria-label="Görünüm">
            {(["sekme", "kart"] as const).map((g) => (
              <button key={g} type="button" onClick={() => gorunumDegistir(g)} className={`min-h-9 px-3 text-sm ${gorunum === g ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "text-white/60 hover:bg-white/[0.06]"}`}>
                {g === "sekme" ? "▭ Sekmeler" : "☰ Kartlar"}
              </button>
            ))}
          </div>
        )}
      </div>

      {yeniAcik && <YeniDokumanFormu varsayilanTarih={durusmaTarihi ?? ""} kopyalanabilir={!!aktif} onOlustur={yeniDokuman} />}

      {aktif && (
        <>
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[rgba(24,28,36,0.96)] p-1.5 backdrop-blur" onMouseDown={(e) => e.preventDefault()}>
            <button type="button" className={simge} onClick={() => bicim("bold")} aria-label="Kalın"><b>K</b></button>
            <button type="button" className={simge} onClick={() => bicim("italic")} aria-label="İtalik"><i>İ</i></button>
            <button type="button" className={simge} onClick={() => bicim("underline")} aria-label="Altı çizili"><u>A</u></button>
            <button type="button" className={simge} onClick={() => bicim("insertUnorderedList")}>• Liste</button>
            <button type="button" className={simge} onClick={() => bicim("insertOrderedList")}>1. Liste</button>
            <button type="button" className={simge} onClick={() => document.execCommand("hiliteColor", false, "#7a6a1f")} aria-label="Vurgula">🖍</button>
            <button type="button" className={simge} onClick={() => document.execCommand("insertText", false, "☐ ")}>☐ Görev</button>
            <span className="ml-auto text-xs text-white/45" role="status">{durum}</span>
          </div>

          {gorunum === "sekme" ? (
            <>
              <SekmeCubugu bolumler={bolumler} seciliId={secili?.id ?? null} onSec={(id) => { tumunuKaydet(); setSeciliId(id); }} onSirala={sirala} onEkle={baslikEkle} />
              {secili && bolumGovdesi(secili)}
            </>
          ) : (
            <div className="flex flex-col gap-2">
              {bolumler.map((b, i) => {
                const k = kapali.has(b.id);
                return (
                  <section key={b.id} className="rounded-2xl border border-white/10 bg-white/[0.03]">
                    <div className="flex items-center gap-1 px-3 py-2">
                      <button type="button" aria-expanded={!k} onClick={() => setKapali((s) => { const y = new Set(s); if (y.has(b.id)) y.delete(b.id); else y.add(b.id); return y; })} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium text-white">
                        <span className="text-[#6db8ff]">{k ? "▸" : "▾"}</span>
                        <span className="truncate">{b.ozel ? "🔒 " : ""}{b.ad}</span>
                      </button>
                      <button type="button" className={simge} disabled={i === 0} onClick={() => tasi(b.id, -1)} aria-label="Yukarı">↑</button>
                      <button type="button" className={simge} disabled={i === bolumler.length - 1} onClick={() => tasi(b.id, 1)} aria-label="Aşağı">↓</button>
                    </div>
                    {!k && <div className="px-3 pb-3">{bolumGovdesi(b)}</div>}
                  </section>
                );
              })}
              <BaslikEkle onEkle={baslikEkle} />
            </div>
          )}

          {silinenler.length > 0 && (
            <details className="text-xs text-white/50">
              <summary className="cursor-pointer py-1">Silinen başlıklar ({silinenler.length})</summary>
              <ul className="mt-1 flex flex-col gap-1">
                {silinenler.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <span className="truncate">{s.ad}</span>
                    <button type="button" className="text-[#6db8ff] hover:underline" onClick={() => void geriGetir(s.id)}>Geri getir</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      {hata && <p className="text-xs text-red-300">{hata}</p>}
      {geriAl && (
        <div className="fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-[rgba(28,28,34,0.95)] px-4 py-2 text-sm text-white shadow-2xl">
          {geriAl.mesaj}
          <button type="button" className="font-semibold text-[#6db8ff]" onClick={geriAl.fn}>Geri al</button>
        </div>
      )}

      {cikti && aktif && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && setCikti(null)}>
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[var(--background-2)] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="min-w-0 truncate text-sm font-semibold text-white">Çıktı al · {aktif.baslik}</h3>
              <button type="button" className={simge} onClick={() => setCikti(null)} aria-label="Kapat">✕</button>
            </div>
            <p className="mb-2 text-xs text-white/55">Çıktıya girecek başlıkları seçin. 🔒 özel başlıklar yalnız size görünür; seçmezseniz çıktıda yer almaz.</p>
            <ul className="mb-3 flex flex-col gap-1">
              {bolumler.map((b) => (
                <li key={b.id}>
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg bg-white/[0.04] px-3 text-sm text-white/85">
                    <input
                      type="checkbox"
                      checked={cikti.has(b.id)}
                      onChange={() => setCikti((o) => { const y = new Set(o); if (y.has(b.id)) y.delete(b.id); else y.add(b.id); return y; })}
                    />
                    <span className="min-w-0 flex-1 truncate">{b.ozel ? "🔒 " : ""}{b.ad}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              {(["pdf", "docx"] as const).map((bc) => {
                const bos = cikti.size === 0;
                const href = `/api/durusma-dokumani/${aktif.id}/cikti?bicim=${bc}&bolumler=${[...cikti].join(",")}`;
                return (
                  <a
                    key={bc}
                    href={bos ? undefined : href}
                    target={bc === "pdf" ? "_blank" : undefined}
                    rel="noreferrer"
                    aria-disabled={bos}
                    className={`${dugme} flex flex-1 items-center justify-center font-medium ${bos ? "pointer-events-none opacity-40" : ""}`}
                  >
                    {bc === "pdf" ? "PDF indir" : "Word indir"}
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {surumPenceresi && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && setSurumPenceresi(null)}>
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[var(--background-2)] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Sürümler · {surumPenceresi.bolum.ad}</h3>
              <button type="button" className={simge} onClick={() => setSurumPenceresi(null)} aria-label="Kapat">✕</button>
            </div>
            {surumPenceresi.liste.length === 0 ? (
              <p className="text-sm text-white/50">Henüz kayıtlı eski sürüm yok. Düzenledikçe sürümler birikir.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {surumPenceresi.liste.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-sm text-white/80">
                    <span className="flex-1">{tarihSaat.format(new Date(s.tarih))} · {s.kim}</span>
                    <button type="button" className="text-[#6db8ff] hover:underline" onClick={() => void surumOnizle(s.id).then((r) => setSurumPenceresi((p) => (p ? { ...p, onizleme: r.html } : p))).catch(hataYaz)}>Göster</button>
                    <button type="button" className="text-[#f0b35a] hover:underline" onClick={() => void surumeDonus(s.id)}>Bu sürüme dön</button>
                  </li>
                ))}
              </ul>
            )}
            {surumPenceresi.onizleme !== null && (
              <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.04] p-3 text-sm text-white/85" dangerouslySetInnerHTML={{ __html: surumPenceresi.onizleme || "<i>(boş)</i>" }} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function BolumAlani({
  bolum,
  ilkHtml,
  ilkVeri,
  onVeri,
  bulanik,
  onYazildi,
  onAyril,
  onAd,
  onOzel,
  onSakla,
  onSurum,
  onSil,
}: {
  bolum: BolumVeri;
  ilkHtml: string;
  ilkVeri: unknown;
  onVeri: (v: TanikVeri) => void;
  bulanik: boolean;
  onYazildi: (html: string) => void;
  onOdak: () => void;
  onAyril: () => void;
  onAd: (ad: string) => void;
  onOzel: () => void;
  onSakla: () => void;
  onSurum: () => void;
  onSil: () => void;
}) {
  const [ilk] = useState(ilkHtml); // yalniz ilk yuklemede; sonra tarayici duzenler (imlec sicramasin)
  const gizliSilah = bolum.sabitTur === "GIZLI_SILAHLAR";
  return (
    <div className={gizliSilah ? "rounded-2xl border border-[#e5373d]/30 p-2" : ""}>
      <div className="mb-1 flex flex-wrap items-center gap-1">
        {bolum.sabitTur ? (
          <h4 className="mr-1 text-base font-semibold text-white">{gizliSilah ? "🔒 " : ""}{bolum.ad} <span className="ml-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-normal text-white/55">sabit</span></h4>
        ) : (
          <input defaultValue={bolum.ad} onBlur={(e) => onAd(e.target.value)} maxLength={80} aria-label="Başlık adı" className={`${girdiSinifi} mr-1 min-w-0 flex-1 text-base font-semibold`} />
        )}
        <span className="ml-auto flex items-center">
          {(bolum.ozel || gizliSilah) && (
            <button type="button" className={simge} onClick={onSakla} title="Bulanıklaştır / göster">{bulanik ? "👁 Göster" : "🙈 Sakla"}</button>
          )}
          {!gizliSilah && (
            <button type="button" className={`${simge} ${bolum.ozel ? "text-[#f0b35a]" : ""}`} onClick={onOzel} title={bolum.ozel ? "Yalnız ben görüyorum (herkese aç)" : "Yalnız ben göreyim"}>
              {bolum.ozel ? "🔒 Yalnız ben" : "🔓 Herkese açık"}
            </button>
          )}
          <button type="button" className={simge} onClick={onSurum} title="Sürümler">🕘</button>
          {!bolum.sabitTur && (
            <button type="button" className={simge} onClick={onSil} title="Sil (geri alınabilir)">🗑</button>
          )}
        </span>
      </div>
      {bolum.tur === "TANIK" ? (
        <TanikSorulari ilkVeri={ilkVeri} bulanik={bulanik} onVeri={onVeri} />
      ) : (
      <div
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => onYazildi((e.currentTarget as HTMLDivElement).innerHTML)}
        onBlur={onAyril}
        dangerouslySetInnerHTML={{ __html: ilk }}
        className={`min-h-40 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[15px] leading-relaxed text-white/90 outline-none focus:border-[var(--accent)] [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc ${bulanik ? "pointer-events-none select-none blur-md" : ""}`}
        aria-label={bolum.ad}
      />
      )}
    </div>
  );
}

// Sekmeler: tutamaktan (⠿) sürükle-bırak ile sola/sağa yer değiştirir (fare, kalem ve dokunma).
function SekmeCubugu({ bolumler, seciliId, onSec, onSirala, onEkle }: { bolumler: BolumVeri[]; seciliId: string | null; onSec: (id: string) => void; onSirala: (idler: string[]) => void; onEkle: (ad: string, tur?: "SERBEST" | "TANIK") => void }) {
  const [gecici, setGecici] = useState<string[] | null>(null);
  const sekmeler = useRef(new Map<string, HTMLDivElement>());
  const [suruklenen, setSuruklenen] = useState<string | null>(null);
  const siraliBolumler = gecici ? gecici.map((id) => bolumler.find((b) => b.id === id)).filter((b): b is BolumVeri => !!b) : bolumler;

  function hareket(x: number) {
    const id = suruklenen;
    if (!id) return;
    const digerleri = (gecici ?? bolumler.map((b) => b.id)).filter((i) => i !== id);
    let hedef = 0;
    for (const d of digerleri) {
      const r = sekmeler.current.get(d)?.getBoundingClientRect();
      if (r && x > r.left + r.width / 2) hedef++;
    }
    const yeni = [...digerleri.slice(0, hedef), id, ...digerleri.slice(hedef)];
    if (!gecici || yeni.join() !== gecici.join()) setGecici(yeni);
  }

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist">
      {siraliBolumler.map((b) => (
        <div
          key={b.id}
          ref={(el) => {
            if (el) sekmeler.current.set(b.id, el);
            else sekmeler.current.delete(b.id);
          }}
          className={`flex shrink-0 items-center rounded-full border ${b.id === seciliId ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white" : "border-white/15 text-white/65"} ${suruklenen === b.id ? "opacity-70 ring-2 ring-[var(--accent)]" : ""}`}
        >
          <span
            className="flex h-10 w-7 cursor-grab touch-none items-center justify-center pl-1 text-white/40"
            onPointerDown={(e) => {
              setSuruklenen(b.id);
              e.currentTarget.setPointerCapture(e.pointerId);
              setGecici(bolumler.map((x) => x.id));
            }}
            onPointerMove={(e) => hareket(e.clientX)}
            onPointerUp={() => {
              const yeni = gecici;
              setSuruklenen(null);
              setGecici(null);
              if (yeni && yeni.join() !== bolumler.map((x) => x.id).join()) onSirala(yeni);
            }}
            aria-label={`${b.ad} sekmesini taşı`}
            title="Sürükleyip taşı"
          >
            ⠿
          </span>
          <button type="button" role="tab" aria-selected={b.id === seciliId} onClick={() => onSec(b.id)} className="min-h-10 whitespace-nowrap pr-3.5 text-sm">
            {b.ozel ? "🔒 " : ""}{b.ad}
          </button>
        </div>
      ))}
      <SekmeEkle onEkle={onEkle} />
    </div>
  );
}

function SekmeEkle({ onEkle }: { onEkle: (ad: string, tur?: "SERBEST" | "TANIK") => void }) {
  return <BaslikEkle onEkle={onEkle} kompakt />;
}

function BaslikEkle({ onEkle, kompakt = false }: { onEkle: (ad: string, tur?: "SERBEST" | "TANIK") => void; kompakt?: boolean }) {
  const [acik, setAcik] = useState(false);
  const [ad, setAd] = useState("");
  const ekle = (a: string, tur: "SERBEST" | "TANIK" = "SERBEST") => {
    const t = a.trim();
    if (!t) return;
    onEkle(t, tur);
    setAd("");
    setAcik(false);
  };
  if (!acik)
    return (
      <button type="button" onClick={() => setAcik(true)} className={`${kompakt ? "shrink-0 rounded-full border border-white/15 px-3.5" : "w-full rounded-2xl border border-dashed border-white/20 px-3"} min-h-10 text-sm text-[#6db8ff] hover:bg-white/[0.06]`}>
        ＋ Başlık ekle
      </button>
    );
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${kompakt ? "shrink-0" : "rounded-2xl border border-white/10 p-2"}`}>
      <input autoFocus value={ad} onChange={(e) => setAd(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") ekle(ad); if (e.key === "Escape") setAcik(false); }} placeholder="Başlık adı" className={`${girdiSinifi} w-40`} />
      <button type="button" className={dugme} onClick={() => ekle(ad)}>Ekle</button>
      {ONERILEN_BASLIKLAR.map((o) => (
        <button key={o} type="button" onClick={() => ekle(o, o === "Tanık soruları" ? "TANIK" : "SERBEST")} className="min-h-9 rounded-full border border-white/15 px-3 text-xs text-white/70 hover:bg-white/10">{o}</button>
      ))}
      <button type="button" className={simge} onClick={() => setAcik(false)} aria-label="Vazgeç">✕</button>
    </div>
  );
}

function YeniDokumanFormu({ varsayilanTarih, kopyalanabilir, onOlustur }: { varsayilanTarih: string; kopyalanabilir: boolean; onOlustur: (baslik: string, tarih: string, kopya: boolean) => void }) {
  const [tarih, setTarih] = useState(varsayilanTarih ? varsayilanTarih.slice(0, 10) : "");
  const [baslik, setBaslik] = useState("");
  const [kopya, setKopya] = useState(false);
  const otomatik = tarih ? `Duruşma ${tarih.split("-").reverse().join(".")}` : "Duruşma dokümanı";
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <label className="text-xs text-white/55">
        Duruşma tarihi
        <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} className={`${girdiSinifi} mt-1 block [color-scheme:dark]`} />
      </label>
      <label className="min-w-40 flex-1 text-xs text-white/55">
        Doküman adı
        <input value={baslik} onChange={(e) => setBaslik(e.target.value)} placeholder={otomatik} className={`${girdiSinifi} mt-1 block w-full`} />
      </label>
      {kopyalanabilir && (
        <label className="flex min-h-9 items-center gap-2 text-sm text-white/75">
          <input type="checkbox" checked={kopya} onChange={(e) => setKopya(e.target.checked)} className="h-4 w-4" /> Açık dokümandan kopyala
        </label>
      )}
      <button type="button" className={`${dugme} bg-[var(--accent)]`} onClick={() => onOlustur(baslik || otomatik, tarih, kopya)}>Oluştur</button>
    </div>
  );
}
