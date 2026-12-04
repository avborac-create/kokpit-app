"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ParaGirdisi } from "@/core/ui/para-girdisi";

// Hikâye ekranının (D + Apple) etkileşimli parçaları. Sunucu hatası sayfayı bozmaz, düğmenin altında okunur.
type Eylem = (formData: FormData) => Promise<{ hata?: string }>;

const mavi = "block w-full rounded-full bg-[#0071e3] px-5 py-4 text-center text-lg font-semibold text-[#ffffff] hover:bg-[#0077ed] disabled:opacity-50";
const beyaz = "block w-full rounded-full border-2 border-[#d2d2d7] bg-[#ffffff] px-5 py-3 text-center text-base font-semibold text-[#1d1d1f] hover:bg-[#f5f5f7]";
const alan = "w-full rounded-2xl border-2 border-[#d2d2d7] bg-[#ffffff] px-4 py-3 text-base text-[#1d1d1f]";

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
  return { gonder, beklemede, hata };
}

const HataYazisi = ({ hata }: { hata: string | null }) => (hata ? <p className="mt-2 text-sm font-medium text-[#c4261d]">{hata}</p> : null);

export function EvetDugmesi({ eylem, alanlar, children }: { eylem: Eylem; alanlar: Record<string, string>; children: ReactNode }) {
  const { gonder, beklemede, hata } = useGonder(eylem);
  return (
    <form action={gonder}>
      {Object.entries(alanlar).map(([ad, deger]) => (
        <input key={ad} type="hidden" name={ad} value={deger} />
      ))}
      <button type="submit" disabled={beklemede} className={mavi}>
        {beklemede ? "Kaydediliyor…" : children}
      </button>
      <HataYazisi hata={hata} />
    </form>
  );
}

// "Para geldi" / "Masraf yaptım" / "Vekalet ücreti": düğmeye basınca yalnız gerekli kutular açılır.
export type Secim = {
  ad: string;
  soru: string;
  secenekler: { id: string; etiket: string }[];
  varsayilan?: string; // verilmezse kullanıcı seçmek zorunda
  nottaKullan?: boolean; // not boş bırakılırsa seçilen etiket açıklama olur
};

export function HizliGiris({
  dugme,
  soru,
  eylem,
  sabit,
  bugun,
  secimler = [],
  baslangicAcik = false,
  kapaninca,
}: {
  dugme: string;
  soru: string;
  eylem: Eylem;
  sabit: Record<string, string>;
  bugun: string;
  secimler?: Secim[];
  baslangicAcik?: boolean;
  kapaninca?: () => void;
}) {
  const [acik, setAcik] = useState(baslangicAcik);
  const kapat = () => {
    setAcik(false);
    kapaninca?.();
  };
  const { gonder, beklemede, hata } = useGonder(eylem, kapat);
  if (!acik) {
    return (
      <button type="button" onClick={() => setAcik(true)} className={beyaz}>
        {dugme}
      </button>
    );
  }
  return (
    <form
      action={(formData: FormData) => {
        const s = secimler.find((x) => x.nottaKullan);
        if (s && !String(formData.get("aciklama") ?? "").trim()) {
          formData.set("aciklama", s.secenekler.find((x) => x.id === formData.get(s.ad))?.etiket ?? "");
        }
        gonder(formData);
      }}
      className="col-span-full space-y-3 rounded-3xl bg-[#ffffff] p-4">
      {Object.entries(sabit).map(([ad, deger]) => (
        <input key={ad} type="hidden" name={ad} value={deger} />
      ))}
      <p className="text-lg font-semibold text-[#1d1d1f]">{soru}</p>
      <div className="[&_input]:!border-2 [&_input]:!border-[#d2d2d7] [&_input]:!bg-[#ffffff] [&_input]:!py-3 [&_input]:!text-2xl [&_input]:!text-[#1d1d1f] [&_span]:!text-[#6e6e73]">
        <ParaGirdisi name="tutar" required />
      </div>
      {secimler.map((s) => (
        <label key={s.ad} className="block text-sm text-[#6e6e73]">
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
      <label className="block text-sm text-[#6e6e73]">
        Hangi gün?
        <input type="date" name="tarih" defaultValue={bugun} required className={alan} />
      </label>
      <label className="block text-sm text-[#6e6e73]">
        Not (istersen)
        <input type="text" name="aciklama" className={alan} />
      </label>
      <button type="submit" disabled={beklemede} className={mavi}>
        {beklemede ? "Kaydediliyor…" : "Kaydet"}
      </button>
      <button type="button" onClick={kapat} className={beyaz}>
        Vazgeç
      </button>
      <HataYazisi hata={hata} />
    </form>
  );
}

type KutuAyari = Omit<Parameters<typeof HizliGiris>[0], "dugme" | "baslangicAcik" | "kapaninca">;

// Her para çıkışı harcama değildir: önce "Bu para ne oldu?" sorulur.
//  Harcandı = gitti, müvekkil borçlanır.  Yatırıldı = müvekkilin parası başka yerde duruyor (virman).
export function ParaCikisi({ harcama, yatirma, yatirmaYok }: { harcama?: KutuAyari; yatirma?: KutuAyari; yatirmaYok: string }) {
  const [adim, setAdim] = useState<"kapali" | "sor" | "harcama" | "yatirma">("kapali");
  const kapat = () => setAdim("kapali");
  if (adim === "kapali") {
    return (
      <button type="button" onClick={() => setAdim("sor")} className={beyaz}>
        + Para çıkışı
      </button>
    );
  }
  if (adim === "harcama" && harcama) return <HizliGiris {...harcama} dugme="" baslangicAcik kapaninca={kapat} />;
  if (adim === "yatirma" && yatirma) return <HizliGiris {...yatirma} dugme="" baslangicAcik kapaninca={kapat} />;
  return (
    <div className="col-span-full space-y-3 rounded-3xl bg-[#ffffff] p-4">
      <p className="text-lg font-semibold text-[#1d1d1f]">Bu para ne oldu?</p>
      {harcama && (
        <button type="button" onClick={() => setAdim("harcama")} className={beyaz}>
          Harcandı <span className="block text-sm font-normal text-[#6e6e73]">posta, harç, noter… geri gelmez</span>
        </button>
      )}
      <button type="button" onClick={() => setAdim("yatirma")} className={beyaz}>
        Bir yere yatırıldı <span className="block text-sm font-normal text-[#6e6e73]">icra veznesi, teminat, avans… geri gelebilir</span>
      </button>
      {adim === "yatirma" && !yatirma && <p className="text-sm font-medium text-[#c4261d]">{yatirmaYok}</p>}
      <button type="button" onClick={kapat} className="block w-full text-center text-sm text-[#6e6e73]">
        Vazgeç
      </button>
    </div>
  );
}
