"use client";

import { useRef, useState } from "react";
import { finansOnayi, gorunumSec, satirDuzelt, satirEkle, teslimEt, teslimiGeriAl, tekrarEdenleriGetir, type SatirGirdisi } from "./actions";
import { aciklamadanTarih, TL } from "./hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "./ortak";
import { MasrafPaneli, yeniPanel, type PanelBaslangic } from "./masraf-paneli";
import { SatirAyrintisi, trZaman } from "./satir-ayrintisi";
import { GORUNUMLER, IS_TURLERI, turBul, type Gorunum } from "./sabitler";
import { AvansDokumu, type AvansSatiri } from "./avans-dokumu";
import { Yazi } from "@/core/yazi-duzenleme/yazi-baglami";

export type SatirKarti = {
  id: string;
  tarih: string | null; // yyyy-mm-dd
  aciklama: string;
  tutar: number;
  siklik: string | null;
  isTuru: string | null;
  dokum: { kalem: string; tutar: number; not: string | null }[];
  anaTur: string | null;
  altTur: string | null;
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
export type Durum = { devreden: number; alinan: number; mevcut: number; buFoy: number; bakiye: number; donduruldu: boolean };

export type Tur = { id: string; ad: string; ustId: string | null };
const BOS: SatirGirdisi = { aciklama: "", tutar: "", tarih: "", siklik: "TEK", anaTur: "", altTur: "", isKonusu: "", muvekkil: "", karsiTaraf: "", dosyaBilgisi: "" };
const gun = (t: string | null) => (t ? new Date(t).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }) : "—");

// Acilir listeden secilir; listede yoksa "Elle yaz" ile yazilir.
function TurAlani({ etiket, deger, secenekler, degistir }: { etiket: string; deger: string; secenekler: string[]; degistir: (v: string) => void }) {
  const [elle, setElle] = useState(false);
  const alan = `${GIRDI} mt-1 block w-full`;
  const yaziyor = elle || secenekler.length === 0;
  return (
    <label className="text-xs text-white/60">
      {etiket}
      {yaziyor ? (
        <input value={deger} onChange={(e) => degistir(e.target.value)} className={alan} />
      ) : (
        <select value={deger} onChange={(e) => (e.target.value === "__elle" ? (setElle(true), degistir("")) : degistir(e.target.value))} className={alan}>
          <option value="" className="bg-slate-900">Seçin</option>
          {(deger && !secenekler.includes(deger) ? [deger, ...secenekler] : secenekler).map((x) => (
            <option key={x} value={x} className="bg-slate-900">{x}</option>
          ))}
          <option value="__elle" className="bg-slate-900">Elle yaz…</option>
        </select>
      )}
    </label>
  );
}

