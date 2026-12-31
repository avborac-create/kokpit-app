"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { otopilotOnizle, otopilotTaslakAc, otopilotTaslakVazgec, otopilotUygula, type OnizlemeSonucu } from "@/modules/otopilot/lib/actions";
import { BelgeYolu } from "./belge-yolu";
import { KALEM_ETIKETI, VARSAYILAN_DAVA_KONUSU, type DosyaPlani, type KalemTuru } from "@/modules/otopilot/lib/tipler";

type Gorunum = "tablo" | "kartlar" | "havuz";
const GORUNUMLER: { k: Gorunum; ad: string }[] = [
  { k: "tablo", ad: "Tablo" },
  { k: "kartlar", ad: "Dava kartları" },
  { k: "havuz", ad: "Taslak havuzu" },
];
const GORUNUM_ANAHTARI = "otopilot-gorunum";
const GORUNUM_OLAYI = "otopilot-gorunum-degisti";
function gorunumAboneligi(cb: () => void) {
  window.addEventListener(GORUNUM_OLAYI, cb);
  return () => window.removeEventListener(GORUNUM_OLAYI, cb);
}
function gorunumuOku(): Gorunum {
  const k = window.localStorage.getItem(GORUNUM_ANAHTARI);
  return k === "kartlar" || k === "havuz" ? k : "tablo";
}

const tl = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

function kalemToplami(p: DosyaPlani, tur: KalemTuru): number {
  return p.kalemler.filter((k) => k.tur === tur && k.durum === "YENI").reduce((t, k) => t + k.tutar, 0);
}
function yeniKalemVarMi(p: DosyaPlani) {
  return p.kalemler.some((k) => k.durum === "YENI");
}
// İşlenebilir: dava kartı açılacak ya da mevcut kartta eksik kalem var
function islenebilirMi(p: DosyaPlani) {
  return (p.karar === "YENI") || (p.karar === "MEVCUT" && yeniKalemVarMi(p));
}

function Rozet({ p }: { p: DosyaPlani }) {
  const stil = "rounded-full px-2 py-0.5 text-xs";
  if (p.karar === "DAVA_DEGIL") return <span className={`${stil} bg-white/10 text-white/60`}>Dava değil</span>;
  if (p.karar === "EKSIK") return <span className={`${stil} bg-[rgba(242,184,75,0.15)] text-[#f2b84b]`}>Eksik → görev</span>;
  if (p.karar === "MEVCUT") return <span className={`${stil} bg-[rgba(95,211,141,0.12)] text-[#5fd38d]`}>{yeniKalemVarMi(p) ? "Kayıtlı · eksik kalem" : "Zaten işlenmiş"}</span>;
  return <span className={`${stil} bg-[rgba(10,132,255,0.18)] text-[#6db8ff]`}>Yeni dava</span>;
}

type Taslak = { id: string; ozet: string; dosyaAdi: string | null; kullaniciAdi: string; tarih: string };

