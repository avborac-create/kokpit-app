"use client";

import { useState } from "react";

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
  return (
    <div>
      <label className="block text-sm text-white/75">
        {soru}
        <input
          type="text"
          name={ad}
          required={zorunlu}
          value={deger}
          onChange={(e) => setDeger(e.target.value)}
          placeholder="Aşağıdan seçin ya da yazın"
          className="mt-1 w-full rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]"
        />
      </label>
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
