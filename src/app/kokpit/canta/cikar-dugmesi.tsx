"use client";

import { useTransition } from "react";
import { cantaDegistir } from "@/core/hizli-dosya/actions";

// Dosyayi yalniz Cantam listesinden cikarir; dosyaya dokunmaz. Dosya kartindaki yildizla geri eklenir.
export function CantaCikarDugmesi({ dosyaId, liste, ad }: { dosyaId: string; liste: "HIZLI" | "SIK"; ad: string }) {
  const [bekliyor, basla] = useTransition();
  return (
    <button
      type="button"
      disabled={bekliyor}
      aria-label={`${ad} dosyasını Çantamdan çıkar`}
      title="Çantamdan çıkar"
      onClick={() => basla(() => void cantaDegistir(dosyaId, liste, false))}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg text-[#f5b942] active:bg-white/10 disabled:opacity-40"
    >
      ★
    </button>
  );
}
