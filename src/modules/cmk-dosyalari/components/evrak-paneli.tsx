"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Dugme } from "@/core/ui/button";
import { Girdi } from "@/core/ui/form";
import { evrakiPaylas } from "@/modules/cmk-dosyalari/lib/paylas";
import { PdfGoruntuleyici } from "@/modules/cmk-dosyalari/components/pdf-goruntuleyici";
import { BelgeTarayici } from "@/modules/cmk-dosyalari/components/belge-tarayici";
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
export function EvrakPaneli({ dosyaId, evraklar, hedef = "cmk" }: { dosyaId: string; evraklar: EvrakKaydi[]; hedef?: EvrakHedefi }) {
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
      />
    </div>
  );
}

type Siralama = "tarih" | "tur";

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

function EvrakAlani({ dosyaId, evraklar, ozel, hedef }: { dosyaId: string; evraklar: EvrakKaydi[]; ozel: boolean; hedef: EvrakHedefi }) {
  const KLASOR_SIRASI = HEDEF_KLASORLERI[hedef];
  const [gorunum, setGorunum] = useState<"klasor" | "tarih">("klasor");
  const [siralama, setSiralama] = useState<Siralama>("tur");
  const [artan, setArtan] = useState(true);
  const [arama, setArama] = useState("");
  const [seciliId, setSeciliId] = useState<string | null>(() => {
    const sirali = [...evraklar].sort((a, b) => evrakSirala(a, b, "tur", true, KLASOR_SIRASI));
    return sirali[0]?.id ?? null;
  });
  const [kapaliKlasorler, setKapaliKlasorler] = useState<Set<string>>(new Set());
  const [yonetimAcik, setYonetimAcik] = useState(false);
  const [ekleriDahilEt, setEkleriDahilEt] = useState(true);
  const listeRef = useRef<HTMLDivElement>(null);
  const onizlemeRef = useRef<HTMLDivElement>(null);
  const ekSayisi = evraklar.filter((e) => ekMi(e.ad)).length;

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase("tr");
    return q ? evraklar.filter((e) => `${e.ad} ${e.klasor}`.toLocaleLowerCase("tr").includes(q)) : evraklar;
  }, [evraklar, arama]);

  const gruplar = useMemo(() => {
    const harita = new Map<string, EvrakKaydi[]>();
    for (const e of filtreli) harita.set(e.klasor, [...(harita.get(e.klasor) ?? []), e]);
    const listeler = [...harita.entries()].map(([klasor, liste]) => [klasor, agacSirala([...liste].sort((x, y) => evrakSirala(x, y, siralama, artan, KLASOR_SIRASI)))] as const);
    // "Tur" sirasinda klasorler sabit tur sirasiyla; "Tarih" sirasinda en erken/gec tarihli evrakin klasoru once gelir.
    return listeler.sort(([ka, la], [kb, lb]) =>
      siralama === "tur"
        ? turSirasi(ka, KLASOR_SIRASI) - turSirasi(kb, KLASOR_SIRASI) || ka.localeCompare(kb, "tr")
        : yalnizTarih(la[0], lb[0], artan) || turSirasi(ka, KLASOR_SIRASI) - turSirasi(kb, KLASOR_SIRASI),
    );
  }, [filtreli, siralama, artan, KLASOR_SIRASI]);

  const duzListe = useMemo(() => agacSirala([...filtreli].sort((x, y) => evrakSirala(x, y, siralama, artan, KLASOR_SIRASI))), [filtreli, siralama, artan, KLASOR_SIRASI]);
  const secili = evraklar.find((e) => e.id === seciliId) ?? null;
  const klasorler = [...new Set(evraklar.map((e) => e.klasor).concat(KLASOR_SIRASI))];

  // Ileri/geri gezinti listede gorunen sirayi izler (klasorlu ya da tek liste; ek filtresi uygulanir).
  // "Ekleri dahil et" kapalıysa hızlı gezinti ek evrakları atlar (liste hepsini göstermeye devam eder).
  const tumSira = gorunum === "klasor" ? gruplar.flatMap(([, liste]) => liste) : duzListe;
  const gezinti = ekleriDahilEt ? tumSira : tumSira.filter((e) => !ekMi(e.ad) || e.id === seciliId);
  const sira = gezinti.findIndex((e) => e.id === seciliId);
  const onceki = sira > 0 ? gezinti[sira - 1] : null;
  const sonraki = sira >= 0 && sira < gezinti.length - 1 ? gezinti[sira + 1] : sira === -1 ? (gezinti[0] ?? null) : null;

  useEffect(() => {
    const tus = (ev: KeyboardEvent) => {
      const hedef = ev.target as HTMLElement | null;
      if (hedef && /^(INPUT|TEXTAREA|SELECT)$/.test(hedef.tagName)) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === "ArrowRight" && sonraki) setSeciliId(sonraki.id);
      else if (ev.key === "ArrowLeft" && onceki) setSeciliId(onceki.id);
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [onceki, sonraki]);

  // Listeye dönünce açık evrak listenin ortasına gelsin (klasörü kapalıysa önce açılır).
  function listeyeDonVeOrtala() {
    if (secili) {
      setKapaliKlasorler((onceki) => {
        if (!onceki.has(secili.klasor)) return onceki;
        const yeni = new Set(onceki);
        yeni.delete(secili.klasor);
        return yeni;
      });
    }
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

  function sec(id: string) {
    setSeciliId(id);
    // Dar ekranda (telefon) liste ile onizleme alt alta: secince onizlemeye kaydir.
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      setTimeout(() => onizlemeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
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
        className={`flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2.5 text-left text-sm lg:py-1.5 ${sahipli ? "ml-5 w-[calc(100%-1.25rem)] text-[13px]" : ""} ${
          e.id === seciliId ? "bg-[var(--accent-soft)] text-[#6db8ff]" : sahipli ? "text-white/60 hover:bg-white/[0.06]" : "text-white/75 hover:bg-white/[0.06]"
        }`}
      >
        <span className="min-w-0">
          <span className="block truncate">
            {sahipli && ek ? `↳ Ek ${ek.no}: ${ek.etiket}` : e.ad}
            {ekAdedi > 0 && <span className="ml-2 rounded-full bg-white/[0.1] px-1.5 py-0.5 text-[10px] text-white/60">{ekAdedi} ek</span>}
          </span>
          {klasorGoster && <span className="text-[11px] text-white/45">{e.klasor}</span>}
        </span>
        <span className="shrink-0 text-[11px] text-white/45">{tarihYaz(e.evrakTarihi)}</span>
      </button>
    );
  }

  const parcaliDugme = (aktif: boolean) =>
    `flex-1 rounded-full px-3 py-2 text-xs lg:py-1 ${aktif ? "bg-[var(--accent)] text-white" : "text-white/60"}`;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div ref={listeRef} className="glass scroll-mt-4 rounded-2xl p-3">
        <BelgeTarayici dosyaId={dosyaId} klasorler={klasorler} ozel={ozel} hedef={hedef} />
        <div className="mb-2 flex gap-1 rounded-full bg-white/[0.06] p-1">
          {(
            [
              ["klasor", "Klasörlü"],
              ["tarih", "Tek liste"],
            ] as const
          ).map(([anahtar, etiket]) => (
            <button key={anahtar} type="button" onClick={() => setGorunum(anahtar)} className={parcaliDugme(gorunum === anahtar)}>
              {etiket}
            </button>
          ))}
        </div>
        <div className="mb-2 flex gap-1 rounded-full bg-white/[0.06] p-1">
          {(
            [
              ["tarih", "Tarihe göre"],
              ["tur", "Evrak türüne göre"],
            ] as const
          ).map(([anahtar, etiket]) => (
            <button key={anahtar} type="button" onClick={() => setSiralama(anahtar)} className={parcaliDugme(siralama === anahtar)}>
              {etiket}
            </button>
          ))}
        </div>
        <div className="mb-2 flex items-center gap-2">
          <Girdi value={arama} onChange={(e) => setArama(e.target.value)} placeholder="Evrak ara…" className="!py-2 lg:!py-1.5" />
          <button
            type="button"
            onClick={() => setArtan((a) => !a)}
            className="shrink-0 rounded-lg px-2 py-2 text-xs text-[#6db8ff] hover:bg-white/[0.06]"
            title="Tarih yönünü çevir"
          >
            {artan ? "Eski → yeni" : "Yeni → eski"}
          </button>
        </div>
        <p className="mb-2 px-1 text-[11px] text-white/35">
          {siralama === "tur" ? "Önce evrak türü, her türün içinde tarih sırası." : "Önce tarih, aynı tarihte evrak türü sırası."}
        </p>

        {evraklar.length === 0 && (
          <p className="px-2 py-6 text-center text-sm text-white/40">
            {ozel ? "Özel evrakınız yok. Aşağıdan ekleyebilirsiniz." : "Henüz evrak yok."}
          </p>
        )}

        {gorunum === "klasor"
          ? gruplar.map(([klasor, liste]) => {
              const kapali = kapaliKlasorler.has(klasor);
              return (
                <div key={klasor} className="mb-1">
                  <button
                    type="button"
                    onClick={() =>
                      setKapaliKlasorler((onceki) => {
                        const yeni = new Set(onceki);
                        if (yeni.has(klasor)) yeni.delete(klasor);
                        else yeni.add(klasor);
                        return yeni;
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06] lg:py-1.5"
                  >
                    <span>
                      {kapali ? "▸" : "▾"} 📁 {klasor}
                    </span>
                    <span className="text-xs text-white/40">{liste.length}</span>
                  </button>
                  {!kapali && <div className="ml-3 border-l border-white/10 pl-1.5">{liste.map((e) => satir(e, false))}</div>}
                </div>
              );
            })
          : duzListe.map((e) => satir(e, true))}

        <div className="mt-3 border-t border-white/10 pt-2">
          <button type="button" onClick={() => setYonetimAcik((a) => !a)} className="py-2 text-xs text-[#6db8ff] hover:underline">
            {yonetimAcik ? "Evrak ekle ▲" : "+ Evrak ekle ▼"}
          </button>
          {yonetimAcik && <YuklemeFormu dosyaId={dosyaId} klasorler={klasorler} ozel={ozel} hedef={hedef} />}
        </div>
      </div>

      <div ref={onizlemeRef} className="glass min-h-[60vh] scroll-mt-4 rounded-2xl p-3 lg:min-h-[70vh]">
        {secili ? (
          <Onizleme
            key={secili.id}
            dosyaId={dosyaId}
            evrak={secili}
            klasorler={klasorler}
            hedef={hedef}
            listeyeDon={listeyeDonVeOrtala}
            gezinti={{ onceki: onceki ? () => setSeciliId(onceki.id) : null, sonraki: sonraki ? () => setSeciliId(sonraki.id) : null, sira: sira >= 0 ? sira + 1 : 0, toplam: gezinti.length, ekSayisi, ekleriDahilEt, ekDegistir: setEkleriDahilEt }}
          />
        ) : (
          <p className="py-24 text-center text-sm text-white/40">Soldan bir evrak seçin.</p>
        )}
      </div>
    </div>
  );
}

function YuklemeFormu({ dosyaId, klasorler, ozel, hedef }: { dosyaId: string; klasorler: string[]; ozel: boolean; hedef: EvrakHedefi }) {
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  return (
    <form
      className="mt-2 space-y-2"
      action={(fd) => {
        setHata("");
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
      <input type="file" name="dosya" multiple required className="block w-full text-xs text-white/60" />
      <Girdi name="klasor" list="cmk-klasorler" placeholder="Klasör (ör. İfadeler)" required className="!py-1.5" />
      <datalist id="cmk-klasorler">
        {klasorler.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
      <Girdi name="evrakTarihi" type="date" className="!py-1.5" title="Boşsa dosya adından yakalanır" />
      {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
      <Dugme type="submit" boyut="kompakt" disabled={bekliyor}>
        {bekliyor ? "Yükleniyor…" : "Yükle"}
      </Dugme>
      <p className="text-[11px] text-white/35">PDF, TIF, resim ve UYAP UDF yüklenebilir. Dosya başına en çok 4 MB.</p>
    </form>
  );
}

function Onizleme({
  dosyaId,
  evrak,
  klasorler,
  hedef,
  listeyeDon,
  gezinti,
}: {
  dosyaId: string;
  evrak: EvrakKaydi;
  klasorler: string[];
  hedef: EvrakHedefi;
  listeyeDon: () => void;
  gezinti: { onceki: (() => void) | null; sonraki: (() => void) | null; sira: number; toplam: number; ekSayisi: number; ekleriDahilEt: boolean; ekDegistir: (d: boolean) => void };
}) {
  const [duzenle, setDuzenle] = useState(false);
  const [bekliyor, basla] = useTransition();
  const yol = `/api/cmk-evrak/${evrak.id}`;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-white/[0.05] p-1.5">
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
      <button type="button" onClick={listeyeDon} className="mb-2 py-1 text-sm text-[#6db8ff] hover:underline lg:hidden">
        ‹ Evrak listesine dön
      </button>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
