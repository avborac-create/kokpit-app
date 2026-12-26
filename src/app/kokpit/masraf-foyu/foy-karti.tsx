"use client";

import { useState } from "react";
import Link from "next/link";
import { finansOnayi, gorunumSec, satirDuzelt, satirEkle, teslimEt, teslimiGeriAl, tekrarEdenleriGetir, type SatirGirdisi } from "./actions";
import { TL } from "./hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "./ortak";
import { MasrafPaneli, yeniPanel, type PanelBaslangic } from "./masraf-paneli";
import { SatirAyrintisi, trZaman } from "./satir-ayrintisi";
import { GORUNUMLER, IS_TURLERI, turBul, type Gorunum } from "./sabitler";
import { AvansDokumu, type AvansSatiri } from "./avans-dokumu";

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
  finansSorunu: string | null;
  finansSorunEden: string | null;
  islendiEden: string | null;
};
export type Yetki = { sahip: boolean; finans: boolean; islemci: boolean };
export type FoyKarti = { id: string; durum: string; kisiAdi: string; finansOnaylayan: string | null; teslimAlan: string | null; teslimTarihi: string | null; teslimBaglanti: string | null; iz: { t: string; kim: string; ozet: string }[] };
export type Durum = { avans: number; onceki: number; buFoy: number; bakiye: number; donduruldu: boolean };

const BOS: SatirGirdisi = { aciklama: "", tutar: "", tarih: "", siklik: "TEK", isKonusu: "", muvekkil: "", karsiTaraf: "", dosyaBilgisi: "" };
const gun = (t: string | null) => (t ? new Date(t).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }) : "—");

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

function Rozetler({ s, sunuldu }: { s: SatirKarti; sunuldu: boolean }) {
  return (
    <>
      {s.teyitGerekli && !s.iptal && <span className="rounded-full border border-amber-400/50 px-1.5 text-[10px] text-amber-300">teyit</span>}
      {s.finansSorunu && !s.iptal && <span className="rounded-full border border-red-400/50 px-1.5 text-[10px] text-red-300">finans: sorun</span>}
      {sunuldu && !s.iptal && s.islendiEden && <span className="rounded-full border border-emerald-400/50 px-1.5 text-[10px] text-emerald-300">girildi</span>}
    </>
  );
}

