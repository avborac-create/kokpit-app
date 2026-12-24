"use client";

import { useState } from "react";
import { Alan, Etiket, Secim } from "@/core/ui/form";

type Hedef = "MUVEKKIL" | "BURO" | "BORCLU";

const SECENEKLER: { deger: Hedef; etiket: string }[] = [
  { deger: "MUVEKKIL", etiket: "Müvekkile" },
  { deger: "BURO", etiket: "Büroya" },
  { deger: "BORCLU", etiket: "Karşı Tarafa" },
];

// "Masraf kime yansitilsin?" secimi. Karsi Tarafa / Borcluya secilirse,
// dosyadaki karsi taraflar arasindan OPSIYONEL bir secim acilir.
export function MasrafYansitmaSecici({
  varsayilanHedef,
  karsiTaraflar,
  varsayilanKarsiTarafId,
  idOnEki = "",
  zorunlu = false,
  varsayilanKarsiTahsil,
}: {
  idOnEki?: string;
  // Zorunlu: ön seçim yok, seçmeden kaydedilmez.
  zorunlu?: boolean;
  varsayilanKarsiTahsil?: string | null;
  varsayilanHedef: Hedef;
  karsiTaraflar: { id: string; ad: string }[];
  varsayilanKarsiTarafId?: string | null;
}) {
  const [hedef, setHedef] = useState<Hedef | null>(zorunlu ? null : varsayilanHedef);

  return (
    <div className="col-span-1 sm:col-span-2 md:col-span-4" title="Yalnızca Müvekkile yansıtılan masraf müvekkil cari hesabından düşer.">
      <Etiket>Masraf Kime Yansıtılsın?</Etiket>
      <div className="flex flex-wrap gap-2">
        {SECENEKLER.map((secenek) => (
          <label key={secenek.deger} className="cursor-pointer">
            <input
              type="radio"
              name="yansitmaHedefi"
              value={secenek.deger}
              checked={hedef === secenek.deger}
              onChange={() => setHedef(secenek.deger)}
              required={zorunlu}
              className="peer sr-only"
            />
            <span className="block rounded-full border border-white/15 px-4 py-1.5 text-sm text-white/60 transition-colors peer-checked:border-[var(--accent)] peer-checked:bg-[var(--accent-soft)] peer-checked:text-[#6db8ff] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent)]">
              {secenek.etiket}
            </span>
          </label>
        ))}
      </div>
      {hedef === "BORCLU" && (
        <div className="mt-3 max-w-sm">
          <Alan>
            <Etiket htmlFor={`${idOnEki}karsiTarafId`}>Hangi Karşı Taraf? (opsiyonel)</Etiket>
            <Secim id={`${idOnEki}karsiTarafId`} name="karsiTarafId" defaultValue={varsayilanKarsiTarafId ?? ""}>
              <option value="">Belirtilmedi</option>
              {karsiTaraflar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.ad}
                </option>
              ))}
            </Secim>
          </Alan>
        </div>
      )}
      {hedef !== "BORCLU" && (
        <div className="mt-3 max-w-sm">
          <Alan>
            <Etiket htmlFor={`${idOnEki}karsiTahsil`}>Karşı taraftan alınabilir mi?</Etiket>
            <Secim id={`${idOnEki}karsiTahsil`} name="karsiTahsil" defaultValue={varsayilanKarsiTahsil === undefined ? "HAYIR" : (varsayilanKarsiTahsil ?? "")}>
              {varsayilanKarsiTahsil === null && <option value="">Sorulmadı</option>}
              <option value="HAYIR">Hayır</option>
              <option value="EVET">Evet, karşı taraftan istenecek</option>
              <option value="BELIRSIZ">Henüz bilmiyorum (görev açılır)</option>
            </Secim>
          </Alan>
        </div>
      )}
    </div>
  );
}
