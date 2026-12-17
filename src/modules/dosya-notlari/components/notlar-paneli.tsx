"use client";

import { useState, useTransition } from "react";
import {
  notArsivle,
  notBolumuAdiDegistir,
  notBolumuArsivle,
  notBolumuEkle,
  notBolumuOzelYap,
  notBolumuTasi,
  notDuzelt,
  notEkle,
  notSurumleriniGetir,
  notTasi,
  type NotSurumu,
} from "../lib/actions";
import { numaralariHesapla } from "../lib/numara";
import type { BolumVerisi, NotVerisi } from "../lib/veri";

const tarihSaat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" });
const girdi = "rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const dugme = "min-h-8 rounded-lg border border-white/15 bg-white/[0.07] px-3 text-sm text-white hover:bg-white/[0.12] disabled:opacity-40";
const simge = "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm text-white/65 hover:bg-white/10 hover:text-white disabled:opacity-30";

// **kalın** ve satır sonları dışında biçimlendirme yok; metin her zaman düz metin olarak çizilir (HTML işlenmez).
function Metin({ metin }: { metin: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/90">
      {metin.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : p))}
    </p>
  );
}

// Dosya kartı > Notlar: bölümler (yerinde ad değiştirme, sıralama, arşiv, avukata özel) + numaralı notlar ve alt notlar.
export function NotlarPaneli({ dosyaId, bolumler }: { dosyaId: string; bolumler: BolumVerisi[] }) {
  const [secili, setSecili] = useState<string | null>(bolumler.find((b) => !b.arsivde)?.id ?? null);
  const [arsivGoster, setArsivGoster] = useState(false);
  const [hata, setHata] = useState("");
  const [beklemede, baslat] = useTransition();
  const [adDuzenlenen, setAdDuzenlenen] = useState<string | null>(null);
  const [adMetni, setAdMetni] = useState("");
  const [yeniBolumAcik, setYeniBolumAcik] = useState(false);
  const [yeniBolumAdi, setYeniBolumAdi] = useState("");
  const [yeniBolumOzel, setYeniBolumOzel] = useState(false);

  const aktifler = bolumler.filter((b) => !b.arsivde);
  const arsivdekiler = bolumler.filter((b) => b.arsivde);
  const bolum = bolumler.find((b) => b.id === secili && (!b.arsivde || arsivGoster)) ?? aktifler[0] ?? null;

  const calistir = (fn: () => Promise<unknown>) =>
    baslat(async () => {
      setHata("");
      try {
        await fn();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
      }
    });

  function adiKaydet(b: BolumVerisi) {
    const ad = adMetni.trim();
    setAdDuzenlenen(null);
    if (ad && ad !== b.ad) calistir(() => notBolumuAdiDegistir(b.id, ad));
  }

  function bolumEkleGonder() {
    const ad = yeniBolumAdi.trim();
    if (!ad) return;
    calistir(async () => {
      const id = await notBolumuEkle(dosyaId, ad, yeniBolumOzel);
      setSecili(id);
      setYeniBolumAcik(false);
      setYeniBolumAdi("");
      setYeniBolumOzel(false);
    });
  }

  return (
    <div className="glass rounded-2xl p-4 md:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-white">Notlar</h2>
        <span className="text-xs text-white/50">Başlıkları ve notları yerinde ekleyip düzeltebilirsiniz; silinen not yok, arşivlenir ve geri alınır.</span>
      </div>

      {hata && <p role="alert" className="mb-3 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-200">{hata}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Not bölümleri">
        {aktifler.map((b, i) => {
          const aktif = bolum?.id === b.id;
          return (
            <div key={b.id} className={`flex items-center rounded-lg border ${aktif ? "border-[var(--link)] bg-white/[0.1]" : "border-white/10 bg-white/[0.04]"}`}>
              {adDuzenlenen === b.id ? (
                <input
                  autoFocus
                  value={adMetni}
                  maxLength={60}
                  onChange={(e) => setAdMetni(e.target.value)}
                  onBlur={() => adiKaydet(b)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") adiKaydet(b);
                    if (e.key === "Escape") setAdDuzenlenen(null);
                  }}
                  className={`${girdi} w-44`}
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  title="Çift tıklayarak adını değiştirin"
                  onClick={() => setSecili(b.id)}
                  onDoubleClick={() => {
                    setSecili(b.id);
                    setAdMetni(b.ad);
                    setAdDuzenlenen(b.id);
                  }}
                  className={`px-3 py-1.5 text-sm ${aktif ? "font-semibold text-white" : "text-white/70 hover:text-white"}`}
                >
                  {b.ozel && <span aria-hidden title="Avukata özel">🔒 </span>}
                  {b.ad}
                </button>
              )}
              {aktif && adDuzenlenen !== b.id && (
                <>
                  <button type="button" className={simge} title="Adını değiştir" onClick={() => { setAdMetni(b.ad); setAdDuzenlenen(b.id); }}>✎</button>
                  <button type="button" className={simge} title="Sola al" disabled={beklemede || i === 0} onClick={() => calistir(() => notBolumuTasi(b.id, -1))}>←</button>
                  <button type="button" className={simge} title="Sağa al" disabled={beklemede || i === aktifler.length - 1} onClick={() => calistir(() => notBolumuTasi(b.id, 1))}>→</button>
                </>
              )}
            </div>
          );
        })}
        {yeniBolumAcik ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              autoFocus
              value={yeniBolumAdi}
              maxLength={60}
              placeholder="örn. Müvekkil notları"
              onChange={(e) => setYeniBolumAdi(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") bolumEkleGonder();
                if (e.key === "Escape") setYeniBolumAcik(false);
              }}
              className={`${girdi} w-52`}
            />
            <label className="flex items-center gap-1.5 text-xs text-white/70">
              <input type="checkbox" checked={yeniBolumOzel} onChange={(e) => setYeniBolumOzel(e.target.checked)} /> Avukata özel
            </label>
            <button type="button" className={dugme} disabled={beklemede || !yeniBolumAdi.trim()} onClick={bolumEkleGonder}>Ekle</button>
            <button type="button" className={simge} onClick={() => setYeniBolumAcik(false)}>Vazgeç</button>
          </div>
        ) : (
          <button type="button" className={dugme} onClick={() => setYeniBolumAcik(true)}>+ Bölüm</button>
        )}
      </div>

      {!bolum ? (
        <div className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center">
          <p className="mb-1 text-sm text-white/70">Bu dosya için henüz not bölümü yok.</p>
          <p className="text-xs text-white/45">“+ Bölüm” ile başlık açın (ör. Müvekkil notları, Duruşma notları, Strateji notları, Karşı taraf notları).</p>
        </div>
      ) : (
        <BolumIcerigi key={bolum.id} bolum={bolum} beklemede={beklemede} calistir={calistir} arsivGoster={arsivGoster} />
      )}

      {arsivdekiler.length > 0 && (
        <div className="mt-5 border-t border-white/10 pt-3">
          <button type="button" className="text-xs text-white/55 hover:text-white" onClick={() => setArsivGoster((v) => !v)}>
            {arsivGoster ? "▾" : "▸"} Arşivdeki bölümler ({arsivdekiler.length})
          </button>
          {arsivGoster && (
            <ul className="mt-2 flex flex-col gap-1">
              {arsivdekiler.map((b) => (
                <li key={b.id} className="flex items-center gap-2 text-sm text-white/65">
                  <span>{b.ozel ? "🔒 " : ""}{b.ad}</span>
                  <button type="button" className="text-xs text-[var(--link)] hover:underline" disabled={beklemede} onClick={() => calistir(async () => { await notBolumuArsivle(b.id, false); setSecili(b.id); })}>
                    Geri al
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function BolumIcerigi({ bolum, beklemede, calistir, arsivGoster }: { bolum: BolumVerisi; beklemede: boolean; calistir: (fn: () => Promise<unknown>) => void; arsivGoster: boolean }) {
  const [yeniMetin, setYeniMetin] = useState("");
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [duzenMetni, setDuzenMetni] = useState("");
  const [altNotAcik, setAltNotAcik] = useState<string | null>(null);
  const [altMetin, setAltMetin] = useState("");
  const [notArsivGoster, setNotArsivGoster] = useState(false);
  const [gecmis, setGecmis] = useState<{ notId: string; liste: NotSurumu[] } | null>(null);

  const gorunenler = bolum.notlar.filter((n) => !n.arsivde || notArsivGoster || arsivGoster);
  const { numara, derinlik, sirali } = numaralariHesapla(gorunenler);
  const arsivSayisi = bolum.notlar.filter((n) => n.arsivde).length;

  function notuGonder() {
    const m = yeniMetin.trim();
    if (!m) return;
    calistir(async () => {
      await notEkle(bolum.id, m);
      setYeniMetin("");
    });
  }

  function altNotuGonder(ust: NotVerisi) {
    const m = altMetin.trim();
    if (!m) return;
    calistir(async () => {
      await notEkle(bolum.id, m, ust.id);
      setAltNotAcik(null);
      setAltMetin("");
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-white/55">
        {bolum.ozel ? <span className="rounded-full bg-white/10 px-2 py-0.5">🔒 Avukata özel: yalnız siz görürsünüz</span> : <span>Bu bölümü dosyayı görenler görür.</span>}
        {bolum.benimMi && (
          <button type="button" className="text-[var(--link)] hover:underline" disabled={beklemede} onClick={() => calistir(() => notBolumuOzelYap(bolum.id, !bolum.ozel))}>
            {bolum.ozel ? "Ortak yap" : "Avukata özel yap"}
          </button>
        )}
        <button type="button" className="text-white/55 hover:text-white" disabled={beklemede} onClick={() => calistir(() => notBolumuArsivle(bolum.id, !bolum.arsivde))}>
          {bolum.arsivde ? "Bölümü geri al" : "Bölümü arşivle"}
        </button>
      </div>

      {sirali.length === 0 ? (
        <p className="mb-3 text-sm text-white/50">Bu bölümde henüz not yok.</p>
      ) : (
        <ol className="mb-4 flex flex-col gap-2">
          {sirali.map((n) => {
            const d = derinlik.get(n.id) ?? 0;
            return (
              <li key={n.id} style={{ marginLeft: Math.min(d, 4) * 20 }} className={`alan-hucre ${n.arsivde ? "opacity-60" : ""}`}>
                <div className="flex gap-3">
                  <span className="mt-0.5 min-w-8 shrink-0 text-sm font-semibold tabular-nums text-[var(--link)]">{n.arsivde ? "—" : numara.get(n.id)}</span>
                  <div className="min-w-0 flex-1">
                    {duzenlenen === n.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea autoFocus value={duzenMetni} maxLength={20000} rows={4} onChange={(e) => setDuzenMetni(e.target.value)} className={`${girdi} w-full`} />
                        <div className="flex gap-2">
                          <button type="button" className={dugme} disabled={beklemede || !duzenMetni.trim()} onClick={() => calistir(async () => { await notDuzelt(n.id, duzenMetni); setDuzenlenen(null); })}>Düzeltmeyi kaydet</button>
                          <button type="button" className={simge} onClick={() => setDuzenlenen(null)}>Vazgeç</button>
                        </div>
                      </div>
                    ) : (
                      <Metin metin={n.metin} />
                    )}
                    <p className="mt-1 text-[11px] text-white/45">
                      {n.yazan} · {tarihSaat.format(new Date(n.yazilma))}
                      {n.duzelten && ` · düzeltildi: ${n.duzelten}, ${tarihSaat.format(new Date(n.duzeltme!))} (${n.duzeltmeSayisi} düzeltme)`}
                      {n.arsivde && " · arşivde"}
                    </p>
                    {duzenlenen !== n.id && (
                      <div className="mt-1 flex flex-wrap gap-3 text-xs">
                        {!n.arsivde && (
                          <>
                            <button type="button" className="text-white/60 hover:text-white" onClick={() => { setDuzenlenen(n.id); setDuzenMetni(n.metin); }}>Düzelt</button>
                            <button type="button" className="text-white/60 hover:text-white" onClick={() => { setAltNotAcik(n.id); setAltMetin(""); }}>+ Alt not</button>
                            <button type="button" className="text-white/60 hover:text-white" title="Aynı düzeyde yukarı al" disabled={beklemede} onClick={() => calistir(() => notTasi(n.id, -1))}>↑</button>
                            <button type="button" className="text-white/60 hover:text-white" title="Aynı düzeyde aşağı al" disabled={beklemede} onClick={() => calistir(() => notTasi(n.id, 1))}>↓</button>
                          </>
                        )}
                        {n.duzeltmeSayisi > 0 && (
                          <button
                            type="button"
                            className="text-white/60 hover:text-white"
                            onClick={() => (gecmis?.notId === n.id ? setGecmis(null) : calistir(async () => setGecmis({ notId: n.id, liste: await notSurumleriniGetir(n.id) })))}
                          >
                            Düzeltme geçmişi
                          </button>
                        )}
                        <button type="button" className="text-white/60 hover:text-white" disabled={beklemede} onClick={() => calistir(() => notArsivle(n.id, !n.arsivde))}>
                          {n.arsivde ? "Geri al" : "Arşivle"}
                        </button>
                      </div>
                    )}
                    {gecmis?.notId === n.id && (
                      <ul className="mt-2 flex flex-col gap-1.5 border-l-2 border-white/15 pl-3">
                        {gecmis.liste.map((v) => (
                          <li key={v.id}>
                            <p className="text-[11px] text-white/45">Önceki metin · {v.kim} düzeltti · {tarihSaat.format(new Date(v.tarih))}</p>
                            <Metin metin={v.metin} />
                          </li>
                        ))}
                      </ul>
                    )}
                    {altNotAcik === n.id && (
                      <div className="mt-2 flex flex-col gap-2">
                        <textarea autoFocus value={altMetin} maxLength={20000} rows={3} placeholder="Alt not" onChange={(e) => setAltMetin(e.target.value)} className={`${girdi} w-full`} />
                        <div className="flex gap-2">
                          <button type="button" className={dugme} disabled={beklemede || !altMetin.trim()} onClick={() => altNotuGonder(n)}>Alt notu ekle</button>
                          <button type="button" className={simge} onClick={() => setAltNotAcik(null)}>Vazgeç</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {!bolum.arsivde && (
        <div className="flex flex-col gap-2">
          <textarea value={yeniMetin} maxLength={20000} rows={3} placeholder="Yeni not yazın… (**kalın** yazabilirsiniz)" onChange={(e) => setYeniMetin(e.target.value)} className={`${girdi} w-full`} />
          <div>
            <button type="button" className={dugme} disabled={beklemede || !yeniMetin.trim()} onClick={notuGonder}>Not ekle</button>
          </div>
        </div>
      )}

      {arsivSayisi > 0 && (
        <button type="button" className="mt-3 text-xs text-white/55 hover:text-white" onClick={() => setNotArsivGoster((v) => !v)}>
          {notArsivGoster ? "Arşivdeki notları gizle" : `Arşivdeki notları göster (${arsivSayisi})`}
        </button>
      )}
    </div>
  );
}
