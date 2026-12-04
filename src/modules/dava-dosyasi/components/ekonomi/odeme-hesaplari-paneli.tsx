"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { hesapBul, type OdemeAyari, type OdemeHesabi } from "@/modules/dava-dosyasi/lib/odeme-ayari";
import {
  odemeHesabiKaldir,
  odemeHesabiKaydet,
  odemeKaseGeriAl,
  odemeKaseKaydet,
  odemeQrKaydet,
  type OdemeAyariSonucu,
} from "@/modules/dava-dosyasi/lib/odeme-ayari-actions";

type Banka = { hesapSahibi: string; banka: string; iban: string };

// Yüklenen görseli küçültüp PNG yapar (şeffaf kaşe zemini korunur).
async function gorselHazirla(dosya: File): Promise<string> {
  const resim = await createImageBitmap(dosya);
  for (let sinir = 600; sinir >= 200; sinir -= 100) {
    const oran = Math.min(1, sinir / Math.max(resim.width, resim.height));
    const tuval = document.createElement("canvas");
    tuval.width = Math.round(resim.width * oran);
    tuval.height = Math.round(resim.height * oran);
    tuval.getContext("2d")!.drawImage(resim, 0, 0, tuval.width, tuval.height);
    const veri = tuval.toDataURL("image/png");
    if (veri.length <= 700_000) return veri;
  }
  throw new Error("Görsel çok büyük.");
}

const dugme = "cursor-pointer rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10 disabled:opacity-40";

function GorselSec({ etiket, mesgul, onSec }: { etiket: string; mesgul: boolean; onSec: (dosya: File) => void }) {
  return (
    <label className={`${dugme} ${mesgul ? "pointer-events-none opacity-40" : ""}`}>
      {etiket}
      {/* ad verilmez: dosya forma ve PDF isteğine karışmasın */}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const dosya = e.target.files?.[0];
          e.target.value = "";
          if (dosya) onSec(dosya);
        }}
      />
    </label>
  );
}

