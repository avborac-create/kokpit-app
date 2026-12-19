"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { hesapTuruKaydet, hesapYerindeAktiflik, hesapYerindeEkle, hesapYerindeKaydet } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";

type Hesap = { id: string; no: number; ad: string; grup: string; aktifMi: boolean; paraHesabiMi: boolean; tur: string | null; varlikTuru: string | null; turDegistiren: string | null; kayit: number };

const TURLER = [
  { kod: "BORCLANDIRICI|", ad: "Borçlandırıcı (müvekkil büroya borçlu)" },
  { kod: "MUVEKKIL_VARLIGI|avans", ad: "Varlık · Avans" },
  { kod: "MUVEKKIL_VARLIGI|iade", ad: "Varlık · İade" },
  { kod: "MUVEKKIL_VARLIGI|hakedis", ad: "Varlık · Hakediş" },
  { kod: "MUVEKKIL_VARLIGI|bloke", ad: "Varlık · Bloke" },
  { kod: "MUVEKKIL_VARLIGI|emanet", ad: "Varlık · Emanet" },
  { kod: "MUVEKKIL_VARLIGI|", ad: "Varlık · Diğer" },
];

const GRUPLAR = [
  { kod: "MUVEKKIL", ad: "Müvekkil (100–199)" },
  { kod: "BORCLU", ad: "Karşı taraf (200–299)" },
  { kod: "ADLIYE", ad: "Adliye (300–399)" },
];
const girdi = "h-7 rounded-md border border-white/15 bg-transparent px-2 text-xs text-white";
const dugme = "h-7 rounded-md border border-white/15 px-2.5 text-xs text-white/75 hover:bg-white/10 disabled:opacity-40";

