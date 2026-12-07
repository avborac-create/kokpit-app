"use client";

import { useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { NeIcin } from "./ne-icin";

// Hızlı işlem çubuğunun etkileşimli parçaları: küçük düğmeler, formlar ortada küçük pencerede açılır.
// Sunucu hatası sayfayı bozmaz, pencerede okunur. Renkler uygulamanın temasından gelir.
type Eylem = (formData: FormData) => Promise<{ hata?: string }>;

const ana = "rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[#ffffff] hover:opacity-90 disabled:opacity-50";
const ikincil = "rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white hover:bg-white/10";
const kucukDugme = "rounded-md border border-white/20 px-2 py-0.5 text-xs text-white/80 hover:bg-white/10 hover:text-white";
const alan = "mt-1 w-full rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]";

function useGonder(eylem: Eylem, bitince?: () => void) {
  const router = useRouter();
  const [beklemede, baslat] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const gonder = (formData: FormData) => {
    setHata(null);
    baslat(async () => {
      try {
        const sonuc = await eylem(formData);
        if (sonuc.hata) return setHata(sonuc.hata);
        bitince?.();
        router.refresh();
      } catch {
        setHata("İşlem yapılamadı. Sayfayı yenileyip tekrar deneyin.");
      }
    });
  };
  return { gonder, beklemede, hata, temizle: () => setHata(null) };
}

const HataYazisi = ({ hata }: { hata: string | null }) => (hata ? <p className="mt-2 text-sm font-medium text-[#ff7a70]">{hata}</p> : null);

// Cam (backdrop-filter) yüzeylerin içine hapsolmasın diye pencere doğrudan body'ye çizilir.
function Pencere({ baslik, kapat, children }: { baslik: string; kapat: () => void; children: ReactNode }) {
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onKeyDown={(e) => e.key === "Escape" && kapat()}>
      <div role="dialog" aria-modal="true" aria-label={baslik} className="glass-strong max-h-[90svh] w-full max-w-sm overflow-y-auto rounded-2xl p-4">
        <p className="mb-3 text-base font-semibold text-white">{baslik}</p>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export type Secim = {
  ad: string;
  soru: string;
  secenekler: { id: string; etiket: string }[];
  varsayilan?: string; // verilmezse kullanıcı seçmek zorunda
  nottaKullan?: boolean; // not boş bırakılırsa seçilen etiket açıklama olur
};

type KutuAyari = {
  soru: string;
  eylem: Eylem;
  sabit: Record<string, string>;
  bugun: string;
  secimler?: Secim[];
  neIcin?: boolean; // not alanı yerine zorunlu "Ne için?"
  uyari?: string; // formun başında dikkat notu (ör. aynı borç iki kez yazılmasın)
};

function GirisFormu({ eylem, sabit, bugun, secimler = [], neIcin, uyari, kapat }: KutuAyari & { kapat: () => void }) {
  const { gonder, beklemede, hata } = useGonder(eylem, kapat);
  return (
    <form
      action={(formData: FormData) => {
        const s = secimler.find((x) => x.nottaKullan);
        if (s && !String(formData.get("aciklama") ?? "").trim()) {
          formData.set("aciklama", s.secenekler.find((x) => x.id === formData.get(s.ad))?.etiket ?? "");
        }
        gonder(formData);
      }}
      className="space-y-3"
    >
      {Object.entries(sabit).map(([ad, deger]) => (
        <input key={ad} type="hidden" name={ad} value={deger} />
      ))}
      {uyari && <p className="rounded-lg border border-[#f2b04c]/50 bg-[#f2b04c]/15 px-3 py-2 text-sm text-white">⚠ {uyari}</p>}
      <label className="block text-xs text-white/60">
        Tutar
        <div className="mt-1">
          <ParaGirdisi name="tutar" required />
        </div>
      </label>
      {secimler.map((s) => (
        <label key={s.ad} className="block text-xs text-white/60">
          {s.soru}
          <select name={s.ad} className={alan} defaultValue={s.varsayilan ?? ""} required>
            {s.varsayilan === undefined && (
              <option value="" disabled>
                Seçin…
              </option>
            )}
            {s.secenekler.map((o) => (
              <option key={o.id} value={o.id}>
                {o.etiket}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label className="block text-xs text-white/60">
        Tarih
        <input type="date" name="tarih" defaultValue={bugun} required className={alan} />
      </label>
      {neIcin ? (
        <NeIcin />
      ) : (
        <label className="block text-xs text-white/60">
          Not (istersen)
          <input type="text" name="aciklama" className={alan} />
        </label>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={kapat} className={ikincil}>
          Vazgeç
        </button>
        <button type="submit" disabled={beklemede} className={ana}>
          {beklemede ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
      <HataYazisi hata={hata} />
    </form>
  );
}

export function HizliGiris({ dugme, kucuk, birincil, ...ayar }: KutuAyari & { dugme: string; kucuk?: boolean; birincil?: boolean }) {
  const [acik, setAcik] = useState(false);
  const kapat = () => setAcik(false);
  return (
    <>
      <button type="button" onClick={() => setAcik(true)} className={kucuk ? kucukDugme : birincil ? ana : ikincil}>
        {dugme}
      </button>
      {acik && (
        <Pencere baslik={ayar.soru} kapat={kapat}>
          <GirisFormu {...ayar} kapat={kapat} />
        </Pencere>
      )}
    </>
  );
}

// Her para çıkışı harcama değildir: pencerede önce ne olduğu seçilir.
//  Harcandı = gitti, müvekkil borçlanır.  Yatırıldı = müvekkilin parası başka yerde duruyor (virman).
export function ParaCikisi({ harcama, yatirma, yatirmaYok }: { harcama?: KutuAyari; yatirma?: KutuAyari; yatirmaYok: string }) {
  const [acik, setAcik] = useState(false);
  const [tur, setTur] = useState<"harcama" | "yatirma">("harcama");
  const kapat = () => setAcik(false);
  const secili = tur === "harcama" ? harcama : yatirma;
  const sekme = (deger: "harcama" | "yatirma", ad: string) => (
    <button
      type="button"
      onClick={() => setTur(deger)}
      aria-pressed={tur === deger}
      className={`flex-1 rounded-md px-2 py-1.5 text-sm ${tur === deger ? "bg-[var(--accent)] text-[#ffffff]" : "text-white/70 hover:bg-white/10"}`}
    >
      {ad}
    </button>
  );
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTur(harcama ? "harcama" : "yatirma");
          setAcik(true);
        }}
        className={ikincil}
      >
        + Para çıkışı
      </button>
      {acik && (
        <Pencere baslik="Para çıkışı" kapat={kapat}>
          <div className="mb-1 flex gap-1 rounded-lg border border-white/15 p-1">
            {harcama && sekme("harcama", "Harcandı")}
            {sekme("yatirma", "Yatırıldı")}
          </div>
          <p className="mb-3 text-xs text-white/50">{tur === "harcama" ? "Posta, harç, noter… geri gelmez." : "İcra veznesi, teminat, avans… geri gelebilir."}</p>
          {secili ? (
            <GirisFormu key={tur} {...secili} kapat={kapat} />
          ) : (
            <>
              <p className="mb-3 text-sm text-[#ff7a70]">{yatirmaYok}</p>
              <button type="button" onClick={kapat} className={ikincil}>
                Vazgeç
              </button>
            </>
          )}
        </Pencere>
      )}
    </>
  );
}
