"use client";

import { useState } from "react";

export type Soru = { id: string; t: string; ok: boolean; cv: string };
export type Taraf = "Bizim" | "Karşı taraf" | "Mahkeme";
export type Tanik = { id: string; ad: string; taraf: Taraf; ozet: string; sorular: Soru[] };
export type TanikVeri = { taniklar: Tanik[] };

const TARAFLAR: Taraf[] = ["Bizim", "Karşı taraf", "Mahkeme"];
const girdi = "rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const dugme = "min-h-9 rounded-lg border border-white/15 bg-white/[0.07] px-3 text-sm text-white hover:bg-white/[0.12] disabled:opacity-40";
const simge = "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm text-white/65 hover:bg-white/10 hover:text-white disabled:opacity-30";

function yeniId() {
  return Math.random().toString(36).slice(2, 10);
}

// Veritabanindaki serbest JSON guvenle okunur; bozuk/eksik alanlar bos kabul edilir.
function oku(v: unknown): TanikVeri {
  const liste = (v as { taniklar?: unknown } | null)?.taniklar;
  if (!Array.isArray(liste)) return { taniklar: [] };
  return {
    taniklar: liste.map((t) => {
      const x = (t ?? {}) as Partial<Tanik>;
      return {
        id: typeof x.id === "string" ? x.id : yeniId(),
        ad: typeof x.ad === "string" ? x.ad : "Tanık",
        taraf: TARAFLAR.includes(x.taraf as Taraf) ? (x.taraf as Taraf) : "Bizim",
        ozet: typeof x.ozet === "string" ? x.ozet : "",
        sorular: Array.isArray(x.sorular)
          ? x.sorular.map((s) => {
              const q = (s ?? {}) as Partial<Soru>;
              return { id: typeof q.id === "string" ? q.id : yeniId(), t: typeof q.t === "string" ? q.t : "", ok: q.ok === true, cv: typeof q.cv === "string" ? q.cv : "" };
            })
          : [],
      };
    }),
  };
}

type Gorunum = "sekme" | "salon";

