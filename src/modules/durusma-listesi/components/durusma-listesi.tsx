"use client";

import { Fragment, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { birimAdiniKisalt, useKisaltmaAyari } from "@/modules/dava-dosyasi/lib/birim-kisaltma";
import { durusmaEksiginiGoreveGonder, durusmaHazirligiGeriAl, durusmaHazirligiKaydet } from "../lib/actions";
import { DILEKCE_GEREKSIZ, DILEKCE_TURLERI, eksikler, gunBasligi, sekilAdi, type Hazirlik, type Satir } from "../lib/ortak";

type Kisi = { id: string; ad: string };
type Props = { gunler: string[]; satirlar: Satir[]; kisiler: Kisi[]; ekTurler: string[] };

const ROZET = "inline-block whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs";
const YESIL = `${ROZET} bg-emerald-500/15 text-emerald-300`;
const TURUNCU = `${ROZET} bg-amber-500/15 text-amber-300`;
const KIRMIZI = `${ROZET} bg-red-500/15 text-red-300`;
const GRI = `${ROZET} bg-white/10 text-white/60`;
const kutu = "rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const secim = (on: boolean) =>
  `rounded-lg border px-3 py-1.5 text-sm ${on ? "border-transparent bg-[var(--accent)] text-white" : "border-white/15 text-white/70 hover:bg-white/10"}`;

export function DurusmaListesi({ gunler, satirlar, kisiler, ekTurler }: Props) {
  useKisaltmaAyari(); // birim adı kısaltması açıksa ekranı yeniden çizer
  const [acik, setAcik] = useState<string | null>(null);
  const adBul = (id: string | null) => kisiler.find((k) => k.id === id)?.ad ?? (id ? "Eski kullanıcı" : "");

  return (
    <div className="flex flex-col gap-4">
      {gunler.map((gun) => {
        const gununki = satirlar.filter((s) => s.gun === gun);
        return (
          <section key={gun} className="glass rounded-2xl p-2 sm:p-3">
            <h2 className="px-1 pb-1 text-sm font-semibold text-amber-200">{gunBasligi(gun)}</h2>
            {gununki.length === 0 ? (
              <p className="px-1 py-1 text-sm text-white/35">Duruşma yok.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-white/40">
                      <th className="w-6 px-1 py-1 max-sm:hidden">#</th>
                      <th className="w-12 px-1 py-1">Saat</th>
                      <th className="px-1 py-1">Duruşma</th>
                      <th className="px-1 py-1">Sorumlu</th>
                      <th className="px-1 py-1">Katılım</th>
                      <th className="px-1 py-1">Dilekçe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gununki.map((s, i) => {
                      const k = `${s.anahtar}|${s.gun}`;
                      const ac = () => setAcik(acik === k ? null : k);
                      const hucre = "cursor-pointer px-1 py-1.5 align-top hover:bg-white/[0.05]";
                      const katilan = s.katilanId ? adBul(s.katilanId) : s.katilanDis;
                      return (
                        <Fragment key={k}>
                          <tr className="border-t border-white/10">
                            <td className="px-1 py-1.5 align-top text-white/40 max-sm:hidden">{i + 1}</td>
                            <td className="whitespace-nowrap px-1 py-1.5 align-top text-white">{s.saat ?? "—"}</td>
                            <td className="px-1 py-1.5 align-top">
                              {s.dosyaId ? (
                                <Link href={`/kokpit/dava-dosyalari/${s.dosyaId}`} title={s.baslik} className="text-white hover:underline">{birimAdiniKisalt(s.baslik)}</Link>
                              ) : (
                                <span className="text-white">{s.baslik}</span>
                              )}
                              {s.taraflar && <p className="text-xs text-white/55">{s.taraflar}</p>}
                              {s.notlar && <p className="text-xs text-amber-200/80">Not: {s.notlar}</p>}
                            </td>
                            <td className={hucre} onClick={ac}>
                              <button type="button" className="text-left">
                                {s.sorumluId ? <span className="text-white/90">{adBul(s.sorumluId)}</span> : <span className={KIRMIZI}>eksik</span>}
                              </button>
                            </td>
                            <td className={hucre} onClick={ac}>
                              <button type="button" className="text-left">
                                {!s.katilim ? (
                                  <span className={KIRMIZI}>belirsiz</span>
                                ) : s.katilim === "KATILMAYACAK" ? (
                                  <span className={GRI}>Katılmayacak</span>
                                ) : (
                                  <span className="flex flex-wrap items-center gap-1">
                                    {katilan ? <span className="text-white/90">{katilan}</span> : <span className={KIRMIZI}>kim?</span>}
                                    {s.sekil ? <span className={GRI}>{s.sekil === "FIZIKI" ? "🏛" : "💻"} {sekilAdi(s.sekil)}</span> : <span className={KIRMIZI}>şekil?</span>}
                                  </span>
                                )}
                              </button>
                            </td>
                            <td className={hucre} onClick={ac}>
                              <button type="button" className="text-left">
                                {!s.dilekce ? (
                                  <span className={KIRMIZI}>eksik</span>
                                ) : s.dilekce === DILEKCE_GEREKSIZ ? (
                                  <span className={GRI}>Gerek yok</span>
                                ) : (
                                  <span className="flex flex-wrap items-center gap-1">
                                    <span className={GRI}>{s.dilekce}</span>
                                    <span className={s.dilekceSunuldu ? YESIL : TURUNCU}>{s.dilekceSunuldu ? "✓ sunuldu" : "○ bekliyor"}</span>
                                  </span>
                                )}
                              </button>
                            </td>
                          </tr>
                          {acik === k && (
                            <tr>
                              <td colSpan={6} className="px-1 pb-3">
                                <Duzenle satir={s} kisiler={kisiler} ekTurler={ekTurler} kapat={() => setAcik(null)} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Duzenle({ satir, kisiler, ekTurler, kapat }: { satir: Satir; kisiler: Kisi[]; ekTurler: string[]; kapat: () => void }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const ilk: Hazirlik = {
    sorumluId: satir.sorumluId, katilim: satir.katilim, katilanId: satir.katilanId, katilanDis: satir.katilanDis,
    sekil: satir.sekil, dilekce: satir.dilekce, dilekceSunuldu: satir.dilekceSunuldu, notlar: satir.notlar,
  };
  const [h, setH] = useState<Hazirlik>(ilk);
  const degistir = (p: Partial<Hazirlik>) => setH((x) => ({ ...x, ...p }));
  const turler = [...DILEKCE_TURLERI, ...ekTurler];
  const [yeniTur, setYeniTur] = useState(!!satir.dilekce && satir.dilekce !== DILEKCE_GEREKSIZ && !turler.includes(satir.dilekce));
  const [disKisi, setDisKisi] = useState(!!satir.katilanDis);

  const calistir = (is: () => Promise<{ hata?: string }>, sonra?: () => void) =>
    basla(async () => {
      setHata(null);
      try {
        const sonuc = await is();
        if (sonuc.hata) return setHata(sonuc.hata);
        router.refresh();
        sonra?.();
      } catch {
        setHata("Kaydedilemedi; tekrar deneyin.");
      }
    });
  const eksik = eksikler(ilk);
  const etiket = "w-28 shrink-0 text-xs text-white/50";

  return (
    <div className="sticky left-0 flex max-w-[calc(100vw-4rem)] flex-col gap-2 rounded-xl border border-white/15 bg-white/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={etiket}>Sorumlu</span>
        <select className={kutu} value={h.sorumluId ?? ""} onChange={(e) => degistir({ sorumluId: e.target.value || null })}>
          <option value="">Seçilmedi</option>
          {kisiler.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={etiket}>Katılım</span>
        {(["KATILACAK", "KATILMAYACAK"] as const).map((v) => (
          <button key={v} type="button" className={secim(h.katilim === v)} onClick={() => degistir({ katilim: h.katilim === v ? null : v })}>
            {v === "KATILACAK" ? "Katılacak" : "Katılmayacak"}
          </button>
        ))}
      </div>
      {h.katilim === "KATILACAK" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className={etiket}>Kim katılacak</span>
            <select
              className={kutu}
              value={disKisi ? "__dis" : (h.katilanId ?? "")}
              onChange={(e) => {
                const dis = e.target.value === "__dis";
                setDisKisi(dis);
                degistir({ katilanId: dis ? null : e.target.value || null, katilanDis: null });
              }}
            >
              <option value="">Seçilmedi</option>
              {kisiler.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
              <option value="__dis">Büro dışından biri…</option>
            </select>
            {disKisi && <input className={kutu} placeholder="Ad soyad" value={h.katilanDis ?? ""} onChange={(e) => degistir({ katilanDis: e.target.value })} />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={etiket}>Nasıl</span>
            {(["FIZIKI", "E_DURUSMA"] as const).map((v) => (
              <button key={v} type="button" className={secim(h.sekil === v)} onClick={() => degistir({ sekil: h.sekil === v ? null : v })}>{sekilAdi(v)}</button>
            ))}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className={etiket}>Dilekçe</span>
        <select
          className={kutu}
          value={yeniTur ? "__yeni" : (h.dilekce ?? "")}
          onChange={(e) => {
            const yeni = e.target.value === "__yeni";
            setYeniTur(yeni);
            degistir({ dilekce: yeni ? "" : e.target.value || null, dilekceSunuldu: false });
          }}
        >
          <option value="">Belirlenmedi</option>
          <option value={DILEKCE_GEREKSIZ}>Gerek yok</option>
          {turler.map((t) => <option key={t} value={t}>{t}</option>)}
          <option value="__yeni">Başka tür yaz…</option>
        </select>
        {yeniTur && <input className={kutu} placeholder="Dilekçe türü" value={h.dilekce ?? ""} onChange={(e) => degistir({ dilekce: e.target.value })} />}
        {!!h.dilekce && h.dilekce !== DILEKCE_GEREKSIZ && (
          <button type="button" className={secim(h.dilekceSunuldu)} onClick={() => degistir({ dilekceSunuldu: !h.dilekceSunuldu })}>
            {h.dilekceSunuldu ? "✓ Sunuldu" : "Sunuldu mu?"}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={etiket}>Not</span>
        <input className={`${kutu} min-w-0 flex-1`} value={h.notlar ?? ""} onChange={(e) => degistir({ notlar: e.target.value })} />
      </div>
      {hata && <p className="text-sm text-red-300">{hata}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={bekliyor} className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50" onClick={() => calistir(() => durusmaHazirligiKaydet(satir.anahtar, satir.gun, h), kapat)}>
          {bekliyor ? "Kaydediliyor…" : "Kaydet"}
        </button>
        <button type="button" className={secim(false)} onClick={kapat}>Vazgeç</button>
        {satir.geriAlinabilir && (
          <button type="button" disabled={bekliyor} className={secim(false)} onClick={() => calistir(() => durusmaHazirligiGeriAl(satir.anahtar, satir.gun), kapat)}>
            ↶ Son değişikliği geri al
          </button>
        )}
        {satir.gorevAcik ? (
          <Link href="/kokpit/isler" className="text-sm text-amber-200 hover:underline">Görevi açık</Link>
        ) : eksik.length > 0 ? (
          <button type="button" disabled={bekliyor} className={secim(false)} onClick={() => calistir(() => durusmaEksiginiGoreveGonder(satir.anahtar, satir.gun, satir.baslik))}>
            Eksiği göreve gönder
          </button>
        ) : null}
        {satir.sonDegistiren && <span className="text-xs text-white/40">Son değişiklik: {satir.sonDegistiren}</span>}
      </div>
    </div>
  );
}