// Kayıtlı büro banka hesapları + QR + kaşe/imza. Seçilen hesap aşağıdaki alanları doldurur.
export function OdemeHesaplariPaneli({
  ayar,
  onAyar,
  banka,
  onBanka,
  duzenleyebilir,
}: {
  ayar: OdemeAyari;
  onAyar: (a: OdemeAyari) => void;
  banka: Banka;
  onBanka: (b: Banka) => void;
  duzenleyebilir: boolean;
}) {
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const [duzenlenenId, setDuzenlenenId] = useState<string | null>(null);
  const secili = hesapBul(ayar, banka.iban);
  const aktifler = ayar.hesaplar.filter((h) => !h.kaldirildi);
  const kaldirilanlar = ayar.hesaplar.filter((h) => h.kaldirildi);
  // Alanlar elle değiştirilince seçim düşer; düzeltme yine son seçilen hesaba yazılabilsin.
  const hedef = secili ?? aktifler.find((h) => h.id === duzenlenenId) ?? null;
  const degisti = !!hedef && (hedef.hesapSahibi !== banka.hesapSahibi || hedef.banka !== banka.banka || hedef.iban !== banka.iban);

  async function calistir(is: () => Promise<OdemeAyariSonucu>): Promise<OdemeAyari | null> {
    setMesgul(true);
    setHata("");
    try {
      const sonuc = await is();
      if ("hata" in sonuc) {
        setHata(sonuc.hata);
        return null;
      }
      onAyar(sonuc.ayar);
      return sonuc.ayar;
    } catch {
      setHata("İşlem yapılamadı. Bağlantınızı kontrol edip yeniden deneyin.");
      return null;
    } finally {
      setMesgul(false);
    }
  }

  function sec(h: OdemeHesabi) {
    setDuzenlenenId(h.id);
    setHata("");
    onBanka({ hesapSahibi: h.hesapSahibi, banka: h.banka, iban: h.iban });
  }

  async function kaydet(id: string | null) {
    const yeni = await calistir(() => odemeHesabiKaydet({ id, ...banka }));
    const kayit = yeni && hesapBul(yeni, banka.iban);
    if (kayit) sec(kayit);
  }

  return (
    <div className="space-y-3">
      {aktifler.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {aktifler.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => sec(h)}
              className={`rounded-2xl border px-4 py-2 text-left text-sm transition ${secili?.id === h.id ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white" : "border-white/15 text-white/70 hover:bg-white/10"}`}
            >
              <span className="block font-semibold">{h.banka}</span>
              <span className="block text-[11px] text-white/45">…{h.iban.replace(/\s/g, "").slice(-6)}{h.qr ? " · QR" : ""}</span>
            </button>
          ))}
        </div>
      )}

      {duzenleyebilir ? (
        <div className="space-y-3 rounded-2xl bg-white/[0.04] p-4">
          <div className="flex flex-wrap items-center gap-2">
            {!secili && (
              <button type="button" disabled={mesgul || !banka.iban.trim()} onClick={() => kaydet(null)} className={dugme}>
                ＋ Alttaki bilgileri yeni hesap olarak kaydet
              </button>
            )}
            {hedef && degisti && (
              <button type="button" disabled={mesgul} onClick={() => kaydet(hedef.id)} className={dugme}>
                “{hedef.banka}” hesabını bu bilgilerle düzelt
              </button>
            )}
            {secili && (
              <>
                <GorselSec etiket={secili.qr ? "QR görselini değiştir" : "QR görseli yükle"} mesgul={mesgul} onSec={(d) => calistir(async () => odemeQrKaydet(secili.id, await gorselHazirla(d)))} />
                {secili.qr && (
                  <button type="button" disabled={mesgul} onClick={() => calistir(() => odemeQrKaydet(secili.id, null))} className={dugme}>
                    QR’ı kaldır
                  </button>
                )}
                <button type="button" disabled={mesgul} onClick={() => calistir(() => odemeHesabiKaldir(secili.id, true))} className={`${dugme} !text-[#ff7a70]`}>
                  Hesabı listeden kaldır
                </button>
              </>
            )}
          </div>
          {secili?.qr && (
            <div className="flex items-center gap-3">
              <img src={secili.qr} alt="Hesabın QR görseli" className="h-24 w-24 rounded-lg bg-white object-contain p-1" />
              <p className="text-xs text-white/45">Göndermeden önce telefonunuzla okutup IBAN’ın tuttuğunu bir kez kontrol edin.</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
            <span className="text-sm text-white/70">Kaşe / imza</span>
            {ayar.kase && <img src={ayar.kase} alt="Kaşe / imza" className="h-14 rounded-lg bg-white object-contain p-1" />}
            <GorselSec etiket={ayar.kase ? "Değiştir" : "Görsel yükle"} mesgul={mesgul} onSec={(d) => calistir(async () => odemeKaseKaydet(await gorselHazirla(d)))} />
            {ayar.kase && (
              <button type="button" disabled={mesgul} onClick={() => calistir(() => odemeKaseKaydet(null))} className={dugme}>
                Kaldır
              </button>
            )}
            {ayar.oncekiKase && (
              <button type="button" disabled={mesgul} onClick={() => calistir(odemeKaseGeriAl)} className={dugme}>
                Öncekini geri al
              </button>
            )}
          </div>

          {kaldirilanlar.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-xs text-white/45">
              Kaldırılanlar:
              {kaldirilanlar.map((h) => (
                <button key={h.id} type="button" disabled={mesgul} onClick={() => calistir(() => odemeHesabiKaldir(h.id, false))} className={dugme}>
                  ↩ {h.banka} …{h.iban.replace(/\s/g, "").slice(-6)}
                </button>
              ))}
            </div>
          )}
          {ayar.iz[0] && (
            <p className="text-[11px] text-white/35">
              Son değişiklik: {ayar.iz[0].kim} · {new Date(ayar.iz[0].t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })} · {ayar.iz[0].ozet}
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-white/40">Kayıtlı hesap, QR ve kaşe/imza yalnız yönetici ya da finans yetkilisince değiştirilebilir.</p>
      )}
      {hata && <p className="text-sm text-[#ff7a70]">{hata}</p>}
    </div>
  );
}
