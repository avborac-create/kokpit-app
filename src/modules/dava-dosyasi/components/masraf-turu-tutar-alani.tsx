"use client";

import { useState, useSyncExternalStore } from "react";
import { Alan, Etiket, Secim } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";

type Tur = { id: string; kod: string; etiket: string; maktuTutar: number | null; ustId?: string | null };
type Gorunum = "A" | "B" | "C";

const GORUNUM_ANAHTARI = "kokpit-harcama-tip-gorunumu";
const GORUNUMLER: { kod: Gorunum; ad: string; ipucu: string }[] = [
  { kod: "A", ad: "Menü", ipucu: "Ana Tip ve Alt Tip iki açılır menü" },
  { kod: "B", ad: "Düğme", ipucu: "Ana Tip ve Alt Tip tek dokunuşluk düğmeler" },
  { kod: "C", ad: "Tek liste", ipucu: "Tek açılır liste: İSTİNAF › Başvuru harcı" },
];

function gorunumaAboneOl(cb: () => void) {
  window.addEventListener(GORUNUM_ANAHTARI, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(GORUNUM_ANAHTARI, cb);
    window.removeEventListener("storage", cb);
  };
}

// Harcama "Tip" seçimi: ANA TİP > ALT TİP (iki kademe) + Tutar.
// Kayıtta yalnız tek değer saklanır (turId): alt tip seçildiyse alt tip, yoksa ana tip. Ana tip, alt tipin
// "üst" bağından bulunur; böylece eski (tek kademeli) kayıtlar olduğu gibi ana tip sayılır.
// Bir tipin tanımlı maktu tutarı varsa (ör. "Başvuru Harcı") "Maktu Tutar Kullan" ile Tutar otomatik dolar.
// Görünüm (A/B/C) kullanıcıya özel, bu tarayıcıda hatırlanır; kayda etkisi yoktur.
export function MasrafTuruTutarAlani({
  turler,
  defaultTurId,
  defaultTurElle,
  defaultTutar,
  turDuzenleyici,
  idOnEki = "",
}: {
  // Ayni sayfada birden fazla masraf formu varsa alan kimlikleri cakismasin.
  idOnEki?: string;
  turler: Tur[];
  defaultTurId?: string;
  defaultTurElle?: string | null;
  defaultTutar?: number;
  // Yoneticiye ozel "Tipleri duzenle" paneli (yerinde mudahale).
  turDuzenleyici?: React.ReactNode;
}) {
  // "Diğer" yerine "Elle gir…" var; eski "Diğer" kaydı düzenlenirken korunur.
  const gorunenler = turler.filter((t) => t.kod !== "diger" || (t.id === defaultTurId && !defaultTurElle));
  const anaTipler = gorunenler.filter((t) => !t.ustId);
  const altTipleri = (anaId: string) => gorunenler.filter((t) => t.ustId === anaId);

  const varsayilanTur = turler.find((t) => t.id === defaultTurId);
  const ilkAna = defaultTurElle ? (defaultTurElle === "Açıklama yok" ? "__yok" : "__elle") : (varsayilanTur?.ustId ?? varsayilanTur?.id ?? "");
  const ilkAlt = !defaultTurElle && varsayilanTur?.ustId ? varsayilanTur.id : "";

  const [anaId, setAnaId] = useState(ilkAna);
  const [altId, setAltId] = useState(ilkAlt);
  const [maktuKullan, setMaktuKullan] = useState(false);
  const kayitli = useSyncExternalStore(gorunumaAboneOl, () => window.localStorage.getItem(GORUNUM_ANAHTARI), () => null);
  const gorunum: Gorunum = kayitli === "B" || kayitli === "C" ? kayitli : "A";

  const ozel = anaId === "__elle" || anaId === "__yok";
  const alts = ozel ? [] : altTipleri(anaId);
  const turId = ozel ? anaId : altId || anaId;
  const seciliTur = turler.find((tur) => tur.id === (altId || anaId));
  const maktuTutarVarMi = seciliTur?.maktuTutar != null;

  function anaSec(id: string) {
    setAnaId(id);
    setAltId("");
    setMaktuKullan(false);
    // "Açıklama yok" seçilince açıklama alanı zorunlu olmaz.
    document.getElementById(`${idOnEki}aciklama`)?.toggleAttribute("required", id !== "__yok");
  }
  function altSec(id: string) {
    setAltId(id);
    setMaktuKullan(false);
  }
  function gorunumSec(g: Gorunum) {
    window.localStorage.setItem(GORUNUM_ANAHTARI, g);
    window.dispatchEvent(new Event(GORUNUM_ANAHTARI));
  }
  // Tek liste görünümü: değer "ana" ya da "ana|alt".
  const birlesikDeger = altId ? `${anaId}|${altId}` : anaId;
  function birlesikSec(v: string) {
    const [a, b] = v.split("|");
    anaSec(a);
    if (b) setAltId(b);
  }

  const cip = (secili: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm transition-colors ${secili ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[#6db8ff]" : "border-white/15 text-white/60 hover:text-white"}`;

  return (
    <>
      {/* Gönderilen tek değer: seçilen en alt tip. */}
      <input type="hidden" name="turId" value={ozel ? anaId : turId} required />
      <Alan>
        <div className="flex items-center justify-between gap-2">
          <Etiket htmlFor={`${idOnEki}anaTip`}>Ana Tip</Etiket>
          <span className="flex items-center gap-1 text-[11px] text-white/40" role="group" aria-label="Tip seçim görünümü">
            Görünüm:
            {GORUNUMLER.map((g) => (
              <button key={g.kod} type="button" title={g.ipucu} aria-pressed={gorunum === g.kod} onClick={() => gorunumSec(g.kod)} className={`rounded px-1.5 py-0.5 ${gorunum === g.kod ? "bg-white/15 text-white" : "hover:text-white"}`}>
                {g.kod} · {g.ad}
              </button>
            ))}
          </span>
        </div>

        {gorunum === "C" ? (
          <Secim id={`${idOnEki}anaTip`} value={birlesikDeger} onChange={(e) => birlesikSec(e.target.value)} aria-label="Tip">
            <option value="" disabled>Seçiniz…</option>
            {anaTipler.map((a) => {
              const a2 = altTipleri(a.id);
              return a2.length === 0 ? (
                <option key={a.id} value={a.id}>{a.etiket}</option>
              ) : (
                <optgroup key={a.id} label={a.etiket}>
                  <option value={a.id}>{a.etiket} (genel)</option>
                  {a2.map((x) => <option key={x.id} value={`${a.id}|${x.id}`}>{a.etiket} › {x.etiket}</option>)}
                </optgroup>
              );
            })}
            <option value="__elle">Elle gir…</option>
            <option value="__yok">Açıklama yok</option>
          </Secim>
        ) : gorunum === "B" ? (
          <div className="flex flex-wrap gap-2" id={`${idOnEki}anaTip`}>
            {anaTipler.map((a) => <button key={a.id} type="button" className={cip(anaId === a.id)} aria-pressed={anaId === a.id} onClick={() => anaSec(a.id)}>{a.etiket}</button>)}
            <button type="button" className={cip(anaId === "__elle")} onClick={() => anaSec("__elle")}>Elle gir…</button>
            <button type="button" className={cip(anaId === "__yok")} onClick={() => anaSec("__yok")}>Açıklama yok</button>
          </div>
        ) : (
          <Secim id={`${idOnEki}anaTip`} value={anaId} onChange={(e) => anaSec(e.target.value)}>
            <option value="" disabled>Seçiniz…</option>
            {anaTipler.map((a) => <option key={a.id} value={a.id}>{a.etiket}</option>)}
            <option value="__elle">Elle gir…</option>
            <option value="__yok">Açıklama yok</option>
          </Secim>
        )}

        {anaId === "__elle" && (
          <input
            name="turElle"
            required
            autoFocus
            maxLength={80}
            defaultValue={defaultTurElle ?? ""}
            placeholder="Tipi yazın"
            aria-label="Tipi yazın"
            className="mt-1 w-full rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]"
          />
        )}
      </Alan>

      {gorunum !== "C" && alts.length > 0 && (
        <Alan>
          <Etiket htmlFor={`${idOnEki}altTip`}>Alt Tip</Etiket>
          {gorunum === "B" ? (
            <div className="flex flex-wrap gap-2" id={`${idOnEki}altTip`}>
              <button type="button" className={cip(altId === "")} onClick={() => altSec("")}>Genel</button>
              {alts.map((x) => <button key={x.id} type="button" className={cip(altId === x.id)} aria-pressed={altId === x.id} onClick={() => altSec(x.id)}>{x.etiket}</button>)}
            </div>
          ) : (
            <Secim id={`${idOnEki}altTip`} value={altId} onChange={(e) => altSec(e.target.value)}>
              <option value="">Genel (alt tip yok)</option>
              {alts.map((x) => <option key={x.id} value={x.id}>{x.etiket}</option>)}
            </Secim>
          )}
        </Alan>
      )}

      {turDuzenleyici}

      <Alan>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor={`${idOnEki}tutar`} className="text-sm font-medium text-white/70">
            Tutar
          </label>
          {maktuTutarVarMi && (
            <label className="flex items-center gap-1.5 text-xs text-white/50">
              <input
                type="checkbox"
                checked={maktuKullan}
                onChange={(e) => setMaktuKullan(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Maktu Tutar Kullan
            </label>
          )}
        </div>
        <ParaGirdisi
          key={maktuKullan ? `maktu-${turId}` : `serbest-${turId}`}
          id={`${idOnEki}tutar`}
          name="tutar"
          required
          readOnly={maktuKullan}
          defaultValue={maktuKullan ? (seciliTur?.maktuTutar ?? undefined) : defaultTutar}
        />
      </Alan>
    </>
  );
}