// Excel foyundeki sutun sirasiyla, alt alta. "Kaydet ve benzerini gir" alanlari korur, yalniz tutari bosaltir.
function SatirFormu({ ilk, kaydet, benzeriIcinKaydet, vazgec, bekliyor, turler, turDuzenleyici }: { ilk: SatirGirdisi; kaydet: (g: SatirGirdisi) => void; benzeriIcinKaydet?: (g: SatirGirdisi, sonra: () => void) => void; vazgec?: () => void; bekliyor: boolean; turler: Tur[]; turDuzenleyici?: React.ReactNode }) {
  const [g, setG] = useState<SatirGirdisi>(ilk);
  const tutarKutusu = useRef<HTMLInputElement>(null);
  const al = (k: keyof SatirGirdisi) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setG({ ...g, [k]: e.target.value });
  const alan = `${GIRDI} mt-1 block w-full min-w-0`;
  const ET = "min-w-0 text-xs text-white/60";
  const analar = turler.filter((t) => !t.ustId);
  const seciliAna = analar.find((t) => t.ad === g.anaTur);
  return (
    <div className="grid grid-cols-1 gap-2 rounded-lg bg-white/5 p-3 sm:max-w-md">
      <label className={ET}>Masraf tarihi<input type="date" value={g.tarih ?? ""} onChange={al("tarih")} className={`${alan} appearance-none`} /></label>
      <label className={ET}>Masraf miktarı (₺)<input ref={tutarKutusu} inputMode="decimal" value={g.tutar} onChange={al("tutar")} className={alan} /></label>
      <TurAlani key={`ana-${analar.length}`} etiket="Masraf ana türü" deger={g.anaTur ?? ""} secenekler={analar.map((t) => t.ad)} degistir={(v) => setG((x) => ({ ...x, anaTur: v, altTur: "" }))} />
      <TurAlani key={`alt-${seciliAna?.id ?? "elle"}`} etiket="Masraf alt türü" deger={g.altTur ?? ""} secenekler={turler.filter((t) => seciliAna && t.ustId === seciliAna.id).map((t) => t.ad)} degistir={(v) => setG((x) => ({ ...x, altTur: v }))} />
      {turDuzenleyici}
      <label className={ET}>Masraf çeşidi / açıklama (boşsa tür yazılır)<input value={g.aciklama} onChange={al("aciklama")} className={alan} /></label>
      <label className={ET}>Masraf sıklığı
        <select value={g.siklik ?? "TEK"} onChange={al("siklik")} className={alan}>
          <option value="TEK" className="bg-slate-900">Tek sefer</option>
          <option value="TEKRAR" className="bg-slate-900">Tekrar eden</option>
        </select>
      </label>
      <label className={ET}>İşin konusu<input value={g.isKonusu ?? ""} onChange={al("isKonusu")} className={alan} /></label>
      <label className={ET}>Müvekkil<input value={g.muvekkil ?? ""} onChange={al("muvekkil")} className={alan} /></label>
      <label className={ET}>Karşı taraf<input value={g.karsiTaraf ?? ""} onChange={al("karsiTaraf")} className={alan} /></label>
      <label className={ET}>Dosya bilgisi (esas / talimat no)<input value={g.dosyaBilgisi ?? ""} onChange={al("dosyaBilgisi")} className={alan} /></label>
      <div className="flex flex-wrap gap-2">
        <button disabled={bekliyor} onClick={() => kaydet(g)} className={DUGME_ANA}>Kaydet</button>
        {benzeriIcinKaydet && (
          <button
            disabled={bekliyor}
            onClick={() => benzeriIcinKaydet(g, () => { setG((x) => ({ ...x, tutar: "" })); tutarKutusu.current?.focus(); })}
            className={DUGME_ANA}
          >
            Kaydet ve benzerini gir
          </button>
        )}
        {vazgec && <button onClick={vazgec} className={DUGME}>Kapat</button>}
      </div>
    </div>
  );
}

function Rozetler({ s, sunuldu }: { s: SatirKarti; sunuldu: boolean }) {
  return (
    <>
      {s.teyitGerekli && s.tarih && !s.iptal && <span className="rounded-full border border-amber-400/50 px-1.5 text-[10px] text-amber-300">teyit</span>}
      {s.finansSorunu && !s.iptal && <span className="rounded-full border border-red-400/50 px-1.5 text-[10px] text-red-300">finans: sorun</span>}
      {sunuldu && !s.iptal && s.islendiEden && <span className="rounded-full border border-emerald-400/50 px-1.5 text-[10px] text-emerald-300">girildi</span>}
    </>
  );
}