export function OtopilotEkrani({ taslaklar }: { taslaklar: Taslak[] }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [sonuc, setSonuc] = useState<Extract<OnizlemeSonucu, { planlar: DosyaPlani[] }> | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [secili, setSecili] = useState<Set<string>>(new Set());
  // Görünüm tercihi bu cihazda hatırlanır; varsayılan Tablo.
  const gorunum = useSyncExternalStore(gorunumAboneligi, gorunumuOku, () => "tablo" as Gorunum);
  const [davaKonusu, setDavaKonusu] = useState(VARSAYILAN_DAVA_KONUSU);
  const [masrafYaz, setMasrafYaz] = useState(true);
  const [topluOnay, setTopluOnay] = useState(0);
  const [bitti, setBitti] = useState<{ ozet: string; ayrintilar: string[] } | null>(null);

  function gorunumSec(g: Gorunum) {
    window.localStorage.setItem(GORUNUM_ANAHTARI, g);
    window.dispatchEvent(new Event(GORUNUM_OLAYI));
  }

  const [belgeler, setBelgeler] = useState<{ no: number; dosya: File }[]>([]);
  const belgeNo = useRef(0);
  const belgeEkle = (dosyalar: File[]) => setBelgeler((l) => [...l, ...dosyalar.map((dosya) => ({ no: ++belgeNo.current, dosya }))]);

  // Tür seçtirilmez: Excel ise liste olarak denenir; tanınmazsa ve diğer her şey belge olarak okunur.
  function yukle(dosyalar: File[]) {
    if (dosyalar.length === 0) return;
    setHata(null);
    setBitti(null);
    setSonuc(null);
    setBelgeler([]);
    const excel = dosyalar.find((d) => /\.xlsx$/i.test(d.name));
    belgeEkle(dosyalar.filter((d) => d !== excel));
    if (!excel) return;
    const veri = new FormData();
    veri.set("excel", excel);
    basla(async () => {
      if (!goster(await otopilotOnizle(veri))) belgeEkle([excel]);
    });
  }

  function goster(s: OnizlemeSonucu) {
    if ("hata" in s) {
      setHata(s.hata);
      return false;
    }
    setSonuc(s);
    setSecili(new Set(s.planlar.filter(islenebilirMi).map((p) => p.dosya.anahtar)));
    return true;
  }
  const taslakAc = (id: string) => {
    setHata(null);
    setBitti(null);
    basla(async () => void goster(await otopilotTaslakAc(id)));
  };

  // Bildirimden gelindiğinde tek düğme yeter: en yeni onay bekleyen liste kendiliğinden açılır.
  const acildi = useRef(false);
  useEffect(() => {
    if (acildi.current || taslaklar.length === 0) return;
    acildi.current = true;
    queueMicrotask(() => taslakAc(taslaklar[0].id));
  });

  const planlar = useMemo(() => sonuc?.planlar ?? [], [sonuc]);
  const secilenPlanlar = useMemo(() => planlar.filter((p) => secili.has(p.dosya.anahtar)), [planlar, secili]);
  const toplamTutar = secilenPlanlar.reduce((t, p) => t + p.kalemler.filter((k) => k.durum === "YENI").reduce((a, k) => a + k.tutar, 0), 0);

  function degistir(anahtar: string) {
    setSecili((onceki) => {
      const y = new Set(onceki);
      if (y.has(anahtar)) y.delete(anahtar);
      else y.add(anahtar);
      return y;
    });
  }

  function onayla() {
    if (!sonuc) return;
    setHata(null);
    basla(async () => {
      const s = await otopilotUygula({
        dosyaAdi: sonuc.dosyaAdi,
        dosyalar: planlar.map((p) => p.dosya),
        secilenler: [...secili],
        ayarlar: { davaKonusu },
        masrafYaz,
        taslakId: sonuc.taslakId,
      });
      if ("hata" in s) {
        setHata(s.hata);
        return;
      }
      setBitti({ ozet: s.ozet, ayrintilar: s.ayrintilar });
      setSonuc(null);
      router.refresh();
    });
  }

  const secimKutusu = (p: DosyaPlani) =>
    islenebilirMi(p) || p.karar === "EKSIK" ? (
      <input type="checkbox" aria-label="Seç" checked={secili.has(p.dosya.anahtar)} onChange={() => degistir(p.dosya.anahtar)} className="h-4 w-4 accent-[#0a84ff]" />
    ) : null;

  const kalemHucresi = (p: DosyaPlani, tur: KalemTuru) => {
    const toplam = kalemToplami(p, tur);
    const islenmis = p.kalemler.some((k) => k.tur === tur && k.durum === "ZATEN_ISLENMIS");
    if (toplam === 0) return <span className="text-white/35">{islenmis ? "işlenmiş" : "—"}</span>;
    return tl(toplam);
  };

  return (
    <div>
      <div
        className="glass rounded-2xl p-4"
        onPaste={(e) => {
          yukle([...e.clipboardData.files]);
        }}
      >
        <label
          tabIndex={0}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            yukle([...e.dataTransfer.files]);
          }}
          className="block cursor-pointer rounded-xl border-2 border-dashed border-white/20 p-6 text-center text-sm text-white/60 hover:border-white/35"
        >
          <span className="block text-white/85">{bekliyor && !sonuc ? "Okunuyor…" : "Belgeleri buraya bırakın, yapıştırın ya da dokunup seçin"}</span>
          <span className="mt-1 block text-xs">PDF, görüntü, Word, UDF, Excel… Türünü siz seçmezsiniz.</span>
          <input
            type="file"
            multiple
            className="sr-only"
            onChange={(e) => {
              yukle([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>
        <p className="mt-2 text-xs text-white/45">Okuma adımında hiçbir şey kaydedilmez.</p>
      </div>

      {belgeler.length > 1 && (
        <div className="mt-3">
          <Dugme type="button" onClick={() => setTopluOnay((n) => n + 1)}>Tespit edilenlerin tümünü onayla</Dugme>
          <p className="mt-1 text-xs text-white/50">Tek dosya tespit edilen belgeler dosyanın evrakına eklenir; ödeme ekranlarında satırlar hazırlanır.</p>
        </div>
      )}
      {belgeler.map((b) => <BelgeYolu key={b.no} belge={b.dosya} topluOnay={topluOnay} />)}

      {taslaklar.length > 0 && (
        <div className="mt-3 glass rounded-2xl p-4 text-sm">
          <div className="mb-1 font-medium text-[#f2b84b]">Onayınızı bekleyen listeler</div>
          {taslaklar.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-1 text-white/80">
              <span>
                {t.ozet}
                <span className="text-xs text-white/50"> · {t.kullaniciAdi} · {new Date(t.tarih).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</span>
              </span>
              <span className="flex gap-2">
                <Dugme type="button" boyut="kompakt" disabled={bekliyor} onClick={() => taslakAc(t.id)}>Aç</Dugme>
                <Dugme
                  type="button"
                  boyut="kompakt"
                  varyant="ikincil"
                  disabled={bekliyor}
                  onClick={() =>
                    basla(async () => {
                      const s = await otopilotTaslakVazgec(t.id);
                      if (s.hata) setHata(s.hata);
                      if (sonuc?.taslakId === t.id) setSonuc(null);
                      router.refresh();
                    })
                  }
                >
                  Vazgeç
                </Dugme>
              </span>
            </div>
          ))}
        </div>
      )}
      {sonuc && <p className="mt-3 text-sm text-[#5fd38d]">Tanıdım: UYAP &quot;Ödeme İşlemlerim&quot; listesi.</p>}

      {hata && <p role="alert" className="mt-3 rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[#ff7a70]">{hata}</p>}

      {bitti && (
        <div className="mt-4 rounded-2xl glass p-4">
          <p className="font-medium text-[#5fd38d]">Tamamlandı: {bitti.ozet}</p>
          <ul className="mt-2 space-y-0.5 text-sm text-white/75">{bitti.ayrintilar.map((a, i) => <li key={i}>{a}</li>)}</ul>
          <p className="mt-2 text-xs text-white/50">Yanlışlık varsa aşağıdaki &quot;Önceki yüklemeler&quot; bölümünden partiyi geri alabilirsiniz.</p>
        </div>
      )}

      {sonuc && (
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Görünüm" className="inline-flex overflow-hidden rounded-full border border-white/15">
              {GORUNUMLER.map((g) => (
                <button key={g.k} role="tab" aria-selected={gorunum === g.k} onClick={() => gorunumSec(g.k)}
                  className={`px-3 py-1.5 text-sm ${gorunum === g.k ? "bg-[var(--accent)] text-white" : "text-white/70 hover:bg-white/10"}`}>
                  {g.ad}
                </button>
              ))}
            </div>
            <span className="text-xs text-white/50">{sonuc.dosyaAdi} · {planlar.length} dosya{sonuc.atlananSatir ? ` · ${sonuc.atlananSatir} satır okunamadı` : ""}</span>
          </div>

          {gorunum === "tablo" && (
            <div className="overflow-x-auto rounded-2xl glass">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="text-left text-xs text-white/50">
                  <tr><th className="p-2 w-8"></th><th className="p-2">Esas No</th><th className="p-2">Mahkeme</th><th className="p-2">Müvekkil (davacı)</th><th className="p-2 text-right">Harç</th><th className="p-2 text-right">Masraf</th><th className="p-2 text-right">Diğer</th><th className="p-2">Durum</th></tr>
                </thead>
                <tbody>
                  {planlar.map((p) => (
                    <tr key={p.dosya.anahtar} className="border-t border-white/10 align-top">
                      <td className="p-2">{secimKutusu(p)}</td>
                      <td className="p-2 whitespace-nowrap">{p.dosya.dosyaNo}</td>
                      <td className="p-2">{p.dosya.birim}</td>
                      <td className="p-2">{p.muvekkil ? <>{p.muvekkil.ad}<span className="ml-1 text-xs text-white/45">{p.muvekkil.durum === "YENI" ? "(yeni kayıt)" : p.muvekkil.durum === "MEVCUT" ? "(kayıtlı)" : ""}</span></> : <span className="text-white/45">—</span>}</td>
                      <td className="p-2 text-right whitespace-nowrap">{kalemHucresi(p, "HARC")}</td>
                      <td className="p-2 text-right whitespace-nowrap">{kalemHucresi(p, "MASRAF")}</td>
                      <td className="p-2 text-right whitespace-nowrap">{kalemHucresi(p, "DIGER")}</td>
                      <td className="p-2"><Rozet p={p} />{p.uyarilar.map((u, i) => <div key={i} className="mt-0.5 text-xs text-white/50">{u}</div>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {gorunum === "kartlar" && (
            <div className="grid gap-3 md:grid-cols-2">
              {planlar.map((p) => (
                <div key={p.dosya.anahtar} className="rounded-2xl glass p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div><div className="font-medium text-white">{p.dosya.dosyaNo}</div><div className="text-xs text-white/55">{p.dosya.birim}</div></div>
                    {secimKutusu(p)}
                  </div>
                  <div className="mt-2 text-sm text-white/80">Müvekkil: {p.muvekkil?.ad ?? "—"}</div>
                  {p.karsiTaraf && <div className="text-xs text-white/50">Karşı taraf: {p.karsiTaraf}</div>}
                  <ul className="mt-2 space-y-0.5 text-sm">
                    {p.kalemler.map((k, i) => (
                      <li key={i} className="flex justify-between"><span className="text-white/65">{KALEM_ETIKETI[k.tur]}{k.durum === "ZATEN_ISLENMIS" ? " (işlenmiş)" : ""}</span><span>{tl(k.tutar)}</span></li>
                    ))}
                  </ul>
                  <div className="mt-2"><Rozet p={p} />{p.uyarilar.map((u, i) => <div key={i} className="mt-0.5 text-xs text-white/50">{u}</div>)}</div>
                </div>
              ))}
            </div>
          )}

          {gorunum === "havuz" && (
            <div className="space-y-4">
              {([
                ["Onaya hazır", (p: DosyaPlani) => islenebilirMi(p)],
                ["Eksik: onaylarsanız göreve döner", (p: DosyaPlani) => p.karar === "EKSIK"],
                ["Zaten işlenmiş ya da dava değil", (p: DosyaPlani) => !islenebilirMi(p) && p.karar !== "EKSIK"],
              ] as [string, (p: DosyaPlani) => boolean][]).map(([baslik, sinama]) => {
                const grup = planlar.filter(sinama);
                if (grup.length === 0) return null;
                return (
                  <section key={baslik}>
                    <h3 className="mb-1 text-sm font-semibold text-white/80">{baslik} ({grup.length})</h3>
                    <ul className="divide-y divide-white/10 rounded-2xl glass">
                      {grup.map((p) => (
                        <li key={p.dosya.anahtar} className="flex items-center gap-3 px-3 py-2 text-sm">
                          {secimKutusu(p) ?? <span className="w-4" />}
                          <span className="whitespace-nowrap">{p.dosya.dosyaNo}</span>
                          <span className="flex-1 truncate text-white/60">{p.muvekkil?.ad ?? p.dosya.birim}</span>
                          <Rozet p={p} />
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}

          <div className="mt-4 rounded-2xl glass p-4">
            <label className="block text-sm text-white/80">
              Davanın konusu (seçili tüm davalara yazılır)
              <input value={davaKonusu} onChange={(e) => setDavaKonusu(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 text-sm text-white" />
            </label>
            <label className="mt-3 flex items-start gap-2 text-sm text-white/80">
              <input type="checkbox" checked={masrafYaz} onChange={(e) => setMasrafYaz(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0a84ff]" />
              <span>
                <b>Para çıkışlarını da yaz:</b> yeni harç/masraf kalemleri ({tl(toplamTutar)}) dosyaya masraf olarak girilir ve müvekkile yansıtılır.
                <span className="block text-xs text-white/50">İşareti kaldırırsanız yalnız müvekkil ve dava kartı açılır; liste, masraflar girilene kadar onay bekleyenlerde kalır.</span>
              </span>
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Dugme onClick={onayla} disabled={bekliyor || secili.size === 0 || !davaKonusu.trim()}>
                {bekliyor ? "Giriliyor…" : `Tümünü onayla ve gir (${secili.size} dosya${masrafYaz && toplamTutar > 0 ? `, ${tl(toplamTutar)} masraf` : ""})`}
              </Dugme>
              <Dugme varyant="ikincil" onClick={() => setSonuc(null)} disabled={bekliyor}>Vazgeç</Dugme>
              <span className="text-xs text-white/50">Aynı Excel&apos;i tekrar yüklemek çift kayıt açmaz.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
