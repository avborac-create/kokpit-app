"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Girdi, Secim } from "@/core/ui/form";
import { useSuzgecGorunumu, useTelefonEkrani } from "./suzgec-gorunumu";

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
  const [panelAcik, setPanelAcik] = useState(false);
  const secilenGorunum = useSuzgecGorunumu();
  // B ve C yalnız telefonda uygulanır; bilgisayar görünümü değişmez.
  const gorunum = useTelefonEkrani() ? secilenGorunum : "A";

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

  const vurgu = "!border-[var(--accent)] ring-2 ring-[var(--accent)]/40";

  const aramaKutusu = (
    <Girdi
      type="search"
      name="arama"
      placeholder="Müvekkil, karşı taraf, büro no, dosya no, birim, konu…"
      value={metin}
      onChange={(e) => setMetin(e.target.value)}
      autoComplete="off"
      className={`max-w-md max-md:!h-10 max-md:max-w-none max-md:!rounded-full max-md:w-full max-md:basis-full max-md:!text-sm ${aramaAktif ? vurgu : ""}`}
    />
  );
  const durumKutusu = (className: string) => (
    <Secim
      name="durum"
      value={durumSecimi}
      onChange={(e) => setDurumSecimi(e.target.value)}
      aria-label="Durum"
      className={`${className} ${durumAktif ? vurgu : ""}`}
    >
      <option value="">Tüm durumlar</option>
      {durumlar.map((d) => (
        <option key={d.id} value={d.kod}>
          {d.etiket}
        </option>
      ))}
    </Secim>
  );
  const catiKutusu = (className: string) => (
    <Secim
      name="cati"
      value={catiSecimi}
      onChange={(e) => setCatiSecimi(e.target.value)}
      aria-label="Çatı Kavram"
      className={`${className} ${catiSecimi ? vurgu : ""}`}
    >
      <option value="">Çatı Kavram: tümü</option>
      {catilar.map((c) => (
        <option key={c.id} value={c.id}>
          Çatı Kavram: {c.ad}
        </option>
      ))}
    </Secim>
  );
  const catiBaglantisi = (className: string) => (
    <Link href="/kokpit/cati-kavram" className={`text-sm text-[#6db8ff] hover:underline max-md:text-xs ${className}`}>Çatı Kavramları düzenle</Link>
  );
  const cmkKutusu = (className: string) => (
    <label className={`flex cursor-pointer items-center gap-1.5 text-sm text-white/70 max-md:text-xs ${className}`} title="CMK dosyaları ayrı listede tutulur; arama yazınca ve müvekkil süzgecinde zaten gelir.">
      <input type="checkbox" checked={cmkSecimi} onChange={(e) => setCmkSecimi(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
      CMK dahil
    </label>
  );
  const filtreRozeti = aktif && (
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
  );

  // Kapalı panelde de neyin süzüldüğü görünsün; çipe dokununca o süzgeç kalkar.
  const secililer = [
    durumAktif && { ad: durumlar.find((d) => d.kod === durumSecimi)?.etiket ?? durumSecimi, kaldir: () => setDurumSecimi("") },
    catiSecimi !== "" && { ad: catilar.find((c) => c.id === catiSecimi)?.ad ?? "Çatı Kavram", kaldir: () => setCatiSecimi("") },
    cmkSecimi && { ad: "CMK dahil", kaldir: () => setCmkSecimi(false) },
  ].filter((s) => s !== false);

  let icerik;
  if (gorunum === "B") {
    icerik = (
      <>
        <div className="flex w-full items-center gap-2">
          <div className="min-w-0 flex-1">{aramaKutusu}</div>
          <button
            type="button"
            onClick={() => setPanelAcik((a) => !a)}
            aria-expanded={panelAcik}
            className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold text-white ${secililer.length > 0 ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-white/20"}`}
          >
            Süzgeç{secililer.length > 0 ? ` (${secililer.length})` : ""} {panelAcik ? "▴" : "▾"}
          </button>
        </div>
        {panelAcik && (
          <div className="glass flex w-full flex-col gap-2 rounded-2xl p-3">
            <span className="text-xs font-semibold text-white/60">Durum</span>
            {durumKutusu("!min-h-11 !text-sm")}
            <span className="text-xs font-semibold text-white/60">Çatı Kavram</span>
            {catiKutusu("!min-h-11 !text-sm")}
            <div className="flex items-center justify-between gap-2 pt-1">
              {cmkKutusu("min-h-9")}
              {catiBaglantisi("")}
            </div>
          </div>
        )}
        {!panelAcik &&
          secililer.map((s) => (
            <button key={s.ad} type="button" onClick={s.kaldir} aria-label={`${s.ad} süzgecini kaldır`} className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-white">
              {s.ad} ✕
            </button>
          ))}
        {filtreRozeti}
      </>
    );
  } else if (gorunum === "C") {
    icerik = (
      <>
        {aramaKutusu}
        <div data-kaydirma className="flex w-full items-center gap-2 overflow-x-auto py-1">
          {durumKutusu("!h-9 !min-h-0 !w-40 shrink-0 !py-0 !text-sm")}
          {catiKutusu("!h-9 !min-h-0 !w-52 shrink-0 !py-0 !text-sm")}
          {cmkKutusu("h-9 shrink-0 whitespace-nowrap rounded-full bg-white/[0.06] px-3")}
          {catiBaglantisi("shrink-0 whitespace-nowrap px-1")}
        </div>
        {filtreRozeti}
      </>
    );
  } else {
    icerik = (
      <>
        {aramaKutusu}
        {durumKutusu("max-w-[10rem] max-md:!h-9 max-md:min-w-0 max-md:flex-1 max-md:!py-0 max-md:!text-sm")}
        {catiKutusu("max-w-[14rem] max-md:!h-9 max-md:min-w-0 max-md:flex-1 max-md:!py-0 max-md:!text-sm")}
        {catiBaglantisi("")}
        {cmkKutusu("max-md:ml-auto")}
        {filtreRozeti}
      </>
    );
  }

  return (
    <form className="mb-6 flex flex-wrap items-center gap-3 max-md:mb-2 max-md:gap-x-2 max-md:gap-y-1.5" onSubmit={(e) => e.preventDefault()}>
      {icerik}
    </form>
  );
}
