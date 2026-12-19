import Link from "next/link";
import type { dosyaCariHesapOzeti } from "@/modules/dava-dosyasi/lib/queries";

type Ozet = Awaited<ReturnType<typeof dosyaCariHesapOzeti>>;

export type GrupDosyaKirilimSatiri = {
  id: string;
  etiket: string;
  konu: string;
  ozet: Ozet;
};

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
// Akdi vekalet ucreti kesin gelirdir; net bakiyeye girmez (bkz. cari-hesap-ozeti.tsx).
const NET_DISI = ["akdi_vekalet_hesabi"];

// Grup Dosya (Dosya Kumesi) icindeki her dosyanin kendi payi: kime ne kadar
// geldi, ne harcandi, bakiye ne. Salt okunur; kayitlar dosyalarda durur.
export function GrupDosyaKirilimi({ satirlar }: { satirlar: GrupDosyaKirilimSatiri[] }) {
  if (satirlar.length === 0) return null;
  const hesapla = (ozet: Ozet) => ({
    alinan: ozet.reduce((t, s) => t + s.tasnifToplami + s.gelenAktarim, 0),
    harcanan: ozet.reduce((t, s) => t + s.masrafToplami + s.gidenAktarim, 0),
    net: ozet.filter((s) => !NET_DISI.includes(s.cariKod.kod)).reduce((t, s) => t + s.bakiye, 0),
  });
  const hesaplar = satirlar.map((s) => ({ ...s, ...hesapla(s.ozet) }));
  return (
    <div className="glass overflow-x-auto rounded-2xl">
      <table className="w-full text-left text-sm">
        <thead className="text-white/50">
          <tr>
            <th className="px-4 py-3 font-medium">Dosya</th>
            <th className="px-4 py-3 text-right font-medium">Alınan / Aktarılan Giriş</th>
            <th className="px-4 py-3 text-right font-medium">Harcanan / Aktarılan Çıkış</th>
            <th className="px-4 py-3 text-right font-medium">Bakiye</th>
          </tr>
        </thead>
        <tbody>
          {hesaplar.map((s) => (
            <tr key={s.id} className="border-t border-white/[0.06]">
              <td className="px-4 py-3">
                <Link href={`/kokpit/dava-dosyalari/${s.id}`} className="font-medium text-white hover:text-[#6db8ff] hover:underline">
                  {s.etiket}
                </Link>
                <span className="ml-2 text-xs text-white/45">{s.konu}</span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-white/70">{para.format(s.alinan)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-white/70">{para.format(s.harcanan)}</td>
              <td className={`whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums ${s.net < 0 ? "text-[#ff7a70]" : s.net > 0 ? "text-[#32d74b]" : "text-white/60"}`}>
                {para.format(s.net)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
