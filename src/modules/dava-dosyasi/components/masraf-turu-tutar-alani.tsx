"use client";

import { useState } from "react";
import { Alan, Etiket, Secim } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";

type Tur = { id: string; kod: string; etiket: string; maktuTutar: number | null };

// Tur secimi ile Tutar alanini birlikte yonetir: bir turun tanimli maktu
// tutari varsa (orn. "Basvuru Harci" - bkz. Ayarlar > Seçenek Listeleri)
// kullanici "Maktu Tutar Kullan" ile Tutar alanini o degerle otomatik
// doldurup salt-okunur yapabilir; istemezse elle girmeye devam eder.
export function MasrafTuruTutarAlani({
  turler,
  defaultTurId,
  defaultTurElle,
  defaultTutar,
  turDuzenleyici,
  idOnEki = "",
}: {
  // Ayni sayfada birden fazla masraf formu varsa alan kimlikleri cakismasin.
  idOnEki?: string;
  turler: Tur[];
  defaultTurId?: string;
  defaultTurElle?: string | null;
  defaultTutar?: number;
  // Yoneticiye ozel "Listeyi duzenle" baglantisi (Tur acilir menusunun yaninda).
  turDuzenleyici?: React.ReactNode;
}) {
  const [turId, setTurId] = useState(defaultTurElle ? (defaultTurElle === "Açıklama yok" ? "__yok" : "__elle") : (defaultTurId ?? ""));
  const [maktuKullan, setMaktuKullan] = useState(false);

  const seciliTur = turler.find((tur) => tur.id === turId);
  const maktuTutarVarMi = seciliTur?.maktuTutar != null;

  return (
    <>
      <Alan>
        <div className="flex items-center justify-between gap-2">
          <Etiket htmlFor={`${idOnEki}turId`}>Tür</Etiket>
          {turDuzenleyici}
        </div>
        <Secim
          id={`${idOnEki}turId`}
          name="turId"
          required
          value={turId}
          onChange={(e) => {
            setTurId(e.target.value);
            setMaktuKullan(false);
            // "Açıklama yok" seçilince açıklama alanı zorunlu olmaz.
            document.getElementById(`${idOnEki}aciklama`)?.toggleAttribute("required", e.target.value !== "__yok");
          }}
        >
          <option value="" disabled>
            Seçiniz…
          </option>
          {turler
            // "Diğer" yerine aşağıdaki iki seçenek var; eski "Diğer" kaydı düzenlenirken korunur.
            .filter((tur) => tur.kod !== "diger" || (tur.id === defaultTurId && !defaultTurElle))
            .map((tur) => (
              <option key={tur.id} value={tur.id}>
                {tur.etiket}
              </option>
            ))}
          <option value="__elle">Elle gir…</option>
          <option value="__yok">Açıklama yok</option>
        </Secim>
        {turId === "__elle" && (
          <input
            name="turElle"
            required
            autoFocus
            maxLength={80}
            defaultValue={defaultTurElle ?? ""}
            placeholder="Türü yazın"
            aria-label="Türü yazın"
            className="mt-1 w-full rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]"
          />
        )}
      </Alan>
      <Alan>
        <div className="mb-1 flex items-center justify-between gap-2">
          <label htmlFor={`${idOnEki}tutar`}className="text-sm font-medium text-white/70">
            Tutar
          </label>
          {maktuTutarVarMi && (
            <label className="flex items-center gap-1.5 text-xs text-white/50">
              <input
                type="checkbox"
                checked={maktuKullan}
                onChange={(e) => setMaktuKullan(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Maktu Tutar Kullan
            </label>
          )}
        </div>
        <ParaGirdisi
          key={maktuKullan ? `maktu-${turId}` : `serbest-${turId}`}
          id={`${idOnEki}tutar`}
          name="tutar"
          required
          readOnly={maktuKullan}
          defaultValue={maktuKullan ? (seciliTur?.maktuTutar ?? undefined) : defaultTutar}
        />
      </Alan>
    </>
  );
}
