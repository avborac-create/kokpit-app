"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Girdi, Secim } from "@/core/ui/form";

type Props = {
  arama: string;
  durum: string;
  musteri?: string;
  grup?: boolean;
  cmk: boolean;
  cati: string;
  catilar: { id: string; ad: string }[];
  durumlar: { id: string; kod: string; etiket: string }[];
};

/**
 * Dosya listesi filtresi: yazdikca (kisa gecikmeyle) ve secim degisince aninda
 * uygulanir. Filtre aktifken kutu vurgulanir ve "Filtre aktif" rozeti +
 * "Temizle" dugmesi gorunur (genel kural: arama kutulari canli filtreler ve
 * aktif filtre gozden kacmaz).
 */
export function DosyaFiltre({ arama, durum, musteri, grup, cmk, cati, catilar, durumlar }: Props) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  const [metin, setMetin] = useState(arama);
  const [durumSecimi, setDurumSecimi] = useState(durum);
  const [cmkSecimi, setCmkSecimi] = useState(cmk);
  const [catiSecimi, setCatiSecimi] = useState(cati);
  const ilk = useRef(true);

  useEffect(() => {
    if (ilk.current) {
      ilk.current = false;
      return;
    }
    if (metin.trim() === arama.trim() && durumSecimi === durum && cmkSecimi === cmk && catiSecimi === cati) return;
    const zamanlayici = setTimeout(() => {
      // Bos deger de gonderilir: anahtarin varligi "kullanici filtreyi kaldirdi" demektir (bkz. page.tsx).
      const q = new URLSearchParams();
      if (musteri) q.set("musteri", musteri);
      if (musteri && grup) q.set("grup", "1");
      q.set("arama", metin.trim());
      q.set("durum", durumSecimi);
      if (cmkSecimi) q.set("cmk", "1");
      if (catiSecimi) q.set("cati", catiSecimi);
      baslat(() => router.replace(`/kokpit/dava-dosyalari?${q.toString()}`, { scroll: false }));
    }, 250);
    return () => clearTimeout(zamanlayici);
  }, [metin, durumSecimi, cmkSecimi, arama, durum, cmk, catiSecimi, cati, musteri, grup, router]);

  const aramaAktif = metin.trim() !== "";
  const durumAktif = durumSecimi !== "";
  const aktif = aramaAktif || durumAktif || Boolean(musteri) || cmkSecimi || catiSecimi !== "";

  return (
    <form className="mb-6 flex flex-wrap items-center gap-3 max-md:mb-2 max-md:gap-x-2 max-md:gap-y-1.5" onSubmit={(e) => e.preventDefault()}>
      <Girdi
        type="search"
        name="arama"
        placeholder="Müvekkil, karşı taraf, büro no, dosya no, birim, konu…"
        value={metin}
        onChange={(e) => setMetin(e.target.value)}
        autoComplete="off"
        className={`max-w-md max-md:!h-10 max-md:max-w-none max-md:!rounded-full max-md:w-full max-md:basis-full max-md:!text-sm ${aramaAktif ? "!border-[var(--accent)] ring-2 ring-[var(--accent)]/40" : ""}`}
      />
      <Secim
        name="durum"
        value={durumSecimi}
        onChange={(e) => setDurumSecimi(e.target.value)}
        className={`max-w-[10rem] max-md:!h-9 max-md:min-w-fit max-md:flex-none max-md:!py-0 max-md:!text-sm ${durumAktif ? "!border-[var(--accent)] ring-2 ring-[var(--accent)]/40" : ""}`}
      >
        <option value="">Tüm durumlar</option>
        {durumlar.map((d) => (
          <option key={d.id} value={d.kod}>
            {d.etiket}
          </option>
        ))}
      </Secim>
      <Secim
        name="cati"
        value={catiSecimi}
        onChange={(e) => setCatiSecimi(e.target.value)}
        aria-label="Çatı Kavram"
        className={`max-w-[14rem] max-md:!h-9 max-md:min-w-fit max-md:max-w-full max-md:flex-1 max-md:!py-0 max-md:!text-sm ${catiSecimi ? "!border-[var(--accent)] ring-2 ring-[var(--accent)]/40" : ""}`}
      >
        <option value="">Çatı Kavram: tümü</option>
        {catilar.map((c) => (
          <option key={c.id} value={c.id}>
            Çatı Kavram: {c.ad}
          </option>
        ))}
      </Secim>
      <Link href="/kokpit/cati-kavram" className="text-sm text-[#6db8ff] hover:underline max-md:text-xs">Çatı Kavramları düzenle</Link>
      <label className="flex cursor-pointer items-center gap-1.5 text-sm text-white/70 max-md:ml-auto max-md:text-xs" title="CMK dosyaları ayrı listede tutulur; arama yazınca ve müvekkil süzgecinde zaten gelir.">
        <input type="checkbox" checked={cmkSecimi} onChange={(e) => setCmkSecimi(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
        CMK dahil
      </label>
      {aktif && (
        <div className="flex items-center gap-2 rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-white">
          <span>{bekliyor ? "Filtreleniyor…" : "⚠ Liste filtreli"}</span>
          <button
            type="button"
            onClick={() => {
              setMetin("");
              setDurumSecimi("");
              setCmkSecimi(false);
              setCatiSecimi("");
              baslat(() => router.replace("/kokpit/dava-dosyalari?temizle=1", { scroll: false }));
            }}
            className="rounded-full bg-white/15 px-2 py-0.5 hover:bg-white/30"
          >
            Filtreyi temizle ✕
          </button>
        </div>
      )}
    </form>
  );
}
