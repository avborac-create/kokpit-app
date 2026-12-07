"use client";

import { useState } from "react";

// Vekalet ucreti borclandirmasinda "Ne icin?": tek dokunusla secilir ya da elle yazilir.
// Kaydin aciklamasi olur; Genel Ozet'te tutarin yaninda gorunur.
const SECENEKLER = ["Dava", "Tedbir dosyası", "İcra takibi", "İhtar", "Arabuluculuk", "İstinaf / Temyiz", "Danışmanlık"];

export function NeIcin() {
  const [deger, setDeger] = useState("");
  return (
    <div>
      <label className="block text-sm text-white/75">
        Ne için?
        <input
          type="text"
          name="aciklama"
          required
          value={deger}
          onChange={(e) => setDeger(e.target.value)}
          placeholder="Aşağıdan seçin ya da yazın"
          className="mt-1 w-full rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]"
        />
      </label>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {SECENEKLER.map((s) => (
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
