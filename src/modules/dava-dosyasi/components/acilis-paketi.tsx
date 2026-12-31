"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import type { MasrafYansitmaHedefi } from "@prisma/client";
import { acilisPaketiGeriAl, acilisPaketiIsle, acilisRegulasyonGeriAl, acilisTebligatYolu, acilisUyapKaydet } from "@/modules/dava-dosyasi/lib/acilis-paketi-actions";
import { E_TEBLIGAT_UCRETI, TL, yuvarla, type AcilisKalemi, type AcilisSatiri, type TebligatYolu } from "@/modules/dava-dosyasi/lib/acilis-paketi-ortak";

export type AcilisPartiGorunumu = {
  satirlar: (AcilisSatiri & { guncelTutar: number | null; regGecerli: boolean })[];
  izler: string[];
};

type Gorunum = "A" | "B" | "C";
const GORUNUMLER: { k: Gorunum; ad: string }[] = [
  { k: "A", ad: "Tek liste" },
  { k: "B", ad: "Adım adım" },
  { k: "C", ad: "UYAP karşılaştırmalı" },
];
const ANAHTAR = "kokpit-acilis-gorunum";

// Kişisel görünüm seçimi tarayıcıda saklanır; varsayılan B.
const dinleyiciler = new Set<() => void>();
const abone = (f: () => void) => {
  dinleyiciler.add(f);
  return () => void dinleyiciler.delete(f);
};
function okuGorunum(): Gorunum {
  try {
    const v = localStorage.getItem(ANAHTAR);
    return v === "A" || v === "C" ? v : "B";
  } catch {
    return "B";
  }
}

const girdi = "rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-sm text-white outline-none focus:border-[#4da3ff] disabled:opacity-60";
const dugme = "rounded-full border border-white/15 px-3 py-1 text-xs text-white/75 hover:bg-white/10 disabled:opacity-40";
const anaDugme = "rounded-full bg-[#4da3ff] px-4 py-1.5 text-sm font-semibold text-black disabled:opacity-40";

