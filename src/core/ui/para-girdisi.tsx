"use client";

import { useState } from "react";

function bicimlendir(sayi: number): string {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(sayi);
}

// Odaklandiginda duz sayi (100000.5 gibi - eskisi gibi yazilir), odak
// kaybedince "100.000,5" + basina "₺" gorunur. Sunulan (hidden input)
// deger her zaman noktali-ondalikli duz sayi metnidir (sunucu tarafinin
// bekledigi format).
export function ParaGirdisi({
  name,
  id,
  defaultValue,
  required,
  readOnly,
  className,
  placeholder = "0",
  onDegerDegisti,
}: {
  name: string;
  id?: string;
  defaultValue?: string | number;
  required?: boolean;
  // orn. "Maktu Tutar Kullan" isaretliyken degeri sabit tutmak icin -
  // hidden input yine de gonderilir, kullanici sadece gorunen alani
  // degistiremez.
  readOnly?: boolean;
  className?: string;
  placeholder?: string;
  // Bilesen kendi ic durumunu tuttugundan (odaklanma/bicimlendirme), dis
  // bir formun (ör. dagitim satirlarinin canli toplami) bu degeri takip
  // edebilmesi icin opsiyonel bir callback - sadece gecerli sayisal ham
  // metinle cagrilir, bicimlendirilmis gorunen degerle degil.
  onDegerDegisti?: (deger: string) => void;
}) {
  const [odaklandi, setOdaklandi] = useState(false);
  const [metin, setMetin] = useState(
    defaultValue !== undefined && defaultValue !== "" ? String(defaultValue) : "",
  );

  const sayi = metin === "" ? null : Number(metin);
  const gecerliMi = sayi !== null && Number.isFinite(sayi);
  const gosterilenDeger = odaklandi ? metin : gecerliMi ? bicimlendir(sayi) : "";

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-white/35">
        ₺
      </span>
      <input
        type="text"
        inputMode="decimal"
        id={id}
        value={gosterilenDeger}
        onFocus={(e) => {
          setOdaklandi(true);
          // Deger duz sayiya donunce tarayici Tab secimini kaybeder; yeni tutar eskisinin sonuna eklenmesin.
          const girdi = e.currentTarget;
          if (metin) requestAnimationFrame(() => girdi.select());
        }}
        onBlur={() => setOdaklandi(false)}
        onChange={(e) => {
          // Virgul (Turkce ondalik) da nokta gibi kabul edilir; tek ondalik ayraci, en fazla 2 hane.
          const ham = e.target.value.replace(/,/g, ".").replace(/[^0-9.]/g, "");
          const ilkNokta = ham.indexOf(".");
          const temiz =
            ilkNokta === -1
              ? ham
              : ham.slice(0, ilkNokta + 1) + ham.slice(ilkNokta + 1).replace(/\./g, "").slice(0, 2);
          setMetin(temiz);
          onDegerDegisti?.(temiz);
        }}
        placeholder={placeholder}
        required={required}
        readOnly={readOnly}
        className={
          "glass w-full rounded-xl py-2 pl-7 pr-3 text-sm text-white placeholder-white/35 outline-none transition-colors focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/40" +
          (readOnly ? " cursor-not-allowed opacity-70" : "") +
          (className ? " " + className : "")
        }
      />
      <input type="hidden" name={name} value={gecerliMi ? metin : ""} />
    </div>
  );
}
