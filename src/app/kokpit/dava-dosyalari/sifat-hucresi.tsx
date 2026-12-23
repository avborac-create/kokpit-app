"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { muvekkilSifatiniAyarla } from "@/modules/dava-dosyasi/lib/actions";

export type SifatSecenegi = { id: string; etiket: string };

// Listede müvekkil sıfatını yerinde değiştirir: listeden seç ya da "Yeni sıfat yaz…" ile kendi sıfatını ekle.
export function SifatHucresi({
  dosyaId,
  metin,
  secilenId,
  sifatlar,
}: {
  dosyaId: string;
  metin: string;
  secilenId: string | null;
  sifatlar: SifatSecenegi[];
}) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [secim, setSecim] = useState(secilenId ?? "");
  const [yeni, setYeni] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [bekliyor, basla] = useTransition();

  function kaydet(id: string, etiket: string) {
    setHata(null);
    basla(async () => {
      try {
        await muvekkilSifatiniAyarla(dosyaId, id, etiket);
        setAcik(false);
        setYeni("");
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
      }
    });
  }

  if (!acik) {
    return (
      <button
        type="button"
        onClick={() => { setSecim(secilenId ?? ""); setAcik(true); }}
        title={`${metin} — değiştirmek için tıklayın`}
        className="block w-full truncate rounded px-1 text-left text-white/75 hover:bg-white/10"
      >
        {metin}
      </button>
    );
  }

  const manuel = secim === "__manuel__";
  return (
    <div className="flex flex-col gap-1">
      <select
        autoFocus
        value={secim}
        disabled={bekliyor}
        onChange={(e) => {
          setSecim(e.target.value);
          if (e.target.value && e.target.value !== "__manuel__") kaydet(e.target.value, "");
        }}
        className="w-full rounded border border-white/20 bg-[#1c2432] px-1 py-0.5 text-xs text-white"
      >
        <option value="" disabled>Sıfat seç…</option>
        {sifatlar.map((s) => <option key={s.id} value={s.id}>{s.etiket}</option>)}
        <option value="__manuel__">Yeni sıfat yaz…</option>
      </select>
      {manuel && (
        <input
          autoFocus
          value={yeni}
          disabled={bekliyor}
          onChange={(e) => setYeni(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && yeni.trim()) kaydet("__manuel__", yeni.trim()); }}
          placeholder="örn. İlgili, Katılan… Enter"
          className="w-full rounded border border-white/20 bg-transparent px-1 py-0.5 text-xs text-white"
        />
      )}
      {hata && <span className="whitespace-normal text-xs text-red-400">{hata}</span>}
      <button type="button" onClick={() => setAcik(false)} className="self-start text-xs text-white/50 hover:text-white">Vazgeç</button>
    </div>
  );
}
