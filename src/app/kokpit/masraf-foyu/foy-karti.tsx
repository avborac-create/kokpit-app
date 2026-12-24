"use client";

import { useState } from "react";
import { satirDuzelt, satirEkle, satirIptalDegistir, teslimEt, teslimiGeriAl, tekrarEdenleriGetir, teyitTamamla, type SatirGirdisi } from "./actions";
import { TL } from "./hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "./ortak";
import { MasrafPaneli, yeniPanel, type PanelBaslangic } from "./masraf-paneli";
import { IS_TURLERI, turBul } from "./sabitler";
import { AvansOzeti } from "./avans-ozeti";
import { useTercih } from "./tercih";
import type { AvansSatiri } from "./veri";

export type SatirKarti = {
  id: string;
  tarih: string | null; // yyyy-mm-dd
  aciklama: string;
  tutar: number;
  siklik: string | null;
  isTuru: string | null;
  dokum: { kalem: string; tutar: number; not: string | null }[];
  isKonusu: string | null;
  muvekkil: string | null;
  karsiTaraf: string | null;
  dosyaBilgisi: string | null;
  teyitGerekli: boolean;
  iptal: boolean;
  iptalEden: string | null;
  iz: { t: string; kim: string; ozet: string }[];
};
export type FoyKarti = { id: string; durum: string; teslimAlan: string | null; teslimTarihi: string | null; teslimBaglanti: string | null; iz: { t: string; kim: string; ozet: string }[] };
export type Durum = { avans: number; onceki: number; buFoy: number; bakiye: number; donduruldu: boolean };

const BOS: SatirGirdisi = { aciklama: "", tutar: "", tarih: "", siklik: "TEK", isKonusu: "", muvekkil: "", karsiTaraf: "", dosyaBilgisi: "" };
const trTarih = (t: string) => new Date(t).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });

function SatirFormu({ ilk, kaydet, vazgec, bekliyor }: { ilk: SatirGirdisi; kaydet: (g: SatirGirdisi) => void; vazgec?: () => void; bekliyor: boolean }) {
  const [g, setG] = useState<SatirGirdisi>(ilk);
  const al = (k: keyof SatirGirdisi) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setG({ ...g, [k]: e.target.value });
  return (
    <div className="grid gap-2 rounded-lg bg-white/5 p-2 sm:grid-cols-4">
      <input type="date" value={g.tarih ?? ""} onChange={al("tarih")} className={GIRDI} title="Boş bırakırsanız satır 'teyit gerekli' olur" />
      <input value={g.aciklama} onChange={al("aciklama")} placeholder="Masraf çeşidi / açıklama" className={`${GIRDI} sm:col-span-2`} />
      <input inputMode="decimal" value={g.tutar} onChange={al("tutar")} placeholder="Tutar (₺)" className={GIRDI} />
      <select value={g.siklik ?? "TEK"} onChange={al("siklik")} className={GIRDI}>
        <option value="TEK" className="bg-slate-900">Tek seferlik</option>
        <option value="TEKRAR" className="bg-slate-900">Tekrar eden</option>
      </select>
      <input value={g.isKonusu ?? ""} onChange={al("isKonusu")} placeholder="İşin konusu" className={GIRDI} />
      <input value={g.muvekkil ?? ""} onChange={al("muvekkil")} placeholder="Müvekkil" className={GIRDI} />
      <input value={g.karsiTaraf ?? ""} onChange={al("karsiTaraf")} placeholder="Karşı taraf" className={GIRDI} />
      <input value={g.dosyaBilgisi ?? ""} onChange={al("dosyaBilgisi")} placeholder="Dosya bilgisi (esas/talimat)" className={`${GIRDI} sm:col-span-3`} />
      <div className="flex gap-2">
        <button disabled={bekliyor} onClick={() => kaydet(g)} className={DUGME_ANA}>Kaydet</button>
        {vazgec && <button onClick={vazgec} className={DUGME}>Vazgeç</button>}
      </div>
    </div>
  );
}

const GORUNUMLER = [
  { k: "tablo", ad: "Tablo (standart)" },
  { k: "cep", ad: "Cep föyü" },
  { k: "kompakt", ad: "Kompakt liste" },
] as const;