export function FoyKartiEkrani({ turler, turDuzenleyici, donem, foy, satirlar, durum, avanslar, yetki, gorunum: ilkGorunum, kisiler, varsayilanIslemci }: {
  turler: Tur[];
  turDuzenleyici?: React.ReactNode;
  donem: string;
  foy: FoyKarti;
  satirlar: SatirKarti[];
  durum: Durum;
  avanslar: AvansSatiri[];
  yetki: Yetki;
  gorunum: Gorunum;
  kisiler: { id: string; ad: string }[];
  varsayilanIslemci: string;
}) {
  const { bekliyor, hata, calistir } = useEylem();
  const [gorunum, setGorunum] = useState<Gorunum>(ilkGorunum);
  const [acikSatir, setAcikSatir] = useState<string | null>(null);
  const [duzelt, setDuzelt] = useState<string | null>(null);
  // Acik ekleme formunun ilk degerleri (null = kapali); "Benzerini gir" mevcut satirdan doldurur.
  const [yeni, setYeni] = useState<{ no: number; ilk: SatirGirdisi } | null>(null);
  const [eklenen, setEklenen] = useState(0);
  const [eskiden, setEskiden] = useState(true); // tarih sirasi: eskiden yeniye (yakin tarihli altta)
  const [teslimAcik, setTeslimAcik] = useState(false);
  const [islemci, setIslemci] = useState(varsayilanIslemci);
  const [baglanti, setBaglanti] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [turAcik, setTurAcik] = useState(false);
  const [panel, setPanel] = useState<PanelBaslangic | null>(null);

  const sunuldu = foy.durum === "TESLIM";
  const gecerli = satirlar.filter((s) => !s.iptal);
  // Excel'de gunu yazili olmayan (aylik tekrar eden) kalemlerde foyun ayi gosterilir.
  const tarihYazisi = (s: SatirKarti) => {
    const t = s.tarih ?? aciklamadanTarih(s.aciklama);
    // Tek biçim: gg.aa.yy. Günü yazılı olmayan aylık kalemde gün yerine "--" yazılır.
    return t ? `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(2, 4)}` : `--.${donem.slice(5, 7)}.${donem.slice(2, 4)}`;
  };
  // Gunu yazili olmayan aylik kalem, ayin basinda sayilir.
  const siraTarihi = (s: SatirKarti) => s.tarih ?? aciklamadanTarih(s.aciklama) ?? `${donem}-00`;
  const sirali = [...satirlar].sort((a, b) => (eskiden ? 1 : -1) * siraTarihi(a).localeCompare(siraTarihi(b)));
  const bugun = () => new Date().toLocaleDateString("sv-SE");
  const benzeriniAc = (s: SatirKarti) => {
    setAcikSatir(null);
    setTurAcik(false);
    setTeslimAcik(false);
    setEklenen(0);
    setYeni((y) => ({ no: (y?.no ?? 0) + 1, ilk: { aciklama: s.aciklama, tutar: String(s.tutar).replace(".", ","), tarih: s.tarih ?? bugun(), siklik: s.siklik ?? "TEK", anaTur: s.anaTur ?? "", altTur: s.altTur ?? "", isKonusu: s.isKonusu ?? "", muvekkil: s.muvekkil ?? "", karsiTaraf: s.karsiTaraf ?? "", dosyaBilgisi: s.dosyaBilgisi ?? "" } }));
  };
  const sorun = gecerli.filter((s) => s.finansSorunu).length;
  const secili = satirlar.find((s) => s.id === acikSatir);
  const duzeltilen = satirlar.find((s) => s.id === duzelt);
  const durumYazisi = !sunuldu ? null : sorun > 0 ? [`${sorun} kalemde sorun var`, "text-red-300"] : foy.finansOnaylayan ? ["Finans onayladı", "text-emerald-300"] : ["Verildi, finans onayı bekliyor", "text-sky-300"];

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
    for (const s of sirali) m.set(anahtar(s), [...(m.get(anahtar(s)) ?? []), s]);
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
      <div className="mb-3 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 text-sm">
        <p className="flex justify-between gap-2 px-3 py-2"><span className="text-white/60"><Yazi k="masraf.devreden" v="Devreden avans" /></span><b className={durum.devreden < 0 ? "text-red-300" : ""}>{TL(durum.devreden)}</b></p>
        <AvansDokumu toplamTutar={durum.alinan} avanslar={avanslar} />
        <p className="flex justify-between gap-2 px-3 py-2"><span className="text-white/60"><Yazi k="masraf.uzerinde" v="Üzerindeki avans" /></span><b className={durum.mevcut < 0 ? "text-red-300" : ""}>{TL(durum.mevcut)}</b></p>
      </div>

      {!sunuldu && yetki.sahip && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button onClick={() => { setTeslimAcik(!teslimAcik); setTurAcik(false); setYeni(null); }} disabled={gecerli.length === 0} className={`${DUGME_ANA} px-5 py-2.5`}>Föyümü ver</button>
          <button onClick={() => { setYeni(yeni ? null : { no: 0, ilk: { ...BOS, tarih: bugun() } }); setEklenen(0); setTurAcik(false); setTeslimAcik(false); }} aria-expanded={!!yeni} className={`${DUGME} py-2.5`}>+ Harcama ekle</button>
        </div>
      )}
      {yeni && !sunuldu && (
        <div className="mb-3" ref={(e) => { if (e && yeni.no > 0 && !e.dataset.kaydi) { e.dataset.kaydi = "1"; e.scrollIntoView({ block: "start" }); } }}>
          {eklenen > 0 && <p className="mb-1 text-xs text-emerald-300">{eklenen} masraf kaydedildi. Değişen alanı yazıp yine kaydedin.</p>}
          <SatirFormu
            key={yeni.no}
            ilk={yeni.ilk}
            turler={turler}
            turDuzenleyici={turDuzenleyici}
            bekliyor={bekliyor}
            vazgec={() => setYeni(null)}
            kaydet={(g) => calistir(() => satirEkle(foy.id, g), () => setYeni(null))}
            benzeriIcinKaydet={(g, sonra) => calistir(() => satirEkle(foy.id, g), () => { setEklenen((n) => n + 1); sonra(); })}
          />
          <button onClick={() => { setYeni(null); setTurAcik(true); }} className="mt-2 text-xs text-sky-300">Duruşma, haciz, saha ya da büro masrafını kalem kalem gir / tekrar edenleri getir</button>
        </div>
      )}
      {turAcik && !sunuldu && (
        <div className="mb-2 flex flex-wrap gap-2 rounded-lg bg-white/5 p-2">
          {IS_TURLERI.filter((t) => t.k !== "DIGER").map((t) => (
            <button key={t.k} onClick={() => { setTurAcik(false); setPanel(yeniPanel(t.k)); }} className={DUGME}>{t.ad}</button>
          ))}
          <button
            disabled={bekliyor}
            onClick={() =>
              calistir(async () => {
                const s = await tekrarEdenleriGetir(foy.id);
                setBilgi(s.hata ? "" : `${s.eklenen ?? 0} tekrar eden kalem getirildi (tarihleri teyit bekler).`);
                if (!s.hata) setTurAcik(false);
                return s;
              })
            }
            className={DUGME}
          >
            Tekrar edenleri getir
          </button>
        </div>
      )}
      {teslimAcik && !sunuldu && (
        <div className="mb-3 grid gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 sm:grid-cols-2">
          <label className="text-xs text-white/70">Veri girişini kim yapacak?
            <select value={islemci} onChange={(e) => setIslemci(e.target.value)} className={`${GIRDI} mt-1 block w-full`}>
              <option value="" className="bg-slate-900">Seçin</option>
              {kisiler.map((k) => (
                <option key={k.id} value={k.id} className="bg-slate-900">{k.ad}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-white/70">Bağlantı (isteğe bağlı)
            <input value={baglanti} onChange={(e) => setBaglanti(e.target.value)} placeholder="Telegram vb." className={`${GIRDI} mt-1 block w-full`} />
          </label>
          <div className="flex gap-2">
            <button disabled={bekliyor || !islemci} onClick={() => calistir(() => teslimEt(foy.id, islemci, baglanti), () => setTeslimAcik(false))} className={DUGME_ANA}>Onaylıyorum, ver</button>
            <button onClick={() => setTeslimAcik(false)} className={DUGME}>Vazgeç</button>
          </div>
        </div>
      )}
      {durumYazisi && (
        <p className="mb-2 text-sm">
          <b className={durumYazisi[1]}>{durumYazisi[0]}</b>
          <span className="ml-2 text-xs text-white/50">
            {foy.teslimAlan} · {foy.teslimTarihi && trZaman(foy.teslimTarihi)}
            {foy.teslimBaglanti && (
              <>
                {" · "}
                <a href={foy.teslimBaglanti} target="_blank" rel="noreferrer" className="underline">bağlantı</a>
              </>
            )}
          </span>
        </p>
      )}
      {sunuldu && (
        <div className="mb-2 flex flex-wrap gap-2">
          {yetki.finans && !foy.finansOnaylayan && (
            <button disabled={bekliyor || sorun > 0} onClick={() => calistir(() => finansOnayi(foy.id, true))} className={DUGME_ANA}>Finans onayı ver</button>
          )}
          {yetki.finans && foy.finansOnaylayan && (
            <button disabled={bekliyor} onClick={() => calistir(() => finansOnayi(foy.id, false))} className={DUGME}>Onayı geri al</button>
          )}
          {(yetki.finans || (yetki.sahip && !foy.finansOnaylayan)) && (
            <button disabled={bekliyor} onClick={() => window.confirm("Föy geri alınsın ve yeniden düzenlenebilsin mi?") && calistir(() => teslimiGeriAl(foy.id))} className={DUGME}>Geri al</button>
          )}
        </div>
      )}
      {bilgi && <p className="mb-2 text-xs text-emerald-300">{bilgi}</p>}
      {hata && <p className="mb-2 text-sm text-red-300">{hata}</p>}

      {gorunum === "TABLO" && (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead className="text-xs text-white/55">
              <tr>
                <th className={TH}>
                  <button onClick={() => setEskiden(!eskiden)} className="whitespace-nowrap" title={eskiden ? "Eskiden yeniye (çevirmek için dokunun)" : "Yeniden eskiye (çevirmek için dokunun)"}>Tarih {eskiden ? "↑" : "↓"}</button>
                </th>
                {["Miktar", "Masraf çeşidi", "Sıklık", "İşin konusu", "Müvekkil", "Karşı taraf", "Dosya bilgisi", ""].map((b) => (
                  <th key={b} className={TH}>{b}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sirali.map((s) => (
                <tr key={s.id} onClick={() => setAcikSatir(s.id)} className={`cursor-pointer hover:bg-white/5 ${s.iptal ? "opacity-45 line-through" : ""}`}>
                  <td className={`${TD} text-white/60`}>{tarihYazisi(s)}</td>
                  <td className={`${TD} text-right font-semibold`}>
                    <button aria-label={`${s.aciklama} ayrıntısı`}>{TL(s.tutar)}</button>
                  </td>
                  <td className="min-w-40 border-b border-r border-white/10 px-2 py-2.5">
                    {s.anaTur && !(s.anaTur === s.aciklama && !s.altTur) && <span className="block text-[11px] text-sky-300">{[s.anaTur, s.altTur].filter((x) => x && x !== s.aciklama).join(" › ")}</span>}
                    {s.aciklama}
                  </td>
                  <td className={TD}>{s.siklik === "TEKRAR" ? "Tekrar eden" : s.siklik === "TEK" ? "Tek sefer" : ""}</td>
                  <td className={TD}>{s.isKonusu ?? turBul(s.isTuru)?.ad}</td>
                  <td className={TD}>{s.muvekkil}</td>
                  <td className={TD}>{s.karsiTaraf}</td>
                  <td className={TD}>{s.dosyaBilgisi}</td>
                  <td className={TD}><span className="flex gap-1"><Rozetler s={s} sunuldu={sunuldu} /></span></td>
                </tr>
              ))}
              {satirlar.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-6 text-white/45">Henüz harcama satırı yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {/* Toplama çıkarma düzeni: üzerindeki avanstan harcama düşülür, kalan harcama sonrası avans olur. */}
      <div className="mt-3 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 text-sm">
        <p className="flex justify-between gap-2 px-3 py-2"><span className="text-white/60">− <Yazi k="masraf.toplam" v="Toplam harcama" /></span><b>{TL(durum.buFoy)}</b></p>
        <p className="flex justify-between gap-2 bg-white/10 px-3 py-2"><span className="font-semibold">= <Yazi k="masraf.sonrasi" v="Harcama sonrası avans" /></span><b className={durum.bakiye < 0 ? "text-red-300" : "text-emerald-300"}>{TL(durum.bakiye)}</b></p>
      </div>
      {gorunum === "CEP" && gruplar((s) => (s.tarih ? new Date(s.tarih).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) : "Tarihsiz"))}
      {gorunum === "IS" && gruplar((s) => turBul(s.isTuru)?.ad ?? "Diğer")}


      <label className="mt-2 flex items-center justify-end gap-2 text-xs text-white/45">
        Görünüm
        <select
          value={gorunum}
          onChange={(e) => {
            const g = e.target.value as Gorunum;
            setGorunum(g);
            void gorunumSec(g);
          }}
          className={GIRDI}
        >
          {GORUNUMLER.map((g) => (
            <option key={g.k} value={g.k} className="bg-slate-900">{g.ad}</option>
          ))}
        </select>
      </label>

      {secili && <SatirAyrintisi key={secili.id} s={secili} sunuldu={sunuldu} yetki={yetki} duzelt={() => duzeltmeyiAc(secili)} benzeri={() => benzeriniAc(secili)} kapat={() => setAcikSatir(null)} />}
      {panel && <MasrafPaneli key={panel.satirId ?? "yeni" + panel.tur.k} foyId={foy.id} baslangic={panel} kapat={() => setPanel(null)} />}
      {duzeltilen && (
        <div className="mt-2" ref={(e) => e?.scrollIntoView({ block: "nearest" })}>
          <SatirFormu
            key={duzeltilen.id}
            ilk={{ aciklama: duzeltilen.aciklama, tutar: String(duzeltilen.tutar).replace(".", ","), tarih: duzeltilen.tarih ?? "", siklik: duzeltilen.siklik ?? "TEK", anaTur: duzeltilen.anaTur ?? "", altTur: duzeltilen.altTur ?? "", isKonusu: duzeltilen.isKonusu ?? "", muvekkil: duzeltilen.muvekkil ?? "", karsiTaraf: duzeltilen.karsiTaraf ?? "", dosyaBilgisi: duzeltilen.dosyaBilgisi ?? "" }}
            turler={turler}
            turDuzenleyici={turDuzenleyici}
            bekliyor={bekliyor}
            vazgec={() => setDuzelt(null)}
            kaydet={(g) => calistir(() => satirDuzelt(duzeltilen.id, g), () => setDuzelt(null))}
          />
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