// Sol menude, hesaplarin altinda "Hesaplari duzenle": hesap kodu, adi, gizleme ve yeni hesap ayni ekranda.
export function HesapListesiDuzenle({ hesaplar }: { hesaplar: Hesap[] }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [mesaj, setMesaj] = useState<{ metin: string; hata?: boolean; geriAl?: () => void } | null>(null);
  const [taslak, setTaslak] = useState<Record<string, { no: string; ad: string }>>({});
  const [yeni, setYeni] = useState({ no: "", ad: "", tur: "" });
  const [beklemede, baslat] = useTransition();

  const temizle = (id: string) => setTaslak((t) => Object.fromEntries(Object.entries(t).filter(([anahtar]) => anahtar !== id)));

  function kaydet(h: Hesap, no: number, ad: string, takas = false, geriAlmaMi = false) {
    setMesaj(null);
    baslat(async () => {
      const sonuc = await hesapYerindeKaydet(h.id, no, ad, takas);
      if (sonuc.dolu) {
        if (window.confirm(`${no} kodu şu an "${sonuc.dolu}" hesabında. İki hesabın kodu yer değiştirsin mi?`)) kaydet(h, no, ad, true, geriAlmaMi);
        return;
      }
      if (sonuc.hata) {
        setMesaj({ metin: sonuc.hata, hata: true });
        return;
      }
      temizle(h.id);
      setMesaj(
        geriAlmaMi
          ? { metin: "Geri alındı." }
          : // Takas yapildiysa eski koda donmek icin yine yer degistirmek gerekir.
            { metin: `Kaydedildi: ${no} ${ad}`, geriAl: () => kaydet({ ...h, no, ad }, h.no, h.ad, takas, true) },
      );
      router.refresh();
    });
  }

  function calistir(is: () => Promise<{ hata?: string }>, tamam: string, sonra?: () => void) {
    setMesaj(null);
    baslat(async () => {
      const sonuc = await is();
      if (sonuc.hata) {
        setMesaj({ metin: sonuc.hata, hata: true });
        return;
      }
      sonra?.();
      setMesaj({ metin: tamam });
      router.refresh();
    });
  }

  function turDegistir(h: Hesap, deger: string) {
    const [tur, varlik] = deger.split("|");
    const eski = `${h.tur ?? ""}|${h.varlikTuru ?? ""}`;
    setMesaj(null);
    baslat(async () => {
      const sonuc = await hesapTuruKaydet(h.id, tur as "BORCLANDIRICI" | "MUVEKKIL_VARLIGI", varlik || null);
      if (sonuc.hata) {
        setMesaj({ metin: sonuc.hata, hata: true });
        return;
      }
      setMesaj({
        metin: `${h.ad}: tür güncellendi.`,
        geriAl: h.tur && h.tur !== "OZEL" ? () => turDegistir({ ...h, tur, varlikTuru: varlik || null }, eski) : undefined,
      });
      router.refresh();
    });
  }

  function gizle(h: Hesap) {
    if (h.aktifMi && h.kayit > 0 && !window.confirm(`"${h.ad}" hesabında ${h.kayit} kayıt var. Gizlenirse bu kayıtlar özet toplamlarında görünmez (silinmez, tekrar gösterebilirsiniz). Devam edilsin mi?`)) return;
    calistir(() => hesapYerindeAktiflik(h.id, !h.aktifMi), h.aktifMi ? `${h.ad} gizlendi.` : `${h.ad} tekrar gösteriliyor.`);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAcik(true)}
        aria-haspopup="dialog"
        className="min-h-9 shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-base text-white/90 hover:bg-white/[0.08] hover:text-white"
      >
        Hesapları düzenle
      </button>
      {acik &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-4" onClick={() => setAcik(false)}>
            <div role="dialog" aria-label="Hesapları düzenle" onClick={(e) => e.stopPropagation()} className="glass-strong my-6 w-full max-w-lg rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">Hesapları düzenle</h3>
                <button type="button" onClick={() => setAcik(false)} className="text-xs text-white/55 hover:text-white">
                  Kapat ✕
                </button>
              </div>
          <p className="mb-2 text-xs text-white/45">
            Kodu ya da adı değiştirip Enter&apos;a basın. Değişiklik bütün dosyaların kayıtlarına uygulanır; sekmeler kod sırasına dizilir. Dolu bir kod
            yazarsanız iki hesap yer değiştirebilir.
          </p>
          {mesaj && (
            <p role="status" className={`mb-2 text-xs ${mesaj.hata ? "text-[#ff7a70]" : "text-[#32d74b]"}`}>
              {mesaj.metin}
              {mesaj.geriAl && (
                <button type="button" onClick={mesaj.geriAl} disabled={beklemede} className="ml-2 underline">
                  Geri al
                </button>
              )}
            </p>
          )}
          {GRUPLAR.map((g) => (
            <div key={g.kod} className="mb-2">
              <p className="mb-1 text-xs font-semibold text-white/45">{g.ad}</p>
              {hesaplar
                .filter((h) => h.grup === g.kod)
                .sort((x, y) => x.no - y.no)
                .map((h) => {
                  const t = taslak[h.id] ?? { no: String(h.no), ad: h.ad };
                  const degisti = t.no !== String(h.no) || t.ad !== h.ad;
                  return (
                    <form
                      key={h.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (degisti) kaydet(h, Number(t.no), t.ad.trim());
                      }}
                      className={`flex flex-wrap items-center gap-1.5 py-0.5 ${h.aktifMi ? "" : "opacity-50"}`}
                    >
                      <input aria-label={`${h.ad} kodu`} inputMode="numeric" value={t.no} onChange={(e) => setTaslak({ ...taslak, [h.id]: { ...t, no: e.target.value } })} className={`${girdi} w-14 tabular-nums`} />
                      <input aria-label={`${h.ad} adı`} value={t.ad} onChange={(e) => setTaslak({ ...taslak, [h.id]: { ...t, ad: e.target.value } })} className={`${girdi} w-56 max-w-full`} />
                      {h.paraHesabiMi || h.tur === "OZEL" ? (
                        <span className="text-xs text-white/40">özel</span>
                      ) : (
                        <select
                          aria-label={`${h.ad} türü`}
                          value={h.tur ? `${h.tur}|${h.tur === "MUVEKKIL_VARLIGI" ? (h.varlikTuru ?? "") : ""}` : ""}
                          disabled={beklemede}
                          title={h.turDegistiren ? `Son değiştiren: ${h.turDegistiren}` : "Bu hesap neyi yönetiyor?"}
                          onChange={(e) => turDegistir(h, e.target.value)}
                          className={`${girdi} w-44 ${h.tur ? "" : "border-[#ff7a70]"}`}
                        >
                          {!h.tur && <option value="">Tür seçin…</option>}
                          {TURLER.map((t) => (
                            <option key={t.kod} value={t.kod} className="text-black">
                              {t.ad}
                            </option>
                          ))}
                        </select>
                      )}
                      {degisti ? (
                        <>
                          <button type="submit" disabled={beklemede} className={dugme}>
                            Kaydet
                          </button>
                          <button type="button" onClick={() => temizle(h.id)} className={dugme}>
                            Vazgeç
                          </button>
                        </>
                      ) : (
                        !h.paraHesabiMi && (
                          <button type="button" onClick={() => gizle(h)} disabled={beklemede} className="h-7 px-1.5 text-xs text-white/40 hover:text-white">
                            {h.aktifMi ? "Gizle" : "Göster"}
                          </button>
                        )
                      )}
                    </form>
                  );
                })}
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              calistir(() => hesapYerindeEkle(Number(yeni.no), yeni.ad.trim(), yeni.tur.split("|")[0], yeni.tur.split("|")[1] ?? ""), `${yeni.no} ${yeni.ad} eklendi.`, () => setYeni({ no: "", ad: "", tur: "" }));
            }}
            className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2"
          >
            <input aria-label="Yeni hesap kodu" placeholder="Kod" inputMode="numeric" required value={yeni.no} onChange={(e) => setYeni({ ...yeni, no: e.target.value })} className={`${girdi} w-14`} />
            <input aria-label="Yeni hesap adı" placeholder="Yeni hesap adı" required value={yeni.ad} onChange={(e) => setYeni({ ...yeni, ad: e.target.value })} className={`${girdi} w-56 max-w-full`} />
            <select aria-label="Yeni hesap türü" required value={yeni.tur} onChange={(e) => setYeni({ ...yeni, tur: e.target.value })} className={`${girdi} w-44`}>
              <option value="">Bu hesap neyi yönetecek?</option>
              {TURLER.map((t) => (
                <option key={t.kod} value={t.kod} className="text-black">
                  {t.ad}
                </option>
              ))}
            </select>
            <button type="submit" disabled={beklemede} className={dugme}>
              + Ekle
            </button>
          </form>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
