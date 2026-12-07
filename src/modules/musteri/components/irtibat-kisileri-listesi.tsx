import type { IrtibatKisisi } from "@prisma/client";
import { telefonuMaskele } from "@/modules/musteri/lib/telefon-erisimi";
import { IrtibatKisisiSilmeButonu } from "@/modules/musteri/components/irtibat-kisisi-silme-butonu";

export function IrtibatKisileriListesi({
  kisiler,
  musteriId,
  silmeYetkisiVar,
  telefonGorunur = true,
}: {
  kisiler: IrtibatKisisi[];
  musteriId: string;
  silmeYetkisiVar: boolean;
  telefonGorunur?: boolean;
}) {
  if (kisiler.length === 0) {
    return <p className="text-sm text-white/40">Henüz irtibat kişisi eklenmedi.</p>;
  }

  return (
    <div className="flex flex-col divide-y divide-white/[0.06]">
      {kisiler.map((kisi) => (
        <div key={kisi.id} className="py-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-white">{kisi.adSoyad}</p>
                {kisi.birincilMi && (
                  <span className="whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs text-[#6db8ff]">
                    Birincil
                  </span>
                )}
              </div>
              {kisi.unvanGorev && <p className="mt-0.5 text-sm text-white/55">{kisi.unvanGorev}</p>}
            </div>
            {silmeYetkisiVar && (
              <IrtibatKisisiSilmeButonu musteriId={musteriId} kisiId={kisi.id} />
            )}
          </div>

          <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {kisi.telefon && <span className="text-white">{telefonGorunur ? kisi.telefon : telefonuMaskele(kisi.telefon)}</span>}
            {kisi.eposta && <span className="text-white">{kisi.eposta}</span>}
            {kisi.konuBasligi && <span className="text-white/70">Konu: {kisi.konuBasligi}</span>}
            {kisi.notlar && <span className="w-full whitespace-pre-wrap text-white/60">{kisi.notlar}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
