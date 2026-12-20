import Link from "next/link";
import type { davaDosyalariniListele } from "@/modules/dava-dosyasi/lib/queries";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { dosyaNoAyristir, sorusturmaMi } from "@/modules/dava-dosyasi/lib/dosya-kimligi";

type Dosya = Awaited<ReturnType<typeof davaDosyalariniListele>>[number];

// Telefonda dosya listesi: sutunsuz, sade satirlar (Claude uygulamasindaki liste gibi).
// Ust satir muvekkil, alt satir "tur · Kokpit No · birim"; sagda durum. Tablo yalniz masaustunde kalir.
// Yalniz gorunum; kayitli veriye dokunmaz.
function turMetni(d: Dosya): string {
  const kod = d.tur?.kod;
  const yargi = d.yargiKolu?.etiket;
  if (kod === "dava_dosyasi" && (!yargi || yargi === "Ceza") && sorusturmaMi(d.birimAdi, d.dosyaNo)) return "Soruşturma";
  if (kod === "icra_dosyasi") return "İcra";
  if (kod === "dava_dosyasi" && yargi) return yargi === "Anayasa Mahkemesi" ? "AYM" : yargi;
  return d.tur?.etiket.replace(/ Dosyası$/, "") ?? "Dosya";
}

export function DosyalarTelefonListesi({ dosyalar }: { dosyalar: Dosya[] }) {
  if (dosyalar.length === 0) {
    return <p className="py-10 text-center text-sm text-white/50 md:hidden">Bu aramaya uyan dosya yok.</p>;
  }
  return (
    <ul className="divide-y divide-white/[0.07] md:hidden" aria-label="Dosyalar">
      {dosyalar.map((d) => {
        const muvekkil = d.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || "Müvekkil yok";
        const ayrinti = [turMetni(d), kokpitNoGoster(d), dosyaNoAyristir(d.dosyaNo) ? d.dosyaNo : null, d.birimAdi].filter(Boolean).join(" · ");
        return (
          <li key={d.id}>
            <Link href={`/kokpit/dava-dosyalari/${d.id}`} className="flex min-h-16 items-center gap-3 py-2.5 active:bg-white/[0.05]">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base text-white">{muvekkil}</span>
                <span className="block truncate text-sm text-white/50">{ayrinti}</span>
              </span>
              <span className="shrink-0 text-xs text-white/50">{d.durum.etiket}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
