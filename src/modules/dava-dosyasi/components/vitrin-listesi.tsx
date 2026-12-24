"use client";

import { useState, useTransition, type ReactNode } from "react";
import { vitrinKaydet, vitrinSifirla } from "@/modules/dava-dosyasi/lib/vitrin-actions";

type Oge = { anahtar: string; ad: string; deger: ReactNode };

// Dosya vitrini: kullanıcının belirlediği bilgiler hep görünür. Düzenle ile hangi bilgilerin ve hangi sırayla göründüğü seçilir.
// Yönetici "Herkes için standart yap" ile büro standardını belirler; kullanıcı "Bana kaydet" ile kişiselleştirir,
// "Varsayılana dön" ile kişisel ayarını siler. Yalnız görünümdür; dosya verisine dokunmaz.
export function VitrinListesi({
  ogeler,
  etkin,
  kaynak,
  yonetici,
}: {
  ogeler: Oge[];
  etkin: string[];
  kaynak: "kisisel" | "standart" | "fabrika";
  yonetici: boolean;
}) {
  const [duz, setDuz] = useState(false);
  const [secili, setSecili] = useState<string[]>(etkin);
  const [bekle, basla] = useTransition();
  const [mesaj, setMesaj] = useState<{ yazi: string; geri?: () => void } | null>(null);

  const harita = new Map(ogeler.map((o) => [o.anahtar, o]));
  const gorunen = etkin.map((a) => harita.get(a)).filter((o): o is Oge => Boolean(o));

  const ac = () => {
    setSecili(etkin.filter((a) => harita.has(a)));
    setDuz(true);
  };
  const tikla = (a: string) => setSecili((s) => (s.includes(a) ? s.filter((x) => x !== a) : [...s, a]));
  const kaydir = (a: string, yon: -1 | 1) =>
    setSecili((s) => {
      const i = s.indexOf(a);
      const j = i + yon;
      if (i < 0 || j < 0 || j >= s.length) return s;
      const k = [...s];
      [k[i], k[j]] = [k[j], k[i]];
      return k;
    });

  const kaydet = (kapsam: "standart" | "kisisel") =>
    basla(async () => {
      const s = await vitrinKaydet(kapsam, secili);
      if (!s.ok) return setMesaj({ yazi: s.hata });
      setDuz(false);
      setMesaj({
        yazi: kapsam === "standart" ? "Vitrin tüm kullanıcılar için standart yapıldı." : "Kişisel vitrininiz kaydedildi.",
        geri: () => basla(async () => { await (s.onceki ? vitrinKaydet(kapsam, s.onceki) : vitrinSifirla(kapsam)); setMesaj({ yazi: "Geri alındı." }); }),
      });
    });
  const sifirla = (kapsam: "standart" | "kisisel") =>
    basla(async () => {
      const s = await vitrinSifirla(kapsam);
      if (!s.ok) return setMesaj({ yazi: s.hata });
      setDuz(false);
      setMesaj({
        yazi: kapsam === "kisisel" ? "Kişisel ayar silindi; büro standardına dönüldü." : "Büro standardı fabrika varsayılanına döndü.",
        geri: s.onceki ? () => basla(async () => { await vitrinKaydet(kapsam, s.onceki!); setMesaj({ yazi: "Geri alındı." }); }) : undefined,
      });
    });

  const kaynakYazisi = kaynak === "kisisel" ? "Kişisel vitrininiz" : kaynak === "standart" ? "Büronun standart vitrini" : "Varsayılan vitrin";

  return (
    <div className="text-sm">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11px] text-white/45">{kaynakYazisi}</span>
        <button type="button" onClick={() => (duz ? setDuz(false) : ac())} className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-white/80 hover:bg-white/10">
          {duz ? "Vazgeç" : "✎ Vitrini düzenle"}
        </button>
      </div>

      {duz ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-white/55">Vitrinde görünsün istediklerinizi işaretleyin, ▲▼ ile sıralayın.</p>
          <ul className="flex flex-col gap-1">
            {[...secili.filter((a) => harita.has(a)), ...ogeler.map((o) => o.anahtar).filter((a) => !secili.includes(a))].map((a) => {
              const o = harita.get(a)!;
              const acik = secili.includes(a);
              return (
                <li key={a} className="flex min-h-10 items-center gap-2 rounded-lg bg-white/[0.04] px-2">
                  <input type="checkbox" checked={acik} onChange={() => tikla(a)} aria-label={`${o.ad} vitrinde görünsün`} className="h-4 w-4" />
                  <span className={`min-w-0 flex-1 truncate ${acik ? "text-white" : "text-white/45"}`}>{o.ad}</span>
                  {acik && (
                    <>
                      <button type="button" onClick={() => kaydir(a, -1)} className="min-h-8 rounded-md border border-white/15 px-2 text-xs">▲</button>
                      <button type="button" onClick={() => kaydir(a, 1)} className="min-h-8 rounded-md border border-white/15 px-2 text-xs">▼</button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={bekle} onClick={() => kaydet("kisisel")} className="min-h-9 rounded-lg bg-sky-400 px-3 text-xs font-semibold text-[#06202e] disabled:opacity-40">Bana kaydet</button>
            {yonetici && (
              <button type="button" disabled={bekle} onClick={() => kaydet("standart")} className="min-h-9 rounded-lg border border-sky-400/60 px-3 text-xs text-sky-200 disabled:opacity-40">Herkes için standart yap</button>
            )}
            {kaynak === "kisisel" && (
              <button type="button" disabled={bekle} onClick={() => sifirla("kisisel")} className="min-h-9 rounded-lg border border-white/20 px-3 text-xs">Varsayılana dön</button>
            )}
            {yonetici && kaynak !== "fabrika" && (
              <button type="button" disabled={bekle} onClick={() => sifirla("standart")} className="min-h-9 rounded-lg border border-white/20 px-3 text-xs text-white/70">Büro standardını sıfırla</button>
            )}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/10">
          {gorunen.length === 0 && <li className="py-3 text-white/45">Vitrin boş. “Vitrini düzenle” ile bilgi ekleyin.</li>}
          {gorunen.map((o) => (
            <li key={o.anahtar} className="py-3">
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-white/45">{o.ad}</p>
              <p className="break-words text-[0.95rem] font-medium leading-snug text-white">{o.deger || "—"}</p>
            </li>
          ))}
        </ul>
      )}

      {mesaj && (
        <p role="status" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/80">
          {mesaj.yazi}
          {mesaj.geri && (
            <button type="button" onClick={() => { const g = mesaj.geri!; setMesaj(null); g(); }} className="rounded-md border border-white/20 px-2 py-0.5 hover:bg-white/10">↶ Geri al</button>
          )}
        </p>
      )}
    </div>
  );
}
