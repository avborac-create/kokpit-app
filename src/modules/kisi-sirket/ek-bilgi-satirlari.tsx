"use client";

import { useState } from "react";
import { Girdi } from "@/core/ui/form";

// Serbest ek bilgi satırları: kullanıcı istediği kadar "ad + değer" çifti ekler (ör. Vergi dairesi, Faks, Not).
export function EkBilgiSatirlari() {
  const [adet, setAdet] = useState(0);
  return (
    <div className="sm:col-span-2 grid gap-2">
      {Array.from({ length: adet }).map((_, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-2">
          <Girdi name="ekAd" placeholder="Bilgi adı (ör. Faks, Vergi dairesi)" />
          <Girdi name="ekDeger" placeholder="Değeri" />
        </div>
      ))}
      <button type="button" onClick={() => setAdet((a) => a + 1)} className="w-fit text-xs font-semibold text-[#6db8ff]">
        + Başka bilgi alanı ekle
      </button>
    </div>
  );
}