export function FoyKartiEkrani({ foy, satirlar, durum, avanslar, yetki, gorunum: ilkGorunum, kisiler, varsayilanIslemci, donemler }: {
  foy: FoyKarti;
  satirlar: SatirKarti[];
  durum: Durum;
  avanslar: AvansSatiri[];
  yetki: Yetki;
  gorunum: Gorunum;
  kisiler: { id: string; ad: string }[];
  varsayilanIslemci: string;
  donemler: { id: string; ad: string; teslim: boolean }[];
}) {
  const { bekliyor, hata, calistir } = useEylem();
  const [gorunum, setGorunum] = useState<Gorunum>(ilkGorunum);
  const [acikSatir, setAcikSatir] = useState<string | null>(null);
  const [duzelt, setDuzelt] = useState<string | null>(null);
  const [yeniAcik, setYeniAcik] = useState(false);
  const [teslimAcik, setTeslimAcik] = useState(false);
  const [islemci, setIslemci] = useState(varsayilanIslemci);
  const [baglanti, setBaglanti] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [panel, setPanel] = useState<PanelBaslangic | null>(null);

  const sunuldu = foy.durum === "TESLIM";
  const gecerli = satirlar.filter((s) => !s.iptal);
  const teyit = gecerli.filter((s) => s.teyitGerekli).length;
  const sorun = gecerli.filter((s) => s.finansSorunu).length;
  const secili = satirlar.find((s) => s.id === acikSatir);
  const duzeltilen = satirlar.find((s) => s.id === duzelt);
  const adim = !sunuldu ? 1 : foy.finansOnaylayan ? 3 : 2;

  function duzeltmeyiAc(s: SatirKarti) {
    setAcikSatir(null);
    const tur = turBul(s.isTuru);
    if (!tur) return setDuzelt(s.id);
    setPanel({ satirId: s.id, tur, tarih: s.tarih ?? "", aciklama: s.aciklama, dosyaBilgisi: s.dosyaBilgisi ?? "", muvekkil: s.muvekkil ?? "", karsiTaraf: s.karsiTaraf ?? "", isKonusu: s.isKonusu ?? "", // Dokumsuz turlu satirda mevcut tutar tek kalem olarak gelir (yoksa panel kaydedilemez).
      dokum: (s.dokum.length ? s.dokum : [{ kalem: s.aciklama, tutar: s.tutar, not: null }]).map((d) => ({ kalem: d.kalem, tutar: String(d.tutar).replace(".", ","), not: d.not ?? "" })) });
  }

  const kart = (s: SatirKarti) => (
    <button key={s.id} onClick={() => setAcikSatir(s.id)} className={`glass block w-full rounded-xl p-3 text-left ${s.iptal ? "opacity-45 line-through" : ""}`}>
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium text-white">{s.aciklama}</span>
        <b className="whitespace-nowrap">{TL(s.tutar)}</b>
      </span>
      <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-white/55">
        <span>{[gun(s.tarih), turBul(s.isTuru)?.ad, s.muvekkil, s.dosyaBilgisi].filter(Boolean).join(" · ")}</span>
        <Rozetler s={s} sunuldu={sunuldu} />
      </span>
    </button>
  );

  // Cep Foyu: gunlere gore; Is Kartlari: is turune gore, grup toplamiyla.
  const gruplar = (anahtar: (s: SatirKarti) => string) => {
    const m = new Map<string, SatirKarti[]>();
    for (const s of satirlar) m.set(anahtar(s), [...(m.get(anahtar(s)) ?? []), s]);
    return [...m].map(([ad, l]) => (
      <section key={ad}>
        <h3 className="mb-1 mt-3 flex justify-between px-1 text-xs uppercase tracking-wide text-white/45">
          <span>{ad}</span>
          <span>{TL(l.filter((s) => !s.iptal).reduce((a, s) => a + s.tutar, 0))}</span>
        </h3>
        <div className="grid gap-2">{l.map(kart)}</div>
      </section>
    ));
  };

  const TH = "border-b border-r border-white/10 px-2 py-2 text-left font-medium";
  const TD = "border-b border-r border-white/10 px-2 py-2.5 whitespace-nowrap";

  return (
    <div>
      {/* Foy basligi: Sheets'teki sira */}
      <div className="glass mb-3 divide-y divide-white/10 overflow-hidden rounded-xl text-sm">
        <p className="flex justify-between gap-2 px-3 py-2"><span className="text-white/60">Masrafı yapan</span><span>{foy.kisiAdi}</span></p>
        <AvansDokumu toplamTutar={durum.avans} avanslar={avanslar} />
        <p className="flex justify-between gap-2 px-3 py-2"><span className="text-white/60">Önceki föylerin harcaması</span><span>{TL(durum.onceki)}</span></p>
        <p className="flex justify-between gap-2 px-3 py-2"><span className="text-white/60">Bu föyün harcaması</span><span>{TL(durum.buFoy)}</span></p>
        <p className="flex justify-between gap-2 px-3 py-2.5"><span className="text-white/60">{sunuldu ? "Sunumdaki mevcut avans" : "Mevcut avans (anlık)"}</span><b className={`text-lg ${durum.bakiye < 0 ? "text-red-300" : "text-emerald-300"}`}>{TL(durum.bakiye)}</b></p>
      </div>
      {durum.bakiye < 0 && <p className="mb-3 text-xs text-red-200">Avans aşıldı: büro {TL(-durum.bakiye)} borçlu görünüyor.</p>}

      <ol className="mb-3 flex flex-wrap items-center gap-1 text-xs">
        {["Giriş", "Onay ve sunum", "Finans onayı"].map((a, i) => (
          <li key={a} className={`rounded-full border px-2 py-1 ${i < adim ? "border-emerald-400/40 text-emerald-300" : i === adim ? "border-amber-400/60 text-amber-300" : "border-white/15 text-white/40"}`}>{i < adim ? "✓ " : `${i + 1} `}{a}</li>
        ))}
        {sorun > 0 && <li className="rounded-full border border-red-400/50 px-2 py-1 text-red-300">{sorun} kalemde sorun</li>}
      </ol>
      {sunuldu && (
        <p className="mb-3 text-xs text-white/55">
          Sunulan: {foy.teslimAlan} · {foy.teslimTarihi && trZaman(foy.teslimTarihi)}
          {foy.finansOnaylayan && ` · Onaylayan: ${foy.finansOnaylayan}`}
          {foy.teslimBaglanti && (
            <>
              {" · "}
              <a href={foy.teslimBaglanti} target="_blank" rel="noreferrer" className="underline">teslim bağlantısı</a>
            </>
          )}
        </p>
      )}

      <div className="mb-2 flex gap-1" role="group" aria-label="Görünüm">
        {GORUNUMLER.map((g) => (
          <button
            key={g.k}
            aria-pressed={gorunum === g.k}
            onClick={() => {
              setGorunum(g.k);
              void gorunumSec(g.k);
            }}
            className={`rounded-full border px-3 py-1.5 text-xs ${gorunum === g.k ? "border-white/50 bg-white/15 text-white" : "border-white/15 text-white/55"}`}
          >
            {g.ad}
          </button>
        ))}
      </div>

      {gorunum === "TABLO" && (
        <div className="glass overflow-x-auto rounded-xl">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead className="text-xs text-white/55">
              <tr>
                <th className={`${TH} sticky left-0 z-10 bg-slate-900`}>Tarih · Tutar</th>
                {["Masraf çeşidi", "İşin konusu", "Müvekkil", "Karşı taraf", "Esas / talimat", "Durum"].map((b) => (
                  <th key={b} className={TH}>{b}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {satirlar.map((s) => (
                <tr key={s.id} onClick={() => setAcikSatir(s.id)} className={`cursor-pointer hover:bg-white/5 ${s.iptal ? "opacity-45 line-through" : ""}`}>
                  <td className={`${TD} sticky left-0 z-10 bg-slate-900`}>
                    <button className="flex gap-2" aria-label={`${s.aciklama} ayrıntısı`}>
                      <span className="text-white/55">{gun(s.tarih)}</span>
                      <b>{TL(s.tutar)}</b>
                    </button>
                  </td>
                  <td className={TD}>{s.aciklama}</td>
                  <td className={TD}>{s.isKonusu ?? turBul(s.isTuru)?.ad}</td>
                  <td className={TD}>{s.muvekkil}</td>
                  <td className={TD}>{s.karsiTaraf}</td>
                  <td className={TD}>{s.dosyaBilgisi}</td>
                  <td className={TD}><span className="flex gap-1"><Rozetler s={s} sunuldu={sunuldu} /></span></td>
                </tr>
              ))}
              {satirlar.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-6 text-white/45">Henüz harcama satırı yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {gorunum === "CEP" && gruplar((s) => (s.tarih ? new Date(s.tarih).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) : "Tarihsiz"))}
      {gorunum === "IS" && gruplar((s) => turBul(s.isTuru)?.ad ?? "Diğer")}

      {donemler.length > 1 && (
        <nav className="mt-2 flex gap-1 overflow-x-auto pb-1 text-xs" aria-label="Dönemler">
          {donemler.map((d) => (
            <Link key={d.id} href={`/kokpit/masraf-foyu/${d.id}`} ref={d.id === foy.id ? (e) => e?.scrollIntoView({ block: "nearest", inline: "center" }) : undefined} className={`whitespace-nowrap rounded-b-lg border border-white/10 px-3 py-1.5 ${d.id === foy.id ? "border-b-2 border-b-emerald-400 bg-white/10 text-white" : "text-white/50"}`}>
              {d.ad}{d.teslim ? " ✓" : ""}
            </Link>
          ))}
        </nav>
      )}

      {!sunuldu && yetki.sahip && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {IS_TURLERI.filter((t) => t.k !== "DIGER").map((t) => (
            <button key={t.k} onClick={() => setPanel(yeniPanel(t.k))} className={DUGME}>+ {t.ad}</button>
          ))}
          <button onClick={() => setYeniAcik(!yeniAcik)} className={DUGME}>+ Tek tutar</button>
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
            Tekrar edenleri getir
          </button>
          <button onClick={() => setTeslimAcik(!teslimAcik)} className={`${DUGME_ANA} w-full py-3 sm:w-auto sm:py-1.5`}>Onayla ve sun</button>
        </div>
      )}
      {sunuldu && (
        <div className="mt-3 flex flex-wrap gap-2">
          {yetki.finans && !foy.finansOnaylayan && (
            <button disabled={bekliyor || sorun > 0} onClick={() => calistir(() => finansOnayi(foy.id, true))} className={DUGME_ANA}>Finans onayı ver</button>
          )}
          {yetki.finans && foy.finansOnaylayan && (
            <button disabled={bekliyor} onClick={() => calistir(() => finansOnayi(foy.id, false))} className={DUGME}>Onayı geri al</button>
          )}
          {(yetki.finans || (yetki.sahip && !foy.finansOnaylayan)) && (
            <button disabled={bekliyor} onClick={() => window.confirm("Sunum geri alınsın ve föy yeniden düzenlenebilsin mi?") && calistir(() => teslimiGeriAl(foy.id))} className={DUGME}>Sunumu geri al</button>
          )}
        </div>
      )}
      {bilgi && <p className="mt-2 text-xs text-emerald-300">{bilgi}</p>}
      {hata && <p className="mt-2 text-sm text-red-300">{hata}</p>}

      {secili && <SatirAyrintisi key={secili.id} s={secili} sunuldu={sunuldu} yetki={yetki} duzelt={() => duzeltmeyiAc(secili)} kapat={() => setAcikSatir(null)} />}
      {panel && <MasrafPaneli key={panel.satirId ?? "yeni" + panel.tur.k} foyId={foy.id} baslangic={panel} kapat={() => setPanel(null)} />}
      {duzeltilen && (
        <div className="mt-2" ref={(e) => e?.scrollIntoView({ block: "nearest" })}>
          <SatirFormu
            key={duzeltilen.id}
            ilk={{ aciklama: duzeltilen.aciklama, tutar: String(duzeltilen.tutar).replace(".", ","), tarih: duzeltilen.tarih ?? "", siklik: duzeltilen.siklik ?? "TEK", isKonusu: duzeltilen.isKonusu ?? "", muvekkil: duzeltilen.muvekkil ?? "", karsiTaraf: duzeltilen.karsiTaraf ?? "", dosyaBilgisi: duzeltilen.dosyaBilgisi ?? "" }}
            bekliyor={bekliyor}
            vazgec={() => setDuzelt(null)}
            kaydet={(g) => calistir(() => satirDuzelt(duzeltilen.id, g), () => setDuzelt(null))}
          />
        </div>
      )}
      {yeniAcik && !sunuldu && (
        <div className="mt-2">
          <SatirFormu ilk={BOS} bekliyor={bekliyor} vazgec={() => setYeniAcik(false)} kaydet={(g) => calistir(() => satirEkle(foy.id, g), () => setYeniAcik(false))} />
        </div>
      )}
      {teslimAcik && !sunuldu && (
        <div className="glass mt-2 grid gap-2 rounded-xl p-3 sm:grid-cols-2">
          <p className="text-sm text-white/80 sm:col-span-2">
            Onayınızla föy sunulur; mevcut avans <b>{TL(durum.bakiye)}</b> olarak sabitlenir, finans yetkilisine onay görevi düşer. {teyit > 0 && <span className="text-amber-300">{teyit} satırın tarihi teyit bekliyor (yine sunulabilir).</span>}
          </p>
          <label className="text-xs text-white/60">Veri girişini yapacak kişi
            <select value={islemci} onChange={(e) => setIslemci(e.target.value)} className={`${GIRDI} mt-1 block w-full`}>
              <option value="" className="bg-slate-900">Seçin</option>
              {kisiler.map((k) => (
                <option key={k.id} value={k.id} className="bg-slate-900">{k.ad}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-white/60">Teslim bağlantısı (Telegram vb., isteğe bağlı)
            <input value={baglanti} onChange={(e) => setBaglanti(e.target.value)} className={`${GIRDI} mt-1 block w-full`} />
          </label>
          <div>
            <button disabled={bekliyor || !islemci} onClick={() => calistir(() => teslimEt(foy.id, islemci, baglanti), () => setTeslimAcik(false))} className={DUGME_ANA}>Onaylıyorum, sun</button>
          </div>
        </div>
      )}

      <details className="mt-4 text-xs text-white/50">
        <summary className="cursor-pointer">Föy değişiklik izi</summary>
        {foy.iz.map((i, n) => (
          <p key={n}>{trZaman(i.t)} · {i.kim} · {i.ozet}</p>
        ))}
      </details>
    </div>
  );
}
