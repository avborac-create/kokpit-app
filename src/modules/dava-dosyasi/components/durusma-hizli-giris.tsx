"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { durusmaTarihiHatasi, durusmaTarihiUyarisi } from "@/modules/dava-dosyasi/lib/durusma-tarihi-denetimi";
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
  // Alan bilerek "serbest" (uncontrolled): React değeri zorla geri yazınca iPhone tarih seçicisindeki
  // "Reset" tuşu etkisiz kalıyordu.
  const alan = useRef<HTMLInputElement>(null);
  const [uyari, setUyari] = useState<string | null>(null);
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
        if (alan.current) alan.current.value = girdiDegeri(yeniIso);
        setUyari(null);
        setDuzenle(!yeniIso);
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Kaydedilemedi, lütfen tekrar deneyin.");
      }
    });
  }

  function kaydet(uyariyaRagmen = false) {
    const girdi = alan.current;
    const deger = girdi?.value ?? "";
    setHata(null);
    if (!deger) {
      setUyari(null);
      setHata(girdi?.validity.badInput ? "Tarih ya da saat yarım kaldı; ikisini de seçin." : "Önce duruşma günü ve saatini seçin.");
      return;
    }
    const tarih = new Date(`${deger}:00+03:00`);
    const engel = durusmaTarihiHatasi(tarih);
    if (engel) {
      setUyari(null);
      setHata(engel);
      return;
    }
    const sor = durusmaTarihiUyarisi(tarih);
    if (sor && !uyariyaRagmen) {
      setUyari(sor);
      return;
    }
    yaz(tarih.toISOString());
  }

  function temizle() {
    if (alan.current) alan.current.value = "";
    setHata(null);
    setUyari(null);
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
            ref={alan}
            type="datetime-local"
            defaultValue={girdiDegeri(kayitli)}
            min="2000-01-01T00:00"
            max="2099-12-31T23:59"
            onInput={() => {
              setHata(null);
              setUyari(null);
            }}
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
            onClick={() => kaydet()}
            className="rounded-lg bg-[#e5373d] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {bekliyor ? "Kaydediliyor…" : "Kaydet"}
          </button>
          <button type="button" onClick={temizle} className="text-sm text-white/50 hover:underline">
            Temizle
          </button>
          {kayitli && (
            <button type="button" onClick={() => { temizle(); setDuzenle(false); }} className="text-sm text-white/50 hover:underline">
              Vazgeç
            </button>
          )}
        </div>
      )}
      {uyari && (
        <p className="mt-2 text-sm text-amber-300">
          {uyari}{" "}
          <button type="button" disabled={bekliyor} onClick={() => kaydet(true)} className="underline">
            Doğru, yine de kaydet
          </button>
        </p>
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
