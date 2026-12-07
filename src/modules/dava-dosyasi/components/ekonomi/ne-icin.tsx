"use client";

import { useId, useState } from "react";
import { Alan, Etiket, Girdi } from "@/core/ui/form";

// Tek dokunusla secilen ya da elle yazilan kisa baslik: vekalet borclandirmasinda "Ne icin?" (kaydin aciklamasi,
// Genel Ozet'te tutarin yaninda gorunur) ve anlasmada "Anlasmanin konusu".
const SECENEKLER = ["Dava", "Tedbir dosyası", "İcra takibi", "İhtar", "Arabuluculuk", "İstinaf / Temyiz", "Danışmanlık"];

export function NeIcin({
  ad = "aciklama",
  soru = "Ne için?",
  secenekler = SECENEKLER,
  zorunlu = true,
  ilk = "",
}: {
  ad?: string;
  soru?: string;
  secenekler?: string[];
  zorunlu?: boolean;
  ilk?: string;
}) {
  const [deger, setDeger] = useState(ilk);
  const kimlik = useId();
  return (
    <div>
      <Alan>
        <Etiket htmlFor={kimlik}>{soru}</Etiket>
        <Girdi id={kimlik} type="text" name={ad} required={zorunlu} value={deger} onChange={(e) => setDeger(e.target.value)} placeholder="Aşağıdan seçin ya da yazın" />
      </Alan>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {secenekler.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setDeger(s)}
            aria-pressed={deger === s}
            className={`rounded-full border px-3 py-1 text-sm ${deger === s ? "border-[var(--accent)] bg-[var(--accent)] text-[#ffffff]" : "border-white/20 text-white/80 hover:bg-white/10"}`}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
