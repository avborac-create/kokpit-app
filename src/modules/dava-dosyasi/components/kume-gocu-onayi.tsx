"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { kumeGocunuUygula } from "@/modules/dava-dosyasi/lib/kume-actions";

export function KumeGocuOnayi() {
  const [onay, setOnay] = useState(false);
  const [bekliyor, basla] = useTransition();
  const [sonuc, setSonuc] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm">
      <label className="mb-2 flex items-start gap-2">
        <input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} className="mt-1" />
        <span>Listeyi inceledim; yukarıdaki küme geçişinin uygulanmasını onaylıyorum.</span>
      </label>
      <button
        type="button"
        disabled={!onay || bekliyor}
        onClick={() =>
          basla(async () => {
            const s = await kumeGocunuUygula();
            setSonuc(s.ok ? `Tamamlandı: ${s.tasinan} dosya kümeye taşındı, ${s.liderAtanan} kümede lider işaretlendi.` : s.hata);
            if (s.ok) router.refresh();
          })
        }
        className="rounded-md bg-amber-400 px-4 py-1.5 font-semibold text-black disabled:opacity-40"
      >
        {bekliyor ? "Uygulanıyor…" : "Geçişi uygula"}
      </button>
      {sonuc && <p className="mt-2 text-white/85">{sonuc}</p>}
    </div>
  );
}
