"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

type Kisi = { id: string; ad: string };

// Ustte kisiler tarayici sekmesi gibi; "+" ile listede olmayan bir kisi acilir (yonetici).
export function KisiSekmeleri({ kisiler, acikId, digerleri }: { kisiler: Kisi[]; acikId: string; digerleri: Kisi[] }) {
  const router = useRouter();
  return (
    <nav className="flex items-end gap-0.5 overflow-x-auto px-1 pt-1" aria-label="Kişiler">
      {kisiler.map((k) => {
        const acik = k.id === acikId;
        return (
          <Link
            key={k.id}
            href={`/kokpit/masraf-foyu?kisi=${k.id}`}
            aria-current={acik ? "page" : undefined}
            ref={acik ? (e) => e?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
            className={`shrink-0 whitespace-nowrap rounded-t-xl px-3.5 py-2 text-sm ${acik ? "bg-white/10 font-semibold text-white" : "text-white/50 hover:bg-white/5 hover:text-white/80"}`}
          >
            {k.ad}
          </Link>
        );
      })}
      {digerleri.length > 0 && (
        <label className="relative shrink-0 cursor-pointer rounded-t-xl px-3 py-2 text-sm text-white/60 hover:bg-white/5">
          +
          <select aria-label="Kişi sekmesi aç" value="" onChange={(e) => router.push(`/kokpit/masraf-foyu?kisi=${e.target.value}`)} className="absolute inset-0 cursor-pointer opacity-0">
            <option value="" disabled className="bg-slate-900">Kişi seçin</option>
            {digerleri.map((k) => (
              <option key={k.id} value={k.id} className="bg-slate-900">{k.ad}</option>
            ))}
          </select>
        </label>
      )}
    </nav>
  );
}
