import Link from "next/link";
import { CezaDosyalariIkonu, YargiDosyalariIkonu } from "./kenar-cubugu-ikonlari";
import { modulGorunurlugu } from "./modul-gorunurlugu";

// Telefonda dosya listelerinin ustunde, menudeki iki secenek (ayni ikon ve renk). Masaustunde
// sol menu zaten gorunur. Yalniz iki listeyi de gorebilen kullaniciya cikar.
const SECENEKLER = [
  { anahtar: "dava-dosyalari", ad: "Yargı Dosyaları", yol: "/kokpit/dava-dosyalari", Ikon: YargiDosyalariIkonu, renk: "#e8a33d" },
  { anahtar: "cmk-dosyalari", ad: "CMK Dosyaları", yol: "/kokpit/cmk-dosyalari", Ikon: CezaDosyalariIkonu, renk: "#e5373d" },
] as const;

export async function DosyaTuruSecici({ secili }: { secili: (typeof SECENEKLER)[number]["anahtar"] }) {
  const { gorunur } = await modulGorunurlugu();
  if (!SECENEKLER.every((s) => gorunur(s.anahtar))) return null;
  return (
    <nav aria-label="Dosya listesi" className="mb-3 flex gap-1 rounded-full bg-white/[0.06] p-1 md:hidden">
      {SECENEKLER.map(({ anahtar, ad, yol, Ikon, renk }) => (
        <Link
          key={anahtar}
          href={yol}
          aria-current={anahtar === secili ? "page" : undefined}
          className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-sm ${anahtar === secili ? "bg-white/[0.14] font-semibold text-white" : "text-white/60 active:bg-white/10"}`}
        >
          <span className="shrink-0" style={{ color: renk }}>
            <Ikon className="h-4 w-4" />
          </span>
          <span className="whitespace-nowrap">{ad}</span>
        </Link>
      ))}
    </nav>
  );
}
