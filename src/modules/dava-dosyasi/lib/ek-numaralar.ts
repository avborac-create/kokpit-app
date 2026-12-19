// Bir dosyanin asil numarasi disindaki ek numaralari (ör. asil dosya Elazığ 3.
// Ağır Ceza 2026/197 Esas iken İstanbul Anadolu 2. Ağır Ceza 2026/569 Talimat).
// Forma "ekNumaralarJson" gizli alani olarak gider; bicim/dogrulama hem
// istemcide hem sunucuda ayni kuralla calisir (bkz. dosya-kimligi.ts).
import { birimDosyaNosuGibiMi, BIRIM_HATASI, dosyaNoAyristir, yilHatasi, DOSYA_NO_BICIM_HATASI } from "./dosya-kimligi";

export type EkNumaraGirdisi = {
  id?: string; // kayitli satir (yeni satirda yok)
  birimAdi: string | null;
  dosyaNo: string;
  asil?: boolean; // "Asil yap": bu satir ile asil numara yer degistirir
};

export const EK_NUMARA_ANAHTARI = "ekNumaralarJson";
const EN_COK_EK_NUMARA = 20;

export function ekNumaralariniOku(ham: string | null | undefined): EkNumaraGirdisi[] {
  if (!ham) return [];
  try {
    const dizi: unknown = JSON.parse(ham);
    if (!Array.isArray(dizi)) return [];
    return dizi
      .slice(0, EN_COK_EK_NUMARA)
      .map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        const birim = typeof o.birimAdi === "string" ? o.birimAdi.trim() : "";
        return {
          id: typeof o.id === "string" && o.id ? o.id : undefined,
          birimAdi: birim || null,
          dosyaNo: typeof o.dosyaNo === "string" ? o.dosyaNo.trim() : "",
          asil: o.asil === true,
        };
      })
      .filter((x) => x.dosyaNo !== "" || x.birimAdi);
  } catch {
    return [];
  }
}

export function ekNumaraHatasi(liste: EkNumaraGirdisi[]): string | null {
  for (const [i, n] of liste.entries()) {
    const sira = `${i + 1}. ek numara: `;
    if (!n.dosyaNo) return `${sira}yıl ve sıra numarasını girin (ör. 2026/569 Talimat).`;
    const ayri = dosyaNoAyristir(n.dosyaNo);
    if (!ayri) return sira + DOSYA_NO_BICIM_HATASI;
    const yil = yilHatasi(ayri.yil);
    if (yil) return sira + yil;
    if (n.birimAdi && birimDosyaNosuGibiMi(n.birimAdi)) return sira + BIRIM_HATASI;
  }
  if (liste.filter((n) => n.asil).length > 1) return "Yalnız bir numara asıl yapılabilir.";
  return null;
}