export function FoyKartiEkrani({ foy, satirlar, durum, avanslar }: { foy: FoyKarti; satirlar: SatirKarti[]; durum: Durum; avanslar: AvansSatiri[] }) {
  const [gorunum, setGorunum] = useTercih<(typeof GORUNUMLER)[number]["k"]>("kokpit_foy_gorunum", "tablo", GORUNUMLER.map((g) => g.k));
  const { bekliyor, hata, calistir } = useEylem();
  const [duzelt, setDuzelt] = useState<string | null>(null);
  const [yeniAcik, setYeniAcik] = useState(false);
  const [teslimAcik, setTeslimAcik] = useState(false);
  const [alan, setAlan] = useState("");
  const [baglanti, setBaglanti] = useState("");
  const [izAcik, setIzAcik] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState("");
  const [panel, setPanel] = useState<PanelBaslangic | null>(null);
  const [dokumAcik, setDokumAcik] = useState<string | null>(null);

  function panelAc(s: SatirKarti) {
    const tur = turBul(s.isTuru);
    if (!tur) return false;
    setPanel({ satirId: s.id, tur, tarih: s.tarih ?? "", aciklama: s.aciklama, dosyaBilgisi: s.dosyaBilgisi ?? "", muvekkil: s.muvekkil ?? "", karsiTaraf: s.karsiTaraf ?? "", isKonusu: s.isKonusu ?? "", dokum: s.dokum.map((d) => ({ kalem: d.kalem, tutar: String(d.tutar).replace(".", ","), not: d.not ?? "" })) });
    return true;
  }
  const eylemler = (s: SatirKarti) => (
    <>
      {!kilitli && (
        <>
          {!s.iptal && <button onClick={() => (panelAc(s) ? undefined : setDuzelt(duzelt === s.id ? null : s.id))} className="mr-2 text-white/70 hover:text-white">düzelt</button>}
          {s.teyitGerekli && !s.iptal && (
            <button
              onClick={() => {
                const t = window.prompt("Masrafın gerçek tarihi (YYYY-AA-GG):");
                if (t) calistir(() => teyitTamamla(s.id, t));
              }}
              className="mr-2 text-amber-300 hover:text-amber-200"
            >
              tarihi teyit et
            </button>
          )}
          <button disabled={bekliyor} onClick={() => calistir(() => satirIptalDegistir(s.id))} className="mr-2 text-white/70 hover:text-white">{s.iptal ? "iptali geri al" : "iptal et"}</button>
        </>
      )}
      <button onClick={() => setIzAcik(izAcik === s.id ? null : s.id)} className="text-white/45 hover:text-white/80">iz</button>
    </>
  );

  const kilitli = foy.durum === "TESLIM";
  const teyit = satirlar.filter((s) => !s.iptal && s.teyitGerekli).length;

  return (
    <div>
      <div className="mb-3 grid items-start gap-2 sm:grid-cols-4">
        <AvansOzeti
          etiket="Toplam alınan avans"
          toplam={durum.avans}
          satirlar={avanslar}
          not={durum.donduruldu ? "Bu föy teslim edildi; üstteki tutar teslimde dondurulan hesaptır, döküm defterin şu anki halidir." : undefined}
        />
        {[
          ["Önceki föylerin harcaması", TL(durum.onceki)],
          ["Bu föyün harcaması", TL(durum.buFoy)],
          [kilitli ? "Teslimdeki güncel avans" : "Güncel avans (anlık)", TL(durum.bakiye)],
        ].map(([a, b], i) => (
          <div key={a} className="glass rounded-xl p-3">
            <p className="text-xs text-white/50">{a}</p>
            <p className={`text-lg font-semibold ${i === 2 ? (durum.bakiye < 0 ? "text-red-300" : "text-emerald-300") : "text-white"}`}>{b}</p>
          </div>
        ))}
      </div>
      {durum.bakiye < 0 && <p className="mb-3 rounded-lg border border-red-400/30 bg-red-500/10 p-2 text-sm text-red-200">Avansı aştınız: büro size {TL(-durum.bakiye)} borçlu görünüyor (harcamayı kendi cebinizden yaptınız).</p>}
      {kilitli && (
        <p className="mb-3 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2 text-sm text-emerald-200">
          Teslim edildi: {foy.teslimAlan} · {foy.teslimTarihi && trTarih(foy.teslimTarihi)}
          {foy.teslimBaglanti && (
            <>
              {" · "}
              <a href={foy.teslimBaglanti} target="_blank" rel="noreferrer" className="underline">teslim bağlantısı</a>
            </>
          )}
        </p>
      )}

      <div className="mb-2 flex items-center justify-end gap-2 text-xs text-white/50">
        <label htmlFor="foy-gorunum">Görünüm</label>
        <select id="foy-gorunum" value={gorunum} onChange={(e) => setGorunum(e.target.value as (typeof GORUNUMLER)[number]["k"])} className={GIRDI}>
          {GORUNUMLER.map((g) => (
            <option key={g.k} value={g.k} className="bg-slate-900">{g.ad}</option>
          ))}
        </select>
      </div>

      {gorunum !== "tablo" && (
        <div className="space-y-2">
          {satirlar.map((s) => (
            <div key={s.id} className={`glass rounded-xl p-3 ${s.iptal ? "opacity-45" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-white/50">
                    {s.tarih ? new Date(s.tarih).toLocaleDateString("tr-TR") : "Tarihsiz"}
                    {s.teyitGerekli && !s.iptal && <span className="ml-1 rounded-full border border-amber-400/50 px-1.5 text-[10px] text-amber-300">teyit</span>}
                    {s.isTuru && <span className="ml-1 rounded-full border border-sky-400/40 px-1.5 text-[10px] text-sky-300">{turBul(s.isTuru)?.ad}</span>}
                  </p>
                  <p className={`text-sm text-white ${s.iptal ? "line-through" : ""}`}>{s.aciklama}</p>
                  {gorunum === "cep" && <p className="text-xs text-white/55">{[s.siklik === "TEKRAR" ? "Tekrar eden" : null, s.isKonusu, s.muvekkil, s.karsiTaraf, s.dosyaBilgisi].filter(Boolean).join(" · ")}</p>}
                </div>
                <p className={`whitespace-nowrap text-base font-semibold text-white ${s.iptal ? "line-through" : ""}`}>{TL(s.tutar)}</p>
              </div>
              <div className="mt-1 text-xs">
                {eylemler(s)}
                {s.dokum.length > 0 && <button onClick={() => setDokumAcik(dokumAcik === s.id ? null : s.id)} className="ml-2 text-white/50 hover:text-white">döküm ({s.dokum.length})</button>}
              </div>
              {dokumAcik === s.id && <div className="mt-1 rounded-lg bg-white/5 p-2 text-xs text-white/70">{s.dokum.map((d, n) => <p key={n}>{d.kalem}: <b>{TL(d.tutar)}</b>{d.not ? ` · ${d.not}` : ""}</p>)}</div>}
              {izAcik === s.id && <div className="mt-1 rounded-lg bg-white/5 p-2 text-xs text-white/60">{s.iz.map((i, n) => <p key={n}>{trTarih(i.t)} · {i.kim} · {i.ozet}</p>)}</div>}
              {duzelt === s.id && (
                <div className="mt-2">
                  <SatirFormu
                    ilk={{ aciklama: s.aciklama, tutar: String(s.tutar).replace(".", ","), tarih: s.tarih ?? "", siklik: s.siklik ?? "TEK", isKonusu: s.isKonusu ?? "", muvekkil: s.muvekkil ?? "", karsiTaraf: s.karsiTaraf ?? "", dosyaBilgisi: s.dosyaBilgisi ?? "" }}
                    bekliyor={bekliyor}
                    vazgec={() => setDuzelt(null)}
                    kaydet={(g) => calistir(() => satirDuzelt(s.id, g), () => setDuzelt(null))}
                  />
                </div>
              )}
            </div>
          ))}
          {satirlar.length === 0 && <p className="glass rounded-xl p-4 text-center text-sm text-white/45">Henüz harcama satırı yok.</p>}
        </div>
      )}

      <div className={`glass overflow-x-auto rounded-xl ${gorunum !== "tablo" ? "hidden" : ""}`}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-white/50">
            <tr>
              <th className="px-3 py-2">Tarih</th>
              <th className="px-3 py-2">Masraf çeşidi</th>
              <th className="px-3 py-2">Sıklık</th>
              <th className="px-3 py-2">İşin konusu / dosya</th>
              <th className="px-3 py-2 text-right">Tutar</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map((s) => (
              <>
                <tr key={s.id} className={`border-t border-white/10 ${s.iptal ? "opacity-45 line-through" : ""}`}>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {s.tarih ? new Date(s.tarih).toLocaleDateString("tr-TR") : "—"}
                    {s.teyitGerekli && !s.iptal && <span className="ml-1 rounded-full border border-amber-400/50 px-1.5 text-[10px] text-amber-300">teyit</span>}
                  </td>
                  <td className="px-3 py-2">
                    {s.isTuru && <span className="mr-1 rounded-full border border-sky-400/40 px-1.5 text-[10px] text-sky-300">{turBul(s.isTuru)?.ad}</span>}
                    {s.aciklama}
                    {s.dokum.length > 0 && <button onClick={() => setDokumAcik(dokumAcik === s.id ? null : s.id)} className="ml-2 text-xs text-white/50 hover:text-white">döküm ({s.dokum.length})</button>}
                  </td>
                  <td className="px-3 py-2 text-white/60">{s.siklik === "TEKRAR" ? "Tekrar eden" : s.siklik === "TEK" ? "Tek seferlik" : ""}</td>
                  <td className="px-3 py-2 text-white/60">{[s.isKonusu, s.muvekkil, s.karsiTaraf, s.dosyaBilgisi].filter(Boolean).join(" · ")}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{TL(s.tutar)}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                    {eylemler(s)}
                  </td>
                </tr>
                {dokumAcik === s.id && (
                  <tr key={s.id + "k"} className="bg-white/5 text-xs text-white/70">
                    <td colSpan={6} className="px-3 py-2">
                      {s.dokum.map((d, n) => (
                        <p key={n}>{d.kalem}: <b>{TL(d.tutar)}</b>{d.not ? ` · ${d.not}` : ""}</p>
                      ))}
                    </td>
                  </tr>
                )}
                {izAcik === s.id && (
                  <tr key={s.id + "iz"} className="bg-white/5 text-xs text-white/60">
                    <td colSpan={6} className="px-3 py-2">
                      {s.iz.map((i, n) => (
                        <p key={n}>{trTarih(i.t)} · {i.kim} · {i.ozet}</p>
                      ))}
                    </td>
                  </tr>
                )}
                {duzelt === s.id && (
                  <tr key={s.id + "d"}>
                    <td colSpan={6} className="p-2">
                      <SatirFormu
                        ilk={{ aciklama: s.aciklama, tutar: String(s.tutar).replace(".", ","), tarih: s.tarih ?? "", siklik: s.siklik ?? "TEK", isKonusu: s.isKonusu ?? "", muvekkil: s.muvekkil ?? "", karsiTaraf: s.karsiTaraf ?? "", dosyaBilgisi: s.dosyaBilgisi ?? "" }}
                        bekliyor={bekliyor}
                        vazgec={() => setDuzelt(null)}
                        kaydet={(g) => calistir(() => satirDuzelt(s.id, g), () => setDuzelt(null))}
                      />
                    </td>
                  </tr>
                )}
              </>
            ))}
            {satirlar.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-white/45">Henüz harcama satırı yok.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!kilitli && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {IS_TURLERI.filter((t) => t.k !== "DIGER").map((t) => (
            <button key={t.k} onClick={() => setPanel(yeniPanel(t.k))} className={DUGME}>{t.dugme}</button>
          ))}
          <button onClick={() => setYeniAcik(!yeniAcik)} className={DUGME}>+ Başka masraf (tek tutar)</button>
          <button
            disabled={bekliyor}
            onClick={() =>
              calistir(async () => {
                const s = await tekrarEdenleriGetir(foy.id);
                setBilgi(s.hata ? "" : `${s.eklenen ?? 0} tekrar eden kalem getirildi (tarihleri teyit bekler).`);
                return s;
              })
            }
            className={DUGME}
          >
            Önceki aydan tekrar edenleri getir
          </button>
          <button onClick={() => setTeslimAcik(!teslimAcik)} className={DUGME_ANA}>Föyü teslim et</button>
        </div>
      )}
      {kilitli && (
        <div className="mt-3">
          <button disabled={bekliyor} onClick={() => window.confirm("Teslim geri alınsın ve föy yeniden düzenlenebilsin mi?") && calistir(() => teslimiGeriAl(foy.id))} className={DUGME}>Teslimi geri al</button>
        </div>
      )}
      {bilgi && <p className="mt-2 text-xs text-emerald-300">{bilgi}</p>}
      {hata && <p className="mt-2 text-sm text-red-300">{hata}</p>}

      {panel && <MasrafPaneli key={panel.satirId ?? "yeni" + panel.tur.k} foyId={foy.id} baslangic={panel} kapat={() => setPanel(null)} />}
      {yeniAcik && !kilitli && (
        <div className="mt-2">
          <SatirFormu ilk={BOS} bekliyor={bekliyor} vazgec={() => setYeniAcik(false)} kaydet={(g) => calistir(() => satirEkle(foy.id, g), () => setYeniAcik(false))} />
        </div>
      )}
      {teslimAcik && !kilitli && (
        <div className="glass mt-2 grid gap-2 rounded-xl p-3 sm:grid-cols-3">
          <p className="text-sm text-white/80 sm:col-span-3">
            Teslimde güncel avans <b>{TL(durum.bakiye)}</b> olarak dondurulur. {teyit > 0 && <span className="text-amber-300">{teyit} satırın tarihi teyit bekliyor (teslim yine yapılabilir).</span>}
          </p>
          <input value={alan} onChange={(e) => setAlan(e.target.value)} placeholder="Teslim alan kişi" className={GIRDI} />
          <input value={baglanti} onChange={(e) => setBaglanti(e.target.value)} placeholder="Teslim bağlantısı (Telegram vb., ops.)" className={`${GIRDI} sm:col-span-2`} />
          <div>
            <button disabled={bekliyor} onClick={() => calistir(() => teslimEt(foy.id, alan, baglanti), () => setTeslimAcik(false))} className={DUGME_ANA}>Teslim et</button>
          </div>
        </div>
      )}

      <details className="mt-4 text-xs text-white/50">
        <summary className="cursor-pointer">Föy değişiklik izi</summary>
        {foy.iz.map((i, n) => (
          <p key={n}>{trTarih(i.t)} · {i.kim} · {i.ozet}</p>
        ))}
      </details>
    </div>
  );
}
