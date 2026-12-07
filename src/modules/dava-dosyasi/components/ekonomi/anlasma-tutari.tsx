"use client";

import { useState } from "react";
import { Alan, Etiket, Girdi } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

// Anlasma tutari: ya sabit tutar ya da bir degerin yuzdesi (canli hesaplanir).
// Sunucuya hizmetBedeli ya da yuzde + matrah gider.
export function AnlasmaTutari({ kimlik, bedel, yuzde, matrah }: { kimlik: string; bedel: number | null; yuzde: number | null; matrah: number | null }) {
  const [yuzdeli, setYuzdeli] = useState(yuzde !== null);
  const [sabit, setSabit] = useState(bedel === null ? "" : String(bedel));
  const [oran, setOran] = useState(yuzde === null ? "" : String(yuzde).replace(".", ","));
  const [deger, setDeger] = useState(matrah === null ? "" : String(matrah));

  const oranSayi = Number(oran.replace(",", "."));
  const sonuc = oran && deger && Number.isFinite(oranSayi) ? (oranSayi * Number(deger)) / 100 : null;
  const secenek = (secili: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${secili ? "border-[var(--accent)] bg-[var(--accent)] text-[#ffffff]" : "border-white/20 text-white/80 hover:bg-white/10"}`;

  return (
    <div className="mt-2">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!yuzdeli} onClick={() => setYuzdeli(false)} className={secenek(!yuzdeli)}>
          Sabit tutar
        </button>
        <button type="button" aria-pressed={yuzdeli} onClick={() => setYuzdeli(true)} className={secenek(yuzdeli)}>
          Yüzde
        </button>
      </div>
      {yuzdeli ? (
        <>
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
            <Alan>
              <Etiket htmlFor={`an-yuzde-${kimlik}`}>Yüzde (%)</Etiket>
              <Girdi id={`an-yuzde-${kimlik}`} name="yuzde" inputMode="decimal" required value={oran} onChange={(e) => setOran(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="10" />
            </Alan>
            <Alan>
              <Etiket htmlFor={`an-matrah-${kimlik}`}>Neyin yüzdesi (tutar)</Etiket>
              <ParaGirdisi id={`an-matrah-${kimlik}`} name="matrah" defaultValue={deger} onDegerDegisti={setDeger} />
            </Alan>
          </div>
          <p className="mb-3 text-sm text-white/75" aria-live="polite">
            {sonuc !== null ? (
              <>
                Hesaplanan tutar: <b className="text-base tabular-nums text-white">{para.format(sonuc)}</b>
              </>
            ) : (
              "Tutar henüz belli değilse boş bırakın; girilmesi için görev açılır."
            )}
          </p>
        </>
      ) : (
        <Alan>
          <Etiket htmlFor={`an-bedel-${kimlik}`}>Tutar</Etiket>
          <ParaGirdisi id={`an-bedel-${kimlik}`} name="hizmetBedeli" defaultValue={sabit} onDegerDegisti={setSabit} />
        </Alan>
      )}
    </div>
  );
}
