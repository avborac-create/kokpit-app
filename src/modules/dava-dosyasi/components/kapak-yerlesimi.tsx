"use client";

import { useState, useTransition, type ReactNode } from "react";
import { kapakYerlesimiKaydet, kapakYerlesimiSifirla } from "@/modules/dava-dosyasi/lib/kapak-yerlesim-actions";

export type KapakParcasi = { anahtar: string; ad: string; icerik: ReactNode; genis?: boolean };
type Yer = { anahtar: string; yarim: boolean };

// Kayıtlı dizi "anahtar" ya da "anahtar:y" (yarım genişlik) öğelerinden oluşur. Kayıtta olmayan panel sona eklenir.
function yerlestir(dizi: string[] | null, anahtarlar: string[]): Yer[] {
  const kayitli = (dizi ?? []).map((x) => ({ anahtar: x.replace(/:y$/, ""), yarim: x.endsWith(":y") }));
  const bilinen = new Set(kayitli.map((x) => x.anahtar));
  return [...kayitli, ...anahtarlar.filter((a) => !bilinen.has(a)).map((a) => ({ anahtar: a, yarim: false }))];
}
const yaz = (y: Yer[]) => y.map((x) => (x.yarim ? `${x.anahtar}:y` : x.anahtar));

// Dosya Kapağı'nda panelleri yerinde sürükleyip bırakarak dizme. Paneller DOM'da yerinde kalır (CSS order),
// bu yüzden içlerine yazılmakta olan bilgi kaybolmaz. Yalnız görünümdür; dosya verisine dokunmaz.
export function KapakYerlesimi({
  parcalar,
  kayitli,
  kaynak,
  yonetici,
}: {
  parcalar: KapakParcasi[];
  kayitli: string[] | null;
  kaynak: "kisisel" | "standart" | "fabrika";
  yonetici: boolean;
}) {
  const anahtarlar = parcalar.map((p) => p.anahtar);
  const [duz, setDuz] = useState(false);
  const [taslak, setTaslak] = useState<Yer[]>([]);
  const [suruklenen, setSuruklenen] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<{ yazi: string; geri?: () => void } | null>(null);
  const [bekle, basla] = useTransition();

  const yerler = duz ? taslak : yerlestir(kayitli, anahtarlar);
  const gorunen = yerler.filter((y) => anahtarlar.includes(y.anahtar));

  // a panelini b panelinin yerine taşır.
  const tasi = (a: string, b: string) =>
    setTaslak((t) => {
      const i = t.findIndex((x) => x.anahtar === a);
      const j = t.findIndex((x) => x.anahtar === b);
      if (i < 0 || j < 0 || i === j) return t;
      const k = [...t];
      const [o] = k.splice(i, 1);
      k.splice(j, 0, o);
      return k;
    });
  const genislik = (a: string) => setTaslak((t) => t.map((x) => (x.anahtar === a ? { ...x, yarim: !x.yarim } : x)));

  const kaydet = (kapsam: "standart" | "kisisel") =>
    basla(async () => {
      const s = await kapakYerlesimiKaydet(kapsam, yaz(taslak));
      if (!s.ok) return setMesaj({ yazi: s.hata });
      setDuz(false);
      setMesaj({
        yazi: kapsam === "standart" ? "Yerleşim herkes için standart yapıldı." : "Yerleşiminiz kaydedildi.",
        geri: () => basla(async () => { await (s.onceki ? kapakYerlesimiKaydet(kapsam, s.onceki) : kapakYerlesimiSifirla(kapsam)); setMesaj({ yazi: "Geri alındı." }); }),
      });
    });
  const sifirla = () =>
    basla(async () => {
      const s = await kapakYerlesimiSifirla("kisisel");
      if (!s.ok) return setMesaj({ yazi: s.hata });
      setDuz(false);
      setMesaj({
        yazi: "Kişisel yerleşim silindi.",
        geri: s.onceki ? () => basla(async () => { await kapakYerlesimiKaydet("kisisel", s.onceki!); setMesaj({ yazi: "Geri alındı." }); }) : undefined,
      });
    });

  const dugme = "rounded-full border border-white/20 px-3 py-1 text-xs text-white/85 hover:bg-white/10 disabled:opacity-50";

  return (
    <div>
      <div className={`mb-2 flex flex-wrap items-center justify-end gap-2 ${duz ? "sticky top-14 z-20 rounded-xl border border-[var(--link)] bg-[var(--background-2)] p-2" : ""}`}>
        {mesaj && !duz && (
          <span className="text-xs text-white/60">
            {mesaj.yazi}{" "}
            {mesaj.geri && <button type="button" onClick={mesaj.geri} className="text-[var(--link)] underline">Geri al</button>}
          </span>
        )}
        {duz ? (
          <>
            <span className="mr-auto text-xs text-white/70">Panelleri tutup sürükleyin ya da ▲▼ kullanın.</span>
            <button type="button" disabled={bekle} onClick={() => kaydet("kisisel")} className={`${dugme} font-semibold`}>Bana kaydet</button>
            {yonetici && <button type="button" disabled={bekle} onClick={() => kaydet("standart")} className={dugme}>Herkes için standart yap</button>}
            {kaynak === "kisisel" && <button type="button" disabled={bekle} onClick={sifirla} className={dugme}>Varsayılana dön</button>}
            <button type="button" onClick={() => setDuz(false)} className={dugme}>Vazgeç</button>
          </>
        ) : (
          <button type="button" onClick={() => { setTaslak(yerlestir(kayitli, anahtarlar)); setMesaj(null); setDuz(true); }} className="text-xs text-white/55 hover:text-white">
            ⇅ Yerleşimi düzenle
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {parcalar.map((p) => {
          const sira = gorunen.findIndex((y) => y.anahtar === p.anahtar);
          const yarim = gorunen[sira]?.yarim ?? false;
          return (
            <div
              key={p.anahtar}
              data-kapak-parcasi={p.anahtar}
              style={{ order: sira }}
              className={`min-w-0 ${yarim ? "" : p.genis ? "lg:col-span-2" : "lg:col-span-2 lg:w-full lg:max-w-4xl"} ${duz ? "cursor-grab rounded-xl border border-dashed border-[var(--link)] p-2" : "empty:hidden"} ${suruklenen === p.anahtar ? "opacity-40" : ""}`}
              draggable={duz}
              onDragStart={(e) => { e.dataTransfer.setData("text/plain", p.anahtar); e.dataTransfer.effectAllowed = "move"; setSuruklenen(p.anahtar); }}
              onDragOver={(e) => { if (duz) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (suruklenen) tasi(suruklenen, p.anahtar); setSuruklenen(null); }}
              onDragEnd={() => setSuruklenen(null)}
            >
              {duz && (
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
                  <span aria-hidden className="text-white/50">⠿</span>
                  <span className="mr-auto">{p.ad}</span>
                  <button type="button" onClick={() => genislik(p.anahtar)} className={`${dugme} hidden lg:inline-block`}>{yarim ? "Tam genişlik" : "Yarım genişlik"}</button>
                  <button type="button" aria-label={`${p.ad} yukarı`} disabled={sira <= 0} onClick={() => tasi(p.anahtar, gorunen[sira - 1].anahtar)} className={dugme}>▲</button>
                  <button type="button" aria-label={`${p.ad} aşağı`} disabled={sira >= gorunen.length - 1} onClick={() => tasi(p.anahtar, gorunen[sira + 1].anahtar)} className={dugme}>▼</button>
                </div>
              )}
              <div className={duz ? "pointer-events-none select-none opacity-70" : ""} inert={duz}>{p.icerik}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
