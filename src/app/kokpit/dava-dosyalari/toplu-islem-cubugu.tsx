"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  davaDosyalariTopluDurum,
  davaDosyalariTopluSil,
  davaDosyalariTopluSorumlu,
} from "@/modules/dava-dosyasi/lib/actions";
import { yeniKumeKur, yeniKumeyiGeriAl } from "@/modules/dava-dosyasi/lib/kume-actions";
import { OnayliButon } from "@/core/ui/onayli-buton";

const kutu = "rounded-none border border-white/20 bg-white/[0.08] px-2 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";

// Secili dosyalar icin toplu islem cubugu: durum degistir, sorumlu avukat ata, sil.
export function TopluIslemCubugu({
  secililer,
  durumlar,
  avukatlar,
  kumeOnerisi,
  silmeYetkisiVar,
  temizle,
}: {
  secililer: { id: string; etiket: string }[];
  durumlar: { id: string; etiket: string }[];
  avukatlar: { id: string; adSoyad: string }[];
  kumeOnerisi: string;
  silmeYetkisiVar: boolean;
  temizle: () => void;
}) {
  const router = useRouter();
  const [mesaj, setMesaj] = useState("");
  const [beklemede, basla] = useTransition();
  const idler = secililer.map((s) => s.id);
  const [kumeAcik, setKumeAcik] = useState(false);
  const [kumeAd, setKumeAd] = useState(kumeOnerisi);
  const [lider, setLider] = useState("");
  const [kumeHata, setKumeHata] = useState("");
  const [geri, setGeri] = useState<{ kumeId: string; eskiler: Record<string, string | null> } | null>(null);
  function kumeKur() {
    setMesaj("");
    setKumeHata("");
    basla(async () => {
      try {
        const s = await yeniKumeKur({ dosyaIdleri: idler, ad: kumeAd, liderId: lider || null });
        if (!s.ok) return setKumeHata(s.hata);
        setGeri({ kumeId: s.kumeId, eskiler: s.eskiler });
        setKumeAcik(false);
        setMesaj("Küme kuruldu.");
        router.refresh();
      } catch {
        // Sunucu hatasında sessizce kalmasın: paneldeki hata alanında göster.
        setKumeHata("Küme kurulamadı. Lütfen tekrar deneyin; sorun sürerse sistem yöneticisine bildirin.");
      }
    });
  }
  function kumeGeriAl() {
    if (!geri) return;
    basla(async () => {
      await yeniKumeyiGeriAl(geri.kumeId, geri.eskiler);
      setGeri(null);
      setMesaj("Küme geri alındı.");
      router.refresh();
    });
  }

  function calistir(is: () => Promise<{ hata?: string; mesaj?: string }>) {
    setMesaj("");
    basla(async () => {
      const s = await is();
      if (s.hata) setMesaj(s.hata);
      else {
        setMesaj(s.mesaj ?? "Tamamlandı.");
        router.refresh();
      }
    });
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center gap-2 border-t-[3px] border-[#1c69d4] bg-[var(--yuzey,#1c2432)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl"
      role="region"
      aria-label="Toplu işlemler"
    >
      <span className="text-sm font-semibold uppercase tracking-wide text-white">{secililer.length} dosya seçili</span>

      <button type="button" disabled={beklemede || secililer.length < 2} onClick={() => setKumeAcik(!kumeAcik)} title={secililer.length < 2 ? "Küme için en az 2 dosya seçin" : undefined} className="rounded-none bg-amber-400 px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-40">Küme kur</button>
      {geri && <button type="button" onClick={kumeGeriAl} disabled={beklemede} className="text-sm text-emerald-300 underline">↶ Kümeyi geri al</button>}
      {kumeAcik && (
        <div className="w-full space-y-1.5 border border-white/15 bg-black/20 p-2 text-sm">
          <label className="block text-xs text-white/60">Küme adı
            <input value={kumeAd} onChange={(e) => setKumeAd(e.target.value)} className={`${kutu} mt-0.5 w-full`} />
          </label>
          <p className="text-xs text-white/60">Lider dosya</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {secililer.map((s) => (
              <label key={s.id} className="flex items-center gap-1.5 text-xs text-white/85"><input type="radio" name="topluKumeLider" checked={lider === s.id} onChange={() => setLider(s.id)} /> {s.etiket}</label>
            ))}
            <label className="flex items-center gap-1.5 text-xs text-white/85"><input type="radio" name="topluKumeLider" checked={lider === ""} onChange={() => setLider("")} /> Sonra seçeceğim</label>
          </div>
          {kumeHata && (
            <p role="alert" className="border border-red-400/60 bg-red-500/15 px-2 py-1 text-xs text-red-200">{kumeHata}</p>
          )}
          <div className="flex gap-2">
            <button type="button" disabled={beklemede || !kumeAd.trim()} onClick={kumeKur} className="bg-amber-400 px-3 py-1 text-xs font-semibold text-black disabled:opacity-40">Kümeyi kur</button>
            <button type="button" onClick={() => { setKumeAcik(false); setKumeHata(""); }} className="border border-white/20 px-3 py-1 text-xs text-white/80">Vazgeç</button>
          </div>
        </div>
      )}

      <select
        className={kutu}
        disabled={beklemede}
        value=""
        aria-label="Durumu değiştir"
        onChange={(e) => {
          const durumId = e.target.value;
          if (durumId) calistir(() => davaDosyalariTopluDurum(idler, durumId));
        }}
      >
        <option value="">Durumu değiştir…</option>
        {durumlar.map((d) => (
          <option key={d.id} value={d.id}>
            {d.etiket}
          </option>
        ))}
      </select>

      <select
        className={kutu}
        disabled={beklemede}
        value=""
        aria-label="Sorumlu avukatı ata"
        onChange={(e) => {
          const v = e.target.value;
          if (v) calistir(() => davaDosyalariTopluSorumlu(idler, v === "-" ? null : v));
        }}
      >
        <option value="">Sorumlu avukat ata…</option>
        <option value="-">(Sorumluyu kaldır)</option>
        {avukatlar.map((a) => (
          <option key={a.id} value={a.id}>
            {a.adSoyad}
          </option>
        ))}
      </select>

      {silmeYetkisiVar && (
        <OnayliButon
          sifreIste
          boyut="kompakt"
          className="!rounded-none !bg-[#c0392b] !font-bold !uppercase !tracking-wide !text-white hover:!bg-[#d04a3b]"
          mesaj={`Seçili ${secililer.length} dosya silinecek. Finansal kaydı olan veya alt dosyası bulunan dosyalar silinmez; bunlar işlem sonunda listelenir. Devam etmek için şifrenizi girin.`}
          eylem={async (sifre) => {
            const s = await davaDosyalariTopluSil(idler, sifre);
            if (s.hata) return { hata: s.hata };
            router.refresh();
            if (s.hatalar.length > 0) {
              const etiket = (id: string) => secililer.find((x) => x.id === id)?.etiket ?? id;
              return {
                hata: `${s.silinen} dosya silindi, ${s.hatalar.length} dosya silinemedi: ${s.hatalar.map((h) => `${etiket(h.id)} (${h.hata})`).join("; ")}`,
              };
            }
            temizle();
          }}
        >
          Seçilenleri sil
        </OnayliButon>
      )}

      <button type="button" onClick={temizle} className="px-3 py-1.5 text-sm uppercase tracking-wide text-white/70 hover:bg-white/10 hover:text-white">
        Seçimi temizle
      </button>
      {mesaj && <span className="basis-full text-xs text-white/70">{mesaj}</span>}
    </div>
  );
}
