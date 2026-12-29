"use client";

import Link from "next/link";
import { useState } from "react";
import { siraKaydet, sirayaDiz, tercihYaz, useTercih } from "@/core/ui/gorunum-tercihi";
import { SurukleSirala } from "@/core/ui/surukle-sirala";

// Telefon dosya listesi (Yargı ve CMK ortak): her bilgi kendi satırında, madde işaretiyle,
// kesilmeden okunur. Satırda hangi bilgilerin, hangi sırayla görüneceğini kullanıcı seçer; seçim bu
// cihazın tarayıcısında saklanır, yalnız görünümü değiştirir (kayıtlı veriye dokunmaz).
// Düzeltme yolu: "Varsayılana dön". Müvekkil (satır başlığı) kapatılamaz.
export type TelefonAlan = { anahtar: string; etiket: string; varsayilan: boolean };
export type TelefonRozet = { metin: string; ton: "mavi" | "gri" | "kirmizi" };
// "liste": çok kişili alan (karşı taraf, müvekkil). İlk birkaç ad görünür, kalanı "+N kişi" ile dokununca açılır.
export type TelefonKisiListesi = { onek: string; kisiler: string[] };
export type TelefonDeger = { metin: string; rozetler?: TelefonRozet[]; liste?: TelefonKisiListesi };
export type TelefonSatir = { id: string; href: string; baslik: string; baslikKisiler?: string[]; vurgulu?: boolean; degerler: Record<string, TelefonDeger | null> };

const TON: Record<TelefonRozet["ton"], string> = {
  mavi: "bg-[var(--accent-soft)] text-[#6db8ff]",
  gri: "bg-white/[0.06] text-white/40",
  kirmizi: "bg-[var(--danger-soft)] text-[#ff7a70]",
};

export function TelefonDosyaListesi({
  depoAnahtari,
  siraAnahtari,
  alanlar,
  satirlar,
  bos,
}: {
  depoAnahtari: string;
  siraAnahtari: string;
  alanlar: TelefonAlan[];
  satirlar: TelefonSatir[];
  bos: string;
}) {
  const [acik, setAcik] = useState(false);
  const kayitli = useTercih(depoAnahtari);
  const sirali = sirayaDiz(alanlar, useTercih(siraAnahtari));
  const secili = new Set(kayitli ? kayitli.split(",") : alanlar.filter((a) => a.varsayilan).map((a) => a.anahtar));

  function degistir(anahtar: string) {
    const yeni = new Set(secili);
    if (yeni.has(anahtar)) yeni.delete(anahtar);
    else yeni.add(anahtar);
    tercihYaz(depoAnahtari, alanlar.filter((a) => yeni.has(a.anahtar)).map((a) => a.anahtar).join(",") || "-");
  }

  return (
    <div className="md:hidden">
      <div className="mb-1 flex justify-end">
        <button type="button" onClick={() => setAcik(true)} className="rounded-full bg-white/[0.06] px-4 py-2 text-sm text-white/80 active:bg-white/10">
          Satırda göster
        </button>
      </div>
      {satirlar.length === 0 ? (
        <p className="py-10 text-center text-sm text-white/50">{bos}</p>
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {satirlar.map((s) => (
            <li key={s.id}>
              <Link href={s.href} className={`block min-h-16 px-1 py-3 active:bg-white/[0.05] ${s.vurgulu ? "bg-[var(--accent-soft)]" : ""}`}>
                <Madde>
                  <span className="text-base font-medium text-white">
                    {s.baslikKisiler ? <KisaKisiListesi onek="" kisiler={s.baslikKisiler} bosMetin={s.baslik} /> : s.baslik}
                  </span>
                </Madde>
                {sirali.filter((a) => secili.has(a.anahtar)).map((a) => {
                  const d = s.degerler[a.anahtar];
                  if (!d) return null;
                  return (
                    <Madde key={a.anahtar}>
                      <span className="text-sm text-white/65">
                        {d.liste ? <KisaKisiListesi onek={d.liste.onek} kisiler={d.liste.kisiler} /> : d.metin}
                        {d.rozetler?.map((r) => (
                          <span key={r.metin} className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${TON[r.ton]}`}>{r.metin}</span>
                        ))}
                      </span>
                    </Madde>
                  );
                })}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {acik && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={() => setAcik(false)}>
          <div data-kaydirma className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-[#26282c] p-4 pb-[max(env(safe-area-inset-bottom,0px),1rem)]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Satırda göster">
            <h3 className="mb-2 text-lg font-semibold text-white">Satırda göster</h3>
            <p className="mb-2 text-sm text-white/50">Sıralamak için ⠿ tutamacından sürükleyin.</p>
            <label className="flex min-h-12 items-center gap-3 border-t border-white/10 text-base text-white/50">
              <input type="checkbox" checked disabled className="h-6 w-6" /> Müvekkil (hep görünür)
            </label>
            <SurukleSirala
              onSirala={(yeni) => siraKaydet(siraAnahtari, yeni)}
              satirSinifi="border-t border-white/10"
              ogeler={sirali.map((a) => ({
                anahtar: a.anahtar,
                ad: a.etiket,
                icerik: (
                  <label className="flex min-h-12 items-center gap-3 text-base text-white">
                    <input type="checkbox" checked={secili.has(a.anahtar)} onChange={() => degistir(a.anahtar)} className="h-6 w-6 accent-[#4a86e8]" />
                    {a.etiket}
                  </label>
                ),
              }))}
            />
            <button type="button" onClick={() => {
              tercihYaz(depoAnahtari, "");
              tercihYaz(siraAnahtari, "");
            }} className="mt-2 h-12 w-full rounded-full bg-white/[0.06] text-base text-white/80">
              Varsayılana dön
            </button>
            <button type="button" onClick={() => setAcik(false)} className="mt-2 h-12 w-full rounded-full bg-[#4a86e8] text-base font-semibold text-white">
              Tamam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Madde({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative break-words pl-4 [overflow-wrap:anywhere]">
      <span aria-hidden="true" className="absolute left-1 text-white/35">•</span>
      {children}
    </div>
  );
}

// Çok kişili alanı kısaltır: en çok GORUNEN kişi, kalanı "+N kişi" düğmesiyle açılır/kapanır.
// Yalnız görünümdür; kayıtlı veriye dokunmaz. "Daha az" ile geri kapanır.
const GORUNEN = 3;
function KisaKisiListesi({ onek, kisiler, bosMetin }: { onek: string; kisiler: string[]; bosMetin?: string }) {
  const [acik, setAcik] = useState(false);
  if (kisiler.length === 0) return <>{bosMetin ?? ""}</>;
  const fazla = kisiler.length - GORUNEN;
  const gorunen = acik || fazla <= 1 ? kisiler : kisiler.slice(0, GORUNEN);
  const gizli = kisiler.length - gorunen.length;
  return (
    <>
      {onek}
      {gorunen.join(", ")}
      {fazla > 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setAcik((v) => !v);
          }}
          aria-expanded={acik}
          className="ml-2 rounded-full bg-white/[0.08] px-2.5 py-0.5 text-xs font-medium text-[#6db8ff] active:bg-white/15"
        >
          {acik ? "Daha az" : `+${gizli} kişi`}
        </button>
      )}
    </>
  );
}