// Tanık soruları: her tanığın kendi soruları. İki görünüm kullanıcıya bırakılmıştır:
// Sekmeler (hazırlık: tanık başına düzenle) ve Salon modu (soru soru, büyük yazı).
export function TanikSorulari({ ilkVeri, bulanik, onVeri }: { ilkVeri: unknown; bulanik: boolean; onVeri: (v: TanikVeri) => void }) {
  const [veri, setVeri] = useState<TanikVeri>(() => oku(ilkVeri));
  const [gorunum, setGorunum] = useState<Gorunum>(() => {
    try {
      const g = localStorage.getItem("tanik-gorunum");
      return g === "salon" ? "salon" : "sekme";
    } catch {
      return "sekme";
    }
  });
  const [sel, setSel] = useState(0);
  const [soruNo, setSoruNo] = useState(0);
  const [yeniSoru, setYeniSoru] = useState("");
  const [geriAl, setGeriAl] = useState<{ mesaj: string; onceki: TanikVeri } | null>(null);

  const taniklar = veri.taniklar;
  const si = Math.min(sel, Math.max(0, taniklar.length - 1));
  const tanik = taniklar[si] ?? null;
  const qi = tanik ? Math.min(soruNo, Math.max(0, tanik.sorular.length - 1)) : 0;

  function yaz(yeni: TanikVeri) {
    setVeri(yeni);
    onVeri(yeni);
  }
  function tanikDegistir(i: number, fn: (t: Tanik) => Tanik) {
    yaz({ taniklar: taniklar.map((t, k) => (k === i ? fn(t) : t)) });
  }
  function soruDegistir(i: number, j: number, fn: (s: Soru) => Soru) {
    tanikDegistir(i, (t) => ({ ...t, sorular: t.sorular.map((s, k) => (k === j ? fn(s) : s)) }));
  }
  // Silme geri alınabilir: önceki hâl 10 sn saklanır.
  function silmeyiGeriAlinabilirYap(mesaj: string, yeni: TanikVeri) {
    const onceki = veri;
    yaz(yeni);
    setGeriAl({ mesaj, onceki });
    setTimeout(() => setGeriAl((g) => (g && g.onceki === onceki ? null : g)), 10000);
  }
  function gorunumSec(g: Gorunum) {
    setGorunum(g);
    try {
      localStorage.setItem("tanik-gorunum", g);
    } catch {}
  }
  function tanikEkle() {
    yaz({ taniklar: [...taniklar, { id: yeniId(), ad: `Tanık ${taniklar.length + 1}`, taraf: "Bizim", ozet: "", sorular: [] }] });
    setSel(taniklar.length);
    setSoruNo(0);
  }
  function soruEkle() {
    const t = yeniSoru.trim();
    if (!t || !tanik) return;
    tanikDegistir(si, (x) => ({ ...x, sorular: [...x.sorular, { id: yeniId(), t, ok: false, cv: "" }] }));
    setYeniSoru("");
  }
  function soruTasi(j: number, yon: -1 | 1) {
    const k = j + yon;
    if (!tanik || k < 0 || k >= tanik.sorular.length) return;
    tanikDegistir(si, (x) => {
      const s = [...x.sorular];
      [s[j], s[k]] = [s[k], s[j]];
      return { ...x, sorular: s };
    });
  }
  function tanikSirala(yon: -1 | 1) {
    const k = si + yon;
    if (k < 0 || k >= taniklar.length) return;
    const l = [...taniklar];
    [l[si], l[k]] = [l[k], l[si]];
    yaz({ taniklar: l });
    setSel(k);
  }
  // Soruyu başka tanığa taşı (kopya değil; aynı soru iki yerde tekrarlanmasın).
  function baskaTanigaTasi(j: number, hedefId: string) {
    if (!tanik) return;
    const soru = tanik.sorular[j];
    if (!soru || !taniklar.some((t) => t.id === hedefId)) return;
    yaz({
      taniklar: taniklar.map((t) => {
        if (t.id === tanik.id) return { ...t, sorular: t.sorular.filter((_, k) => k !== j) };
        if (t.id === hedefId) return { ...t, sorular: [...t.sorular, { ...soru, ok: false }] };
        return t;
      }),
    });
  }

  const sayi = (t: Tanik) => `${t.sorular.filter((s) => s.ok).length}/${t.sorular.length}`;

  return (
    <div className={`flex flex-col gap-3 ${bulanik ? "pointer-events-none select-none blur-md" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex overflow-hidden rounded-lg border border-white/15" role="group" aria-label="Tanık görünümü">
          {(["sekme", "salon"] as const).map((g) => (
            <button key={g} type="button" onClick={() => gorunumSec(g)} className={`min-h-9 px-3 text-sm ${gorunum === g ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "text-white/60 hover:bg-white/[0.06]"}`}>
              {g === "sekme" ? "▭ Tanık sekmeleri" : "🎙 Salon modu"}
            </button>
          ))}
        </div>
        <span className="text-xs text-white/45">
          {gorunum === "sekme" ? "Hazırlık: tanık başına soruları düzenle" : "Duruşmada: soru soru, büyük yazı"}
        </span>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist">
        {taniklar.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={i === si}
            onClick={() => {
              setSel(i);
              setSoruNo(0);
            }}
            className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm ${i === si ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white" : "border-white/15 text-white/65"}`}
          >
            {t.ad || "Tanık"} <small className="text-white/45">{sayi(t)}</small>
          </button>
        ))}
        <button type="button" onClick={tanikEkle} className="min-h-10 shrink-0 rounded-full border border-white/15 px-3.5 text-sm text-[#6db8ff] hover:bg-white/[0.06]">
          ＋ Tanık
        </button>
      </div>

      {!tanik && <p className="rounded-xl border border-dashed border-white/20 p-4 text-center text-sm text-white/50">Henüz tanık yok. “＋ Tanık” ile ekleyin, her tanığın altında kendi soruları durur.</p>}

      {tanik && gorunum === "sekme" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03]">
          <div className="flex flex-wrap items-center gap-1.5 p-3">
            <input value={tanik.ad} onChange={(e) => tanikDegistir(si, (t) => ({ ...t, ad: e.target.value.slice(0, 80) }))} aria-label="Tanık adı" className={`${girdi} min-w-0 flex-1 text-base font-semibold`} />
            <select value={tanik.taraf} onChange={(e) => tanikDegistir(si, (t) => ({ ...t, taraf: e.target.value as Taraf }))} aria-label="Kimin tanığı" className={`${girdi} [color-scheme:dark]`}>
              {TARAFLAR.map((t) => (
                <option key={t} value={t}>{t === "Bizim" ? "Bizim tanık" : t === "Mahkeme" ? "Mahkeme tanığı" : "Karşı taraf tanığı"}</option>
              ))}
            </select>
            <button type="button" className={simge} disabled={si === 0} onClick={() => tanikSirala(-1)} title="Dinlenme sırasında öne al" aria-label="Sırada öne al">←</button>
            <button type="button" className={simge} disabled={si === taniklar.length - 1} onClick={() => tanikSirala(1)} title="Dinlenme sırasında geriye al" aria-label="Sırada geriye al">→</button>
            <button type="button" className={simge} title="Tanığı sil (geri alınabilir)" onClick={() => silmeyiGeriAlinabilirYap(`“${tanik.ad}” silindi`, { taniklar: taniklar.filter((_, k) => k !== si) })}>🗑</button>
          </div>
          <textarea value={tanik.ozet} onChange={(e) => tanikDegistir(si, (t) => ({ ...t, ozet: e.target.value }))} placeholder="Tanığın kısa özeti / çelişki notu" rows={2} className={`${girdi} mx-3 mb-3 block w-[calc(100%-1.5rem)] resize-y`} />

          {tanik.sorular.map((s, j) => (
            <div key={s.id} className="flex items-start gap-2 border-t border-white/10 px-3 py-2.5">
              <input type="checkbox" checked={s.ok} onChange={(e) => soruDegistir(si, j, (x) => ({ ...x, ok: e.target.checked }))} aria-label="Soruldu" className="mt-2 h-5 w-5 accent-[#46c37b]" />
              <div className="min-w-0 flex-1">
                <textarea value={s.t} onChange={(e) => soruDegistir(si, j, (x) => ({ ...x, t: e.target.value }))} rows={1} aria-label="Soru" className={`${girdi} block w-full resize-y ${s.ok ? "text-white/50 line-through" : ""}`} />
                <input value={s.cv} onChange={(e) => soruDegistir(si, j, (x) => ({ ...x, cv: e.target.value }))} placeholder="Verdiği cevap (not)" aria-label="Verdiği cevap" className={`${girdi} mt-1 block w-full !text-[13px]`} />
              </div>
              <div className="flex flex-col items-end gap-0.5 sm:flex-row">
                <button type="button" className={simge} disabled={j === 0} onClick={() => soruTasi(j, -1)} aria-label="Yukarı">↑</button>
                <button type="button" className={simge} disabled={j === tanik.sorular.length - 1} onClick={() => soruTasi(j, 1)} aria-label="Aşağı">↓</button>
                {taniklar.length > 1 && (
                  <select value="" onChange={(e) => e.target.value && baskaTanigaTasi(j, e.target.value)} aria-label="Başka tanığa taşı" title="Başka tanığa taşı" className="h-9 w-9 cursor-pointer rounded-lg bg-transparent text-center text-sm text-white/65 [color-scheme:dark] hover:bg-white/10">
                    <option value="">⇄</option>
                    {taniklar.filter((t) => t.id !== tanik.id).map((t) => (
                      <option key={t.id} value={t.id}>{t.ad}</option>
                    ))}
                  </select>
                )}
                <button type="button" className={simge} title="Soruyu sil (geri alınabilir)" onClick={() => silmeyiGeriAlinabilirYap("Soru silindi", { taniklar: taniklar.map((t, k) => (k === si ? { ...t, sorular: t.sorular.filter((_, m) => m !== j) } : t)) })}>🗑</button>
              </div>
            </div>
          ))}

          <div className="flex gap-1.5 border-t border-white/10 p-3">
            <input value={yeniSoru} onChange={(e) => setYeniSoru(e.target.value)} onKeyDown={(e) => e.key === "Enter" && soruEkle()} placeholder="Yeni soru ekle…" className={`${girdi} min-w-0 flex-1`} />
            <button type="button" className={dugme} onClick={soruEkle}>Ekle</button>
          </div>
        </div>
      )}

      {tanik && gorunum === "salon" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
          <div className="text-xs font-bold tracking-widest text-[#e5373d]">
            {tanik.ad.toLocaleUpperCase("tr-TR")} · {tanik.sorular.length ? `SORU ${qi + 1}/${tanik.sorular.length}` : "SORU YOK"}
          </div>
          {tanik.sorular[qi] ? (
            <>
              <p className={`my-6 min-h-24 text-2xl leading-snug ${tanik.sorular[qi].ok ? "text-white/50" : "text-white"}`}>{tanik.sorular[qi].t}</p>
              <textarea
                value={tanik.sorular[qi].cv}
                onChange={(e) => soruDegistir(si, qi, (x) => ({ ...x, cv: e.target.value }))}
                placeholder="Verdiği cevap (not)"
                rows={2}
                aria-label="Verdiği cevap"
                className={`${girdi} mb-3 block w-full resize-y text-left`}
              />
              <div className="flex gap-2">
                <button type="button" disabled={qi === 0} onClick={() => setSoruNo(qi - 1)} className="min-h-14 flex-1 rounded-2xl bg-white/10 text-base text-white disabled:opacity-35">‹ Önceki</button>
                <button
                  type="button"
                  onClick={() => {
                    soruDegistir(si, qi, (x) => ({ ...x, ok: true }));
                    if (qi < tanik.sorular.length - 1) setSoruNo(qi + 1);
                  }}
                  className="min-h-14 flex-[2] rounded-2xl bg-[#46c37b] text-base font-bold text-[#06210f]"
                >
                  ✓ Soruldu{qi < tanik.sorular.length - 1 ? " · Sonraki" : ""}
                </button>
              </div>
            </>
          ) : (
            <p className="my-6 text-white/50">Bu tanığın sorusu yok. “Tanık sekmeleri” görünümünden ekleyebilirsiniz.</p>
          )}
        </div>
      )}

      {geriAl && (
        <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-sm text-white">
          {geriAl.mesaj}
          <button
            type="button"
            className="font-semibold text-[#6db8ff]"
            onClick={() => {
              yaz(geriAl.onceki);
              setGeriAl(null);
            }}
          >
            Geri al
          </button>
        </div>
      )}
    </div>
  );
}
