"use client";

import { useEffect, useState, useTransition } from "react";
import { Dugme } from "@/core/ui/button";
import { YABANCI_BOLUMLER, tarihCoz, type YabanciDegerler } from "@/modules/musteri/lib/yabanci-alanlar";
import { yabanciBilgiGeriAl, yabanciBilgiKaydet } from "@/modules/musteri/lib/yabanci-actions";

const TERCIH_ANAHTARI = "kokpit.yabanci-kunyesi.tercih";
type Tercih = { acik: string[]; bosGoster: boolean };

// "Yabancı Kimlik Künyesi": katlanır bölümler, içi Word'deki "Etiket : değer" düzeninde.
// Hangi bölümlerin açık geleceği ve boş alanların görünüp görünmeyeceği kullanıcıya göre hatırlanır.
export function YabanciKunyesi({ musteriId, degerler, iz, geriAlinabilir, bugunMs }: { musteriId: string; degerler: YabanciDegerler; iz: string | null; geriAlinabilir: boolean; bugunMs: number }) {
  const [tercih, setTercih] = useState<Tercih>({ acik: ["kimlik", "pasaport"], bosGoster: true });
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [taslak, setTaslak] = useState<Partial<YabanciDegerler>>({});
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  useEffect(() => {
    try {
      const k = localStorage.getItem(TERCIH_ANAHTARI);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayici deposundan (localStorage) okunur; sunucuda yoktur
      if (k) setTercih(JSON.parse(k) as Tercih);
    } catch {}
  }, []);
  function tercihYaz(t: Tercih) {
    setTercih(t);
    try { localStorage.setItem(TERCIH_ANAHTARI, JSON.stringify(t)); } catch {}
  }

  const doluSayisi = (kodlar: string[]) => YABANCI_BOLUMLER.filter((b) => kodlar.includes(b.kod)).flatMap((b) => b.alanlar).filter((a) => degerler[a.anahtar]).length;
  const toplam = YABANCI_BOLUMLER.flatMap((b) => b.alanlar).length;

  const gecerlilik = tarihCoz(degerler.pasaportGecerlilik);
  const kalanGun = gecerlilik ? Math.ceil((gecerlilik.getTime() - bugunMs) / 86400000) : null;
  const uyari = kalanGun === null ? null : kalanGun < 0 ? "Pasaportun süresi dolmuş" : kalanGun <= 90 ? `Pasaportun bitmesine ${kalanGun} gün kaldı` : null;

  function kaydet() {
    baslat(async () => {
      const s = await yabanciBilgiKaydet(musteriId, taslak);
      setHata(s.hata ?? "");
      if (!s.hata) setDuzenlenen(null);
    });
  }
  function geriAl() {
    baslat(async () => {
      setHata((await yabanciBilgiGeriAl(musteriId)).hata ?? "");
    });
  }

  return (
    <div className="glass rounded-2xl px-4 py-3">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/85">Yabancı Kimlik Künyesi</h2>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/70">{doluSayisi(YABANCI_BOLUMLER.map((b) => b.kod))} / {toplam} dolu</span>
        {uyari && <span className="rounded-lg bg-[#f2b04c]/15 px-2 py-0.5 text-xs text-[#f2b04c]">{uyari}</span>}
        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs text-white/55">
          <input type="checkbox" checked={tercih.bosGoster} onChange={(e) => tercihYaz({ ...tercih, bosGoster: e.target.checked })} />
          Boş alanları göster
        </label>
      </div>

      {YABANCI_BOLUMLER.map((b) => {
        const acik = tercih.acik.includes(b.kod);
        const dolu = b.alanlar.filter((a) => degerler[a.anahtar]);
        const duzen = duzenlenen === b.kod;
        const gorunen = duzen || tercih.bosGoster ? b.alanlar : dolu;
        return (
          <details key={b.kod} open={acik} onToggle={(e) => {
            const a = (e.currentTarget as HTMLDetailsElement).open;
            if (a !== acik) tercihYaz({ ...tercih, acik: a ? [...tercih.acik, b.kod] : tercih.acik.filter((k) => k !== b.kod) });
          }} className="mb-1.5 rounded-xl border border-white/10 bg-white/[0.03]">
            <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="font-medium text-white">{b.baslik} <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">{dolu.length}/{b.alanlar.length}</span></span>
              <span className="truncate text-xs text-white/45">{dolu.slice(0, 2).map((a) => degerler[a.anahtar]).join(" · ")}</span>
            </summary>
            <div className="px-3 pb-3">
              <dl className="grid grid-cols-[minmax(9rem,13rem)_1fr] gap-x-2 gap-y-1 text-sm">
                {gorunen.map((a) => (
                  <div key={a.anahtar} className="contents">
                    <dt className="text-white/60">{a.etiket}</dt>
                    <dd className="min-w-0 break-words text-white">
                      {duzen ? (
                        <input
                          value={taslak[a.anahtar] ?? degerler[a.anahtar]}
                          onChange={(e) => { setTaslak({ ...taslak, [a.anahtar]: e.target.value }); setHata(""); }}
                          placeholder={a.tarih ? "gg.aa.yyyy" : ""}
                          aria-label={a.etiket}
                          className="w-full rounded-lg border border-white/15 bg-white/[0.06] px-2 py-0.5 text-sm text-white outline-none focus:border-[var(--accent)]"
                        />
                      ) : (
                        <>: {degerler[a.anahtar] || <span className="text-white/30">—</span>}</>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {duzen ? (
                  <>
                    <Dugme boyut="kompakt" disabled={bekliyor} onClick={() => kaydet()}>Kaydet</Dugme>
                    <button type="button" className="text-xs text-white/60 hover:text-white" onClick={() => { setDuzenlenen(null); setTaslak({}); setHata(""); }}>Vazgeç</button>
                  </>
                ) : (
                  <button type="button" className="text-xs font-semibold text-[#6db8ff] hover:underline" onClick={() => { setDuzenlenen(b.kod); setTaslak({}); setHata(""); }}>Düzenle</button>
                )}
              </div>
            </div>
          </details>
        );
      })}
      {hata && <p className="mt-1 text-xs text-[#ff7a70]">{hata}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-white/40">
        {iz && <span>Son değişiklik: {iz}</span>}
        {geriAlinabilir && <button type="button" disabled={bekliyor} onClick={geriAl} className="text-white/60 hover:text-white">Son kaydı geri al</button>}
      </div>
    </div>
  );
}
