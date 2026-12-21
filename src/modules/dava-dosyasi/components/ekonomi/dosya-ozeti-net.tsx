"use client";

import { useEffect, useState } from "react";

type Satir = { hesapId: string; no: number; ad: string; tur: "OZEL" | "BORCLANDIRICI" | "MUVEKKIL_VARLIGI" | null; varlikTuru: string | null; borc: number; alacak: number };

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
// Hakediş varsayılan dahil; avans, iade, bloke, emanet varsayılan hariç. Kutular kullanıcıya göre hatırlanır.
const varsayilanDahil = (s: Satir) => s.varlikTuru === "hakedis";

// Dosya özeti sonucu: dahil edilen müvekkil varlıkları − borçlandırıcı hesapların toplamı.
// Hesap türünden beslenir; ileride eklenen hesaplar kendiliğinden kutu olarak gelir. Cari iç detay vermez.
export function DosyaOzetiNet({ hesaplar, anahtar, baslik }: { hesaplar: Satir[]; anahtar: string; baslik: string }) {
  const varliklar = hesaplar.filter((h) => h.tur === "MUVEKKIL_VARLIGI");
  const borclar = hesaplar.filter((h) => h.tur === "BORCLANDIRICI");
  const [dahil, setDahil] = useState<Record<string, boolean>>(() => Object.fromEntries(varliklar.map((v) => [v.hesapId, varsayilanDahil(v)])));
  useEffect(() => {
    try {
      const kayitli = JSON.parse(localStorage.getItem(`ozetDahil:${anahtar}`) ?? "{}") as Record<string, boolean>;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDahil((o) => ({ ...o, ...kayitli }));
    } catch {}
  }, [anahtar]);
  const degistir = (id: string, v: boolean) =>
    setDahil((o) => {
      const yeni = { ...o, [id]: v };
      try {
        localStorage.setItem(`ozetDahil:${anahtar}`, JSON.stringify(yeni));
      } catch {}
      return yeni;
    });

  if (varliklar.length === 0 && borclar.length === 0) return null;
  const yuvarla = (n: number) => Math.round(n * 100) / 100 + 0;
  const varlikTutar = (h: Satir) => yuvarla(h.alacak - h.borc);
  const borcTutar = (h: Satir) => yuvarla(h.borc - h.alacak);
  const varlikToplam = yuvarla(varliklar.filter((v) => dahil[v.hesapId]).reduce((t, v) => t + varlikTutar(v), 0));
  const borcToplam = yuvarla(borclar.reduce((t, b) => t + borcTutar(b), 0));
  const net = yuvarla(varlikToplam - borcToplam);

  const dahilSayisi = varliklar.filter((v) => dahil[v.hesapId]).length;
  return (
    <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <h2 className="text-2xl font-bold tracking-tight text-white">{baslik}</h2>
      <p className="mt-2 text-sm text-white/55">{net >= 0 ? "Müvekkile ödenecek" : "Müvekkilden alınacak"}</p>
      <p className={`text-4xl font-bold tabular-nums ${net >= 0 ? "text-[#32d74b]" : "text-[#ff7a70]"}`}>{para.format(Math.abs(net))}</p>
      <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm">
        <p className="flex justify-between text-white/80">
          <span>Müvekkil varlıkları</span>
          <span className="tabular-nums">{para.format(varlikToplam)}</span>
        </p>
        <p className="flex justify-between text-white/80">
          <span>Borçlandırıcı hesaplar</span>
          <span className="tabular-nums">− {para.format(borcToplam)}</span>
        </p>
      </div>
      {hesaplar.some((h) => !h.tur) && <p className="mt-2 text-xs text-[#ff7a70]">Türü seçilmemiş hesaplar sonuca girmez.</p>}
      <details className="mt-3 border-t border-white/10 pt-2 text-sm">
        <summary className="cursor-pointer select-none text-xs text-white/55 hover:text-white">Sonuca hangi hesaplar dahil? ({dahilSayisi}/{varliklar.length})</summary>
        <div className="mt-2">
          {varliklar.map((v) => (
            <label key={v.hesapId} className="flex cursor-pointer items-center justify-between gap-2 py-0.5 text-sm text-white/80">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={!!dahil[v.hesapId]} onChange={(e) => degistir(v.hesapId, e.target.checked)} />
                {v.ad}
              </span>
              <span className={`tabular-nums ${dahil[v.hesapId] ? "" : "text-white/40"}`}>{para.format(varlikTutar(v))}</span>
            </label>
          ))}
          {borclar.length > 0 && <p className="mb-0.5 mt-2 text-xs text-white/45">Borçlandırıcı hesaplar (hepsi dahil)</p>}
          {borclar.map((b) => (
            <p key={b.hesapId} className="flex justify-between py-0.5 text-sm text-white/70">
              <span>{b.ad}</span>
              <span className="tabular-nums">{para.format(borcTutar(b))}</span>
            </p>
          ))}
        </div>
      </details>
    </div>
  );
}
