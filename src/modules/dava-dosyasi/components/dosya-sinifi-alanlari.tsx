"use client";

import { Alan, Etiket, Secim } from "@/core/ui/form";
import { UyusmazlikTuruSecici } from "./uyusmazlik-turu-secici";

type Secenek = { id: string; etiket: string; kod: string };

// Dosyanin "Tür" (Dava / İcra / Arabuluculuk…), Dava ise "Yargı Kolu"
// (Hukuk / Ceza / İdari) ve "Müvekkil Sıfatı" secimi.
// Yargi kolu yalnizca Dava turunde sorulur.
export function DosyaSinifiAlanlari({
  turler,
  yargiKollari,
  sifatlar,
  varsayilanSifatId,
  varsayilanYeniSifatEtiketi,
  yoneticiMi,
  bolum = "hepsi",
  secim,
}: {
  turler: Secenek[];
  yargiKollari: Secenek[];
  varsayilanTurId: string;
  varsayilanYargiKoluId: string;
  // Muvekkil sifati: admin tarafindan yerinde duzenlenebilen liste (muvekkil_sifati).
  sifatlar: Secenek[];
  varsayilanSifatId: string;
  varsayilanYeniSifatEtiketi?: string;
  yoneticiMi: boolean;
  // "tur": Tür + Yargı Kolu; "sifat": Müvekkil Sıfatı; ikisi ayri kartlarda gösterilir.
  bolum?: "tur" | "sifat" | "hepsi";
  // Tür ve Yargı Kolu seçimi üst formda tutulur: iki kart da aynı seçimi görür (ceza kuralı buna bağlı).
  secim: { turId: string; setTurId: (v: string) => void; kolId: string; setKolId: (v: string) => void };
}) {
  const { turId, setTurId, kolId, setKolId } = secim;
  const davaMi = turler.find((t) => t.id === turId)?.kod === "dava_dosyasi";
  const icraMi = turler.find((t) => t.id === turId)?.kod === "icra_dosyasi";
  const cezaMi = davaMi && yargiKollari.find((y) => y.id === kolId)?.kod === "ceza";


  // Ceza davasinda yalnizca Magdur / Musteki / Sanik; diger dosyalarda bu uc sifat cikmaz.
  const CEZA_SIFATLARI = ["magdur", "musteki", "sanik"];
  const gorunenSifatlar = cezaMi
    ? sifatlar.filter((s) => CEZA_SIFATLARI.includes(s.kod))
    : (!icraMi ? sifatlar.filter((s) => s.kod !== "borclu" && s.kod !== "alacakli") : sifatlar).filter((s) => !CEZA_SIFATLARI.includes(s.kod));

  const turGoster = bolum !== "sifat";
  const sifatGoster = bolum !== "tur";

  return (
    <>
      {turGoster && (
      <>
      <Alan>
        <Etiket htmlFor="turId">Tür</Etiket>
        <Secim id="turId" name="turId" value={turId} onChange={(e) => setTurId(e.target.value)}>
          {turler.map((t) => (
            <option key={t.id} value={t.id}>
              {t.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
      {davaMi && (
        <Alan>
          <Etiket htmlFor="yargiKoluId">Yargı Kolu</Etiket>
          <Secim id="yargiKoluId" name="yargiKoluId" value={kolId} onChange={(e) => setKolId(e.target.value)}>
            <option value="">Seçiniz…</option>
            {yargiKollari.map((y) => (
              <option key={y.id} value={y.id}>
                {y.etiket}
              </option>
            ))}
          </Secim>
        </Alan>
      )}
      </>
      )}
      {sifatGoster && (
      <UyusmazlikTuruSecici
        key={cezaMi ? "ceza" : icraMi ? "icra" : "diger"}
        etiket="Müvekkil Sıfatı"
        // "Alacaklı" / "Borçlu" yalnizca icra dosyasinda; Magdur/Musteki/Sanik yalnizca ceza davasinda secilebilir.
        turler={gorunenSifatlar}
        varsayilanId={gorunenSifatlar.some((s) => s.id === varsayilanSifatId) ? varsayilanSifatId : ""}
        varsayilanYeniEtiket={varsayilanYeniSifatEtiketi}
        alanAdi="muvekkilSifatiId"
        yeniAlanAdi="yeniMuvekkilSifatiEtiketi"
        listeAnahtari="muvekkil_sifati"
        zorunlu
        yoneticiMi={yoneticiMi}
      />
      )}
    </>
  );
}
