"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { genelAlanDegeriYaz, genelAlanGuncelle, genelSatirAlaniEkle } from "../lib/genel-yapboz-actions";
import type { OzelAlan } from "./genel-ozel-paneller";

const TURLER: Record<string, string> = { esnek: "Esnek (her veri)", metin: "Yazı", sayi: "Sayı", tutar: "Tutar (₺)", tarih: "Tarih" };
const girdi = "w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm font-normal text-white";
const dugme = "min-h-8 rounded-lg border border-white/15 px-3 text-xs text-white/80 hover:bg-white/10 disabled:opacity-40";

// Birden çok karşı taraf varsa kutu her biri için ayrı tutulur: değer {tarafId: yazı} olarak saklanır.
function cozumle(deger: string): Record<string, string> {
  try {
    const v = JSON.parse(deger);
    return v && typeof v === "object" && !Array.isArray(v) ? v : { "": deger };
  } catch {
    return deger ? { "": deger } : {};
  }
}

export function KutuEkle({ turKodu, satir }: { turKodu: string | null; satir: string }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [ad, setAd] = useState("");
  const [tur, setTur] = useState("esnek");
  const [hata, setHata] = useState("");
  const [bekle, basla] = useTransition();

  if (!acik) {
    return (
      <button type="button" onClick={() => setAcik(true)} className="mt-2 text-xs font-medium text-[var(--link)] hover:underline">
        + Altına kutu ekle
      </button>
    );
  }
  const ekle = () =>
    basla(async () => {
      const s = await genelSatirAlaniEkle(turKodu, satir, ad, tur);
      if (!s.ok) return setHata(s.hata);
      setAcik(false);
      setAd("");
      router.refresh();
    });
  return (
    <div
      className="mt-2 flex max-w-sm flex-col gap-2 rounded-xl border border-white/15 bg-black/20 p-3"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          if (ad.trim()) ekle();
        }
      }}
    >
      <input autoFocus className={girdi} placeholder="Kutunun adı (ör. Karşı taraf sıfatı)" value={ad} onChange={(e) => setAd(e.target.value)} />
      <select aria-label="Veri türü" className={girdi} value={tur} onChange={(e) => setTur(e.target.value)}>
        {Object.entries(TURLER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <p className="text-xs text-white/45">Kutu bu dosya türündeki tüm dosyalarda görünür.</p>
      {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
      <div className="flex gap-2">
        <button type="button" className={dugme} disabled={bekle || !ad.trim()} onClick={ekle}>Ekle</button>
        <button type="button" className={dugme} onClick={() => setAcik(false)}>Vazgeç</button>
      </div>
    </div>
  );
}

type Taraf = { id: string; ad: string };

export function SatirKutulari({ dosyaId, alanlar, yonetici, taraflar }: { dosyaId: string; alanlar: OzelAlan[]; yonetici: boolean; taraflar?: Taraf[] }) {
  const [gizlileriGoster, setGizlileriGoster] = useState(false);
  const gizliSayisi = alanlar.filter((a) => a.gizli).length;
  return (
    <>
      {alanlar.filter((a) => !a.gizli || gizlileriGoster).map((a) => (
        <Kutu key={a.id} alan={a} dosyaId={dosyaId} yonetici={yonetici} taraflar={taraflar} />
      ))}
      {yonetici && gizliSayisi > 0 && (
        <button type="button" onClick={() => setGizlileriGoster((v) => !v)} className="px-4 py-1 text-xs text-white/40 hover:underline sm:px-5">
          {gizlileriGoster ? "Gizli kutuları kapat" : `${gizliSayisi} gizli kutu`}
        </button>
      )}
    </>
  );
}

function Kutu({ alan, dosyaId, yonetici, taraflar }: { alan: OzelAlan; dosyaId: string; yonetici: boolean; taraflar?: Taraf[] }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [bekle, basla] = useTransition();
  const [hata, setHata] = useState("");
  const [onceki, setOnceki] = useState<string | null>(null);
  const [taslak, setTaslak] = useState<Record<string, string>>({});
  const [adTaslak, setAdTaslak] = useState(alan.ad);

  const tarafli = taraflar && taraflar.length > 0 ? taraflar : null;
  const kayitli = tarafli ? cozumle(alan.deger) : { "": alan.deger };
  // Karşı taraf sonradan bağlandıysa, tarafsız girilmiş eski değer ilk tarafta görünür.
  if (tarafli && kayitli[""] && !kayitli[tarafli[0].id]) kayitli[tarafli[0].id] = kayitli[""];
  const goster = (v: string) => (alan.veriTuru === "tarih" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split("-").reverse().join(".") : v);
  const satirlar = tarafli ? tarafli.map((t) => ({ id: t.id, ad: tarafli.length > 1 ? t.ad : "" })) : [{ id: "", ad: "" }];
  const bos = satirlar.every((s) => !kayitli[s.id]);

  const yaz = (deger: string, geriAlma: boolean) =>
    basla(async () => {
      setHata("");
      const s = await genelAlanDegeriYaz(alan.id, dosyaId, deger);
      if (!s.ok) return setHata(s.hata);
      setOnceki(geriAlma ? null : (s.onceki ?? ""));
      setAcik(false);
      router.refresh();
    });
  const kaydet = () => {
    if (!tarafli) return yaz(taslak[""] ?? "", false);
    // Dosyadan çıkarılmış tarafların değeri silinmeden korunur.
    const yeni = Object.fromEntries(Object.entries({ ...kayitli, ...taslak, "": "" }).filter(([, v]) => v.trim()));
    yaz(Object.keys(yeni).length ? JSON.stringify(yeni) : "", false);
  };
  const tanim = (degisim: { ad?: string; gizli?: boolean }) =>
    basla(async () => {
      const s = await genelAlanGuncelle(alan.id, degisim);
      if (!s.ok) return setHata(s.hata);
      setAcik(false);
      router.refresh();
    });
  const ac = () => {
    setTaslak({ ...kayitli });
    setAdTaslak(alan.ad);
    setHata("");
    setAcik(true);
  };

  return (
    <div className={`border-b border-white/[0.06] px-4 py-1.5 last:border-b-0 sm:px-5 ${alan.gizli ? "opacity-50" : ""}`} onClick={(e) => e.stopPropagation()}>
      {acik ? (
        <div
          className="flex max-w-md flex-col gap-2"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") setAcik(false);
            if (e.key === "Enter") {
              e.preventDefault();
              kaydet();
            }
          }}
        >
          <p className="text-xs font-medium text-[#8fb4e8]">{alan.ad}</p>
          {satirlar.map((s, i) => (
            <label key={s.id} className="block text-xs font-normal text-white/60">
              {s.ad}
              <input
                autoFocus={i === 0}
                type={alan.veriTuru === "tarih" ? "date" : "text"}
                inputMode={alan.veriTuru === "sayi" || alan.veriTuru === "tutar" ? "decimal" : undefined}
                aria-label={s.ad ? `${alan.ad}: ${s.ad}` : alan.ad}
                className={girdi}
                value={taslak[s.id] ?? ""}
                onChange={(e) => setTaslak((o) => ({ ...o, [s.id]: e.target.value }))}
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={dugme} disabled={bekle} onClick={kaydet}>Kaydet</button>
            <button type="button" className={dugme} onClick={() => setAcik(false)}>Vazgeç</button>
          </div>
          {yonetici && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2">
              <input aria-label="Kutu adı" className={`${girdi} max-w-[14rem]`} value={adTaslak} onChange={(e) => setAdTaslak(e.target.value)} />
              <button type="button" className={dugme} disabled={bekle || !adTaslak.trim() || adTaslak === alan.ad} onClick={() => tanim({ ad: adTaslak })}>Adı değiştir</button>
              <button type="button" className={dugme} disabled={bekle} onClick={() => tanim({ gizli: !alan.gizli })}>{alan.gizli ? "Kutuyu göster" : "Kutuyu gizle"}</button>
            </div>
          )}
        </div>
      ) : (
        <button type="button" onClick={ac} className="flex w-full flex-wrap items-baseline gap-x-4 text-left">
          <span className="min-w-[7.5rem] text-xs font-medium text-[#8fb4e8] sm:min-w-[10rem] sm:text-sm">{alan.ad}</span>
          <span className="min-w-0 flex-1 break-words text-base font-semibold text-white">
            {bos ? <span className="text-sm font-medium text-[#ffb86b]">+ ekle</span> : satirlar.map((s) => <span key={s.id} className="block">{s.ad && <span className="text-sm font-normal text-white/55">{s.ad}: </span>}{goster(kayitli[s.id] ?? "") || "—"}</span>)}
          </span>
          <span className="text-sm text-white/35">✎</span>
        </button>
      )}
      {onceki !== null && !acik && (
        <button type="button" disabled={bekle} onClick={() => yaz(onceki, true)} className="text-xs font-semibold text-[var(--link)] hover:underline">↶ Geri al</button>
      )}
      {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
    </div>
  );
}
