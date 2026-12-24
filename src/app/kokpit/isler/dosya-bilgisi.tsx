import Link from "next/link";
import type { DosyaOzeti } from "./dosya-ozeti";

// Uyari satirlarinda dosyanin kimligi (muvekkil, karsi taraf, dosya no, mahkeme, konu) ve dosyaya gecis dugmesi.
export function DosyaBilgisi({ baslik, dosya, href }: { baslik: string; dosya?: DosyaOzeti; href: string }) {
  const alt = [dosya?.birim, dosya?.konu].filter(Boolean).join(" · ");
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
      <div className="min-w-0 flex-1 leading-snug">
        {dosya?.muvekkil && (
          <p className="text-sm font-semibold text-white">
            {dosya.muvekkil}
            {dosya.karsi && <span className="font-normal text-white/60"> / {dosya.karsi}</span>}
          </p>
        )}
        <p className="text-white/80">{dosya?.etiket ?? baslik}</p>
        {alt && <p className="text-white/55">{alt}</p>}
      </div>
      <Link href={href} className="shrink-0 rounded-md border border-[#8fd8ff]/40 px-2.5 py-1 text-xs font-semibold text-[#8fd8ff] hover:bg-white/10">
        Dosyaya git →
      </Link>
    </div>
  );
}
