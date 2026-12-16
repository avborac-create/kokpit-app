"use client";

import { useId, useState } from "react";
import { Etiket, Girdi, Secim } from "@/core/ui/form";
import { Dugme } from "@/core/ui/button";
import { DOSYA_NO_TURLERI, dosyaNoAyristir, dosyaNoBirlestir, yilHatasi } from "@/modules/dava-dosyasi/lib/dosya-kimligi";
import { EK_NUMARA_ANAHTARI, ekNumaralariniOku } from "@/modules/dava-dosyasi/lib/ek-numaralar";

type Satir = { anahtar: number; id?: string; birimAdi: string; yil: string; sira: string; tur: string; eskiNo: string; asil: boolean };

// "2 · Dosya Bilgileri" altinda istenen sayida ek numara: her biri kendi birimi,
// yil/sira ve turuyle (Esas, Talimat, Değişik İş...). "Asıl yap" ile asil numara
// ile yer degistirir; satir kaldirilinca silinmez, gecmise duser (sunucu). Form
// tek "ekNumaralarJson" gizli alani gonderir.
export function EkNumaralar({ varsayilan, birimler }: { varsayilan: string; birimler: string[] }) {
  const liste = useId();
  const [sayac, setSayac] = useState(1000);
  const [satirlar, setSatirlar] = useState<Satir[]>(() =>
    ekNumaralariniOku(varsayilan).map((x, i) => {
      const a = dosyaNoAyristir(x.dosyaNo);
      return { anahtar: i, id: x.id, birimAdi: x.birimAdi ?? "", yil: a?.yil ?? "", sira: a?.sira ?? "", tur: a?.tur || "Esas", eskiNo: a ? "" : x.dosyaNo, asil: false };
    }),
  );

  const guncelle = (anahtar: number, yama: Partial<Satir>) =>
    setSatirlar((s) => s.map((x) => (x.anahtar === anahtar ? { ...x, ...yama } : x)));

  const json = JSON.stringify(
    satirlar
      .map((x) => ({
        id: x.id,
        birimAdi: x.birimAdi.trim() || null,
        dosyaNo: x.eskiNo ? x.eskiNo.trim() : x.yil && x.sira ? dosyaNoBirlestir(x.yil, x.sira, x.tur) : "",
        asil: x.asil,
      }))
      .filter((x) => x.dosyaNo || x.birimAdi),
  );

  return (
    <div className="mt-3">
      <Etiket>Ek dosya numaraları</Etiket>
      <p className="mb-2 text-xs text-white/45">
        Aynı dosyanın başka birimdeki numaraları (ör. talimat, değişik iş, soruşturma). Yukarıdaki numara asıl numaradır.
      </p>
      <datalist id={liste}>
        {birimler.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
      <div className="space-y-2">
        {satirlar.map((x, i) => {
          const hata = x.yil || x.sira ? yilHatasi(x.yil) : null;
          return (
            <div key={x.anahtar} className="rounded-xl border border-white/10 p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-white/45">{i + 1}.</span>
                <Girdi
                  list={liste}
                  placeholder="Birim (ör. İstanbul Anadolu 2. Ağır Ceza Mahkemesi)"
                  aria-label={`${i + 1}. ek numara birimi`}
                  value={x.birimAdi}
                  onChange={(e) => guncelle(x.anahtar, { birimAdi: e.target.value })}
                  className="min-w-[14rem] flex-1"
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {x.eskiNo ? (
                  <Girdi value={x.eskiNo} onChange={(e) => guncelle(x.anahtar, { eskiNo: e.target.value })} aria-label="Dosya numarası (eski biçim)" className="!w-48" />
                ) : (
                  <>
                    <Girdi
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Yıl (2026)"
                      aria-label={`${i + 1}. ek numara yılı`}
                      value={x.yil}
                      onChange={(e) => guncelle(x.anahtar, { yil: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                      ref={(el) => el?.setCustomValidity(hata ?? (x.yil && !x.sira ? "Sıra numarasını da girin." : !x.yil && x.sira ? "Yılı da girin." : ""))}
                      className="!w-28"
                    />
                    <span className="text-white/40">/</span>
                    <Girdi
                      inputMode="numeric"
                      placeholder="Sıra (569)"
                      aria-label={`${i + 1}. ek numara sırası`}
                      value={x.sira}
                      onChange={(e) => guncelle(x.anahtar, { sira: e.target.value.replace(/\D/g, "") })}
                      className="!w-28"
                    />
                    <Secim value={x.tur} onChange={(e) => guncelle(x.anahtar, { tur: e.target.value })} aria-label={`${i + 1}. ek numara türü`} className="!w-auto">
                      {(DOSYA_NO_TURLERI as readonly string[]).includes(x.tur) ? null : <option value={x.tur}>{x.tur}</option>}
                      {DOSYA_NO_TURLERI.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </Secim>
                  </>
                )}
                <label className="flex items-center gap-1 text-xs text-white/70">
                  <input
                    type="checkbox"
                    checked={x.asil}
                    onChange={(e) => setSatirlar((s) => s.map((y) => ({ ...y, asil: y.anahtar === x.anahtar ? e.target.checked : false })))}
                  />
                  Asıl yap
                </label>
                <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => setSatirlar((s) => s.filter((y) => y.anahtar !== x.anahtar))}>
                  Kaldır
                </Dugme>
              </div>
              {hata && <p className="mt-1 text-xs text-[#ff7a70]">{hata}</p>}
              {x.asil && <p className="mt-1 text-xs text-white/50">Kaydedince bu numara asıl olur; şimdiki asıl numara bu satıra geçer.</p>}
            </div>
          );
        })}
      </div>
      <Dugme
        type="button"
        varyant="ikincil"
        boyut="kompakt"
        className="mt-2"
        onClick={() => {
          setSatirlar((s) => [...s, { anahtar: sayac, birimAdi: "", yil: "", sira: "", tur: "Talimat", eskiNo: "", asil: false }]);
          setSayac((n) => n + 1);
        }}
      >
        + Numara ekle
      </Dugme>
      <input type="hidden" name={EK_NUMARA_ANAHTARI} value={json} readOnly />
    </div>
  );
}
