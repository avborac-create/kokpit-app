"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dosyaAlanlariniGuncelle } from "@/modules/dava-dosyasi/lib/actions";

// Sunucu UTC calistigi icin tarih Istanbul saatiyle (+03:00) acikca gonderilir.
const gosterimBicimi = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function girdiDegeri(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 16).replace(" ", "T");
}

// Dosya kartinda duruşma gununu tek adimda girmek icin: tarih-saat sec, Kaydet.
// Yanlis girilirse tekrar degistirilebilir, "Kaldır" ile silinebilir ve son
// kayittan hemen sonra "Geri al" ile onceki degere donulebilir.
export function DurusmaHizliGiris({ dosyaId, durusmaTarihi }: { dosyaId: string; durusmaTarihi: string | null }) {
  const router = useRouter();
  const [bekliyor, startTransition] = useTransition();
  const [kayitli, setKayitli] = useState<string | null>(durusmaTarihi);
  const [deger, setDeger] = useState(girdiDegeri(durusmaTarihi));
  const [onceki, setOnceki] = useState<{ iso: string | null } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [duzenle, setDuzenle] = useState(!durusmaTarihi);

  function yaz(yeniIso: string | null) {
    setHata(null);
    startTransition(async () => {
      try {
        await dosyaAlanlariniGuncelle(dosyaId, { durusmaTarihi: yeniIso ?? "" });
        setOnceki({ iso: kayitli });
        setKayitli(yeniIso);
        setDeger(girdiDegeri(yeniIso));
        setDuzenle(!yeniIso);
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Kaydedilemedi, lütfen tekrar deneyin.");
      }
    });
  }

  function kaydet() {
    if (!deger) {
      setHata("Önce duruşma günü ve saatini seçin.");
      return;
    }
    yaz(new Date(`${deger}:00+03:00`).toISOString());
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3" style={{ "--kart-renk": "#e5373d" } as React.CSSProperties}>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#8fb4e8]">Duruşma Günü</p>
      {kayitli && !duzenle ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[15px] font-semibold text-white">{gosterimBicimi.format(new Date(kayitli))}</span>
          <button type="button" onClick={() => setDuzenle(true)} className="text-sm text-[#8fb4e8] hover:underline">
            Değiştir
          </button>
          <button type="button" disabled={bekliyor} onClick={() => yaz(null)} className="text-sm text-white/50 hover:underline">
            Kaldır
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="datetime-local"
            value={deger}
            onChange={(e) => setDeger(e.target.value)}
            // Tarayıcı takvimi yalnız küçük simgeye tıklanınca açar; alanın herhangi bir yerine tıklamak da açsın.
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.();
              } catch {
                /* showPicker desteklenmiyorsa ya da zaten açıksa sessizce geç */
              }
            }}
            aria-label="Duruşma günü ve saati"
            className="alan-bmw [color-scheme:dark]"
          />
          <button
            type="button"
            disabled={bekliyor}
            onClick={kaydet}
            className="rounded-lg bg-[#e5373d] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {bekliyor ? "Kaydediliyor…" : "Kaydet"}
          </button>
          {kayitli && (
            <button type="button" onClick={() => { setDeger(girdiDegeri(kayitli)); setDuzenle(false); }} className="text-sm text-white/50 hover:underline">
              Vazgeç
            </button>
          )}
        </div>
      )}
      {onceki && !bekliyor && (
        <p className="mt-2 text-xs text-white/60">
          Kaydedildi.{" "}
          <button type="button" onClick={() => { const o = onceki.iso; yaz(o); setOnceki(null); }} className="text-[#8fb4e8] hover:underline">
            Yanlışsa geri al
          </button>
        </p>
      )}
      {hata && <p className="mt-2 text-sm text-red-300">{hata}</p>}
      <p className="mt-1 text-xs text-white/40">Girilen gün takvime otomatik işlenir.</p>
    </div>
  );
}
