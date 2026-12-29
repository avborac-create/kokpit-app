import { notFound, redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { cizelgeleriGetir } from "@/app/kokpit/cizelgeler/veri";
import { GUN_ADLARI, gunEtiketi } from "@/app/kokpit/cizelgeler/ortak";
import { YazdirDugmesi } from "./yazdir-dugmesi";

// Çizelgeler: yatay (A4) yazdırma görünümü. Kokpit kabuğunun dışında, açık zeminli ve sade.
export default async function CizelgeYazdir({ params }: { params: Promise<{ id: string }> }) {
  if (!(await mevcutKullanici())) redirect("/giris");
  const { id } = await params;
  const [c] = await cizelgeleriGetir({ id });
  if (!c) notFound();
  const satirlar = c.satirlar.map((s, i) => ({ s, i })).filter((x) => !x.s.gizli);
  return (
    <div className="min-h-screen bg-white p-6 text-black">
      <style>{`@page { size: A4 landscape; margin: 12mm; } @media print { .yazdirma-gizle { display: none !important; } body { background: #fff !important; } }`}</style>
      <div className="yazdirma-gizle mb-4 flex items-center gap-3"><YazdirDugmesi /><span className="text-sm text-black/60">Yazıcı ayarında “Yatay” seçili gelir.</span></div>
      <h1 className="mb-4 text-center text-2xl font-bold uppercase tracking-wide">{c.ad}</h1>
      <table className="w-full border-collapse text-center text-base">
        <thead>
          <tr>
            <th className="border-2 border-black bg-neutral-200 px-3 py-2 text-left uppercase">Sorumlu</th>
            {GUN_ADLARI.slice(0, c.gunSayisi).map((g) => <th key={g} className="border-2 border-black bg-neutral-200 px-3 py-2 uppercase">{g}</th>)}
          </tr>
        </thead>
        <tbody>
          {satirlar.map(({ s, i }) => (
            <tr key={s.id} style={{ breakInside: "avoid" }}>
              <td className="border-2 border-black px-3 py-3 text-left font-bold uppercase">{s.sorumlu}</td>
              {Array.from({ length: c.gunSayisi }, (_, g) => {
                const h = c.hucreler.find((x) => x.satirId === s.id && x.gun === g);
                return (
                  <td key={g} className="border-2 border-black px-2 py-3">
                    <div>{gunEtiketi(c.baslangic, i, g)}</div>
                    <div className="h-6 text-lg font-semibold">{h ? `✓ ${h.deger}` : ""}</div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