const sayiOku = (s: string): number | null => {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) && n >= 0 ? yuvarla(n) : null;
};
const yaz = (n: number | null) => (n === null ? "" : n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

type Taslak = { ad: string; turKod: string; tutar: string; uyap: string; posta: boolean; borclu: string | null; cikarildi: boolean; onay: boolean; uyari?: string };

export type AcilisSablonu = (AcilisKalemi & { uyari?: string; cikarildi?: boolean })[];

export function AcilisPaketi({ dosyaId, parti, sablon, takipMiktari, bugun }: { dosyaId: string; parti: AcilisPartiGorunumu | null; sablon: AcilisSablonu; takipMiktari: number | null; bugun: string }) {
  const gorunum = useSyncExternalStore(abone, okuGorunum, () => "B" as Gorunum);
  const [acik, setAcik] = useState(false);
  const sec = (g: Gorunum) => {
    try {
      localStorage.setItem(ANAHTAR, g);
    } catch {}
    dinleyiciler.forEach((f) => f());
  };
  const toplam = parti ? yuvarla(parti.satirlar.reduce((t, s) => t + (s.guncelTutar ?? 0), 0)) : null;

  return (
    <div className="glass rounded-2xl p-4">
      <button type="button" aria-expanded={acik} onClick={() => setAcik(!acik)} className="flex w-full flex-wrap items-center justify-between gap-2 text-left">
        <h2 className="text-base font-semibold text-white">Açılış paketi</h2>
        <span className="text-xs text-white/55">
          {parti ? `✓ işlendi · ${TL(toplam!)}` : "takip açılış masrafları"} {acik ? "▴" : "▾"}
        </span>
      </button>
      {acik && (
        <div className="mt-3 flex flex-col gap-3">
          <div role="group" aria-label="Görünüm" className="flex flex-wrap gap-1.5">
            {GORUNUMLER.map((g) => (
              <button key={g.k} type="button" aria-pressed={gorunum === g.k} onClick={() => sec(g.k)} className={`${dugme} ${gorunum === g.k ? "bg-white/15 text-white" : ""}`}>
                {g.k} · {g.ad}
              </button>
            ))}
          </div>
          {parti ? (
            <Islenmis dosyaId={dosyaId} parti={parti} gorunum={gorunum} />
          ) : (
            <Hazirlik dosyaId={dosyaId} sablon={sablon} takipMiktari={takipMiktari} bugun={bugun} gorunum={gorunum} />
          )}
        </div>
      )}
    </div>
  );
}

function Hazirlik({ dosyaId, sablon, takipMiktari, bugun, gorunum }: { dosyaId: string; sablon: AcilisSablonu; takipMiktari: number | null; bugun: string; gorunum: Gorunum }) {
  const [kalemler, setKalemler] = useState<Taslak[]>(() =>
    sablon.map((k) => ({ ...k, tutar: k.tutar ? yaz(k.tutar) : "", uyap: yaz(k.uyap), cikarildi: !!k.cikarildi, onay: false })),
  );
  const [miktar, setMiktar] = useState(yaz(takipMiktari));
  const [tarih, setTarih] = useState(bugun);
  const [yansitma, setYansitma] = useState<MasrafYansitmaHedefi>("MUVEKKIL");
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();

  const degistir = (i: number, d: Partial<Taslak>) => setKalemler((l) => l.map((k, j) => (j === i ? { ...k, ...d } : k)));
  const secili = kalemler.filter((k) => !k.cikarildi && (sayiOku(k.tutar) ?? 0) > 0);
  const toplam = yuvarla(secili.reduce((t, k) => t + sayiOku(k.tutar)!, 0));
  const sira = gorunum === "B" ? kalemler.findIndex((k) => !k.onay && !k.cikarildi) : -1;

  // Peşin harç: takip miktarının binde 5'i (elle de düzeltilebilir).
  const miktarDegisti = (v: string) => {
    setMiktar(v);
    const n = sayiOku(v);
    if (n !== null) setKalemler((l) => l.map((k) => (k.turKod === "pesin_harc" ? { ...k, tutar: yaz(yuvarla(n * 0.005)), onay: false } : k)));
  };

  const isle = () =>
    basla(async () => {
      setHata("");
      const s = await acilisPaketiIsle(dosyaId, {
        tarih,
        yansitma,
        takipMiktari: sayiOku(miktar),
        kalemler: secili.map((k) => ({ ad: k.ad, turKod: k.turKod, tutar: sayiOku(k.tutar)!, uyap: sayiOku(k.uyap), posta: k.posta, borclu: k.borclu })),
      });
      if (s.hata) setHata(s.hata);
    });

  const satir = (k: Taslak, i: number) => (
    <div className="flex flex-wrap items-center gap-2">
      <input aria-label="Kalem adı" className={`${girdi} min-w-36 flex-1 ${k.cikarildi ? "line-through" : ""}`} value={k.ad} onChange={(e) => degistir(i, { ad: e.target.value })} />
      <input aria-label={`${k.ad} tutarı`} inputMode="decimal" placeholder="tutar" disabled={k.cikarildi} className={`${girdi} w-28 text-right tabular-nums`} value={k.tutar} onChange={(e) => degistir(i, { tutar: e.target.value })} />
      {gorunum === "C" && (
        <input aria-label={`${k.ad} UYAP makbuz tutarı`} inputMode="decimal" placeholder="UYAP" disabled={k.cikarildi} className={`${girdi} w-28 text-right tabular-nums`} value={k.uyap} onChange={(e) => degistir(i, { uyap: e.target.value })} />
      )}
      {gorunum === "C" && <UyapFarki kokpit={sayiOku(k.tutar)} uyap={sayiOku(k.uyap)} onEsasAl={() => degistir(i, { tutar: k.uyap })} />}
      {gorunum === "B" && i === sira && (
        <button type="button" className={anaDugme} disabled={sayiOku(k.tutar) === null} onClick={() => degistir(i, { onay: true })}>
          Onayla
        </button>
      )}
      <button type="button" className={dugme} onClick={() => degistir(i, { cikarildi: !k.cikarildi, onay: false })}>
        {k.cikarildi ? "Geri al" : "Çıkar"}
      </button>
      {k.uyari && <p className="w-full text-xs text-[#f2c14e]">{k.uyari}</p>}
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-2">
        <label className="flex items-center justify-between gap-2 text-sm text-white/70">
          Takip miktarı (peşin harç için)
          <input inputMode="decimal" className={`${girdi} w-40 text-right`} value={miktar} onChange={(e) => miktarDegisti(e.target.value)} />
        </label>
        <label className="flex items-center justify-between gap-2 text-sm text-white/70">
          Masraf tarihi
          <input type="date" className={`${girdi} w-40`} value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </label>
        <label className="flex items-center justify-between gap-2 text-sm text-white/70">
          Kime yansıtılacak
          <select className={`${girdi} w-40`} value={yansitma} onChange={(e) => setYansitma(e.target.value as MasrafYansitmaHedefi)}>
            <option value="MUVEKKIL">Müvekkile</option>
            <option value="BURO">Büroya</option>
            <option value="BORCLU">Karşı tarafa</option>
          </select>
        </label>
      </div>
      {gorunum === "B" && (
        <p className="text-xs text-white/55">
          {kalemler.filter((k) => k.onay || k.cikarildi).length}/{kalemler.length} tamam
        </p>
      )}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {kalemler.map((k, i) =>
          gorunum === "B" && i !== sira ? (
            <li key={i} className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-sm">
              <span className={`flex-1 ${k.cikarildi ? "text-white/40 line-through" : "text-white/80"}`}>
                {k.onay ? "✓ " : k.cikarildi ? "" : "○ "}
                {k.ad}
              </span>
              <span className="tabular-nums text-white/70">{k.tutar || "—"}</span>
              {(k.onay || k.cikarildi) && (
                <button type="button" className={dugme} onClick={() => degistir(i, { onay: false, cikarildi: false })}>
                  Düzelt
                </button>
              )}
            </li>
          ) : (
            <li key={i} className={`border-t border-white/10 pt-2 ${gorunum === "B" ? "rounded-lg bg-white/5 p-2" : ""}`}>
              {satir(k, i)}
            </li>
          ),
        )}
      </ul>
      <div className="flex justify-between border-t border-white/20 pt-2 font-semibold text-white">
        <span>Toplam</span>
        <span className="tabular-nums">{TL(toplam)}</span>
      </div>
      {hata && <p role="alert" className="text-sm text-[#ff7a70]">{hata}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={dugme} onClick={() => setKalemler((l) => [...l, { ad: "Yeni kalem", turKod: "diger", tutar: "", uyap: "", posta: false, borclu: null, cikarildi: false, onay: false }])}>
          + Kalem ekle
        </button>
        <button type="button" className={anaDugme} disabled={bekliyor || !secili.length || sira >= 0} onClick={isle}>
          Dosyaya işle · {TL(toplam)}
        </button>
      </div>
    </>
  );
}

function UyapFarki({ kokpit, uyap, onEsasAl }: { kokpit: number | null; uyap: number | null; onEsasAl?: () => void }) {
  if (uyap === null) return <span className="text-xs text-white/40">UYAP yok</span>;
  const fark = yuvarla(uyap - (kokpit ?? 0));
  if (!fark) return <span className="text-xs text-[#32d74b]">tutuyor</span>;
  return (
    <span className="flex items-center gap-1 text-xs text-[#f2c14e]">
      fark {TL(fark)}
      {onEsasAl && (
        <button type="button" className={dugme} onClick={onEsasAl}>
          UYAP&apos;ı esas al
        </button>
      )}
    </span>
  );
}

function Islenmis({ dosyaId, parti, gorunum }: { dosyaId: string; parti: AcilisPartiGorunumu; gorunum: Gorunum }) {
  const [uyap, setUyap] = useState(() => parti.satirlar.map((s) => yaz(s.uyap)));
  const [hata, setHata] = useState("");
  const [onayla, setOnayla] = useState(false);
  const [bekliyor, basla] = useTransition();
  const calistir = (is: () => Promise<{ hata?: string }>) =>
    basla(async () => {
      setHata("");
      const s = await is();
      if (s.hata) setHata(s.hata);
    });

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {parti.satirlar.map((s, i) => (
          <li key={s.masrafId} className="flex flex-col gap-1.5 border-t border-white/10 pt-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex-1 text-white/85">✓ {s.ad}</span>
              <span className="tabular-nums text-white">{s.guncelTutar === null ? <s className="text-white/40">{TL(s.tutar)}</s> : TL(s.guncelTutar)}</span>
              {gorunum === "C" && (
                <>
                  <input aria-label={`${s.ad} UYAP makbuz tutarı`} inputMode="decimal" placeholder="UYAP" className={`${girdi} w-28 text-right`} value={uyap[i] ?? ""} onChange={(e) => setUyap((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
                  <UyapFarki kokpit={s.guncelTutar} uyap={sayiOku(uyap[i] ?? "")} />
                </>
              )}
            </div>
            {s.guncelTutar === null && <p className="text-xs text-[#f2c14e]">Bu masraf Harcamalar listesinden silinmiş.</p>}
            {s.posta && s.guncelTutar !== null && <Tebligat dosyaId={dosyaId} sira={i} s={s} bekliyor={bekliyor} calistir={calistir} />}
          </li>
        ))}
      </ul>
      {hata && <p role="alert" className="text-sm text-[#ff7a70]">{hata}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {gorunum === "C" && (
          <button type="button" className={dugme} disabled={bekliyor} onClick={() => calistir(() => acilisUyapKaydet(dosyaId, uyap.map(sayiOku)))}>
            UYAP tutarlarını kaydet
          </button>
        )}
        {onayla ? (
          <>
            <span className="self-center text-xs text-white/70">Paketin masraf satırları ve regülasyonlar kaldırılsın mı?</span>
            <button type="button" className={dugme} onClick={() => setOnayla(false)}>
              Vazgeç
            </button>
            <button type="button" className={`${dugme} border-[#ff7a70]/60 text-[#ff7a70]`} disabled={bekliyor} onClick={() => calistir(() => acilisPaketiGeriAl(dosyaId))}>
              Evet, geri al
            </button>
          </>
        ) : (
          <button type="button" className={dugme} onClick={() => setOnayla(true)}>
            Paketi geri al
          </button>
        )}
      </div>
      <details className="text-xs text-white/55">
        <summary className="cursor-pointer">Geçmiş</summary>
        <ul className="m-0 mt-1 list-disc pl-4">
          {parti.izler.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </details>
    </>
  );
}

function Tebligat({ dosyaId, sira, s, bekliyor, calistir }: { dosyaId: string; sira: number; s: AcilisPartiGorunumu["satirlar"][number]; bekliyor: boolean; calistir: (is: () => Promise<{ hata?: string }>) => void }) {
  const [yol, setYol] = useState<TebligatYolu | "">(s.yol ?? "");
  const [ucret, setUcret] = useState(yaz(E_TEBLIGAT_UCRETI));
  if (s.reg && s.regGecerli) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#32d74b]/30 bg-[#32d74b]/10 px-2.5 py-2 text-xs text-white/85">
        <span className="flex-1">
          UETS {TL(s.reg.gercek)} tuttu, <b>{TL(s.reg.fark)}</b> arttı.{" "}
          {!s.reg.hareketIdleri.length
            ? "Masraf müvekkile yansımadığı için cari kayda yazılmadı."
            : s.reg.avansa === 0
              ? "Müvekkil harcamayı henüz ödemediği için borcundan düşüldü."
              : s.reg.avansa === s.reg.fark
                ? "Müvekkil avans hesabına aktarıldı."
                : `${TL(s.reg.avansa)} avans hesabına aktarıldı, kalanı borcundan düşüldü.`}
          <span className="block text-white/55">Posta parası icra dosyasında masraf avansı olarak yatırıldıysa fiilen dairede duruyor olabilir.</span>
        </span>
        <button type="button" className={dugme} disabled={bekliyor} onClick={() => calistir(() => acilisRegulasyonGeriAl(dosyaId, sira))}>
          Regülasyonu geri al
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label={`${s.ad} tebligat yolu`} className={girdi} value={yol} onChange={(e) => setYol(e.target.value as TebligatYolu | "")}>
        <option value="">Tebligatın gidiş yolu…</option>
        <option value="PTT">PTT (posta)</option>
        <option value="UETS">UETS (e-tebligat)</option>
        <option value="BELLI">Henüz belli değil (görev açılır)</option>
      </select>
      {yol === "UETS" && <input aria-label="E-tebligat ücreti" inputMode="decimal" className={`${girdi} w-24 text-right`} value={ucret} onChange={(e) => setUcret(e.target.value)} />}
      <button type="button" className={dugme} disabled={bekliyor || !yol || (yol === s.yol && yol !== "UETS")} onClick={() => yol && calistir(() => acilisTebligatYolu(dosyaId, sira, yol, sayiOku(ucret) ?? 0))}>
        Kaydet
      </button>
      {s.yol && <span className="text-xs text-white/50">kayıtlı: {s.yol === "BELLI" ? "belli değil" : s.yol}</span>}
    </div>
  );
}
