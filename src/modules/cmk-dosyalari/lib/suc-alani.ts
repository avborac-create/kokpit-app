// "Suç" alanı yalnızca suçun adını taşır (gerekirse TCK madde atfıyla).
// Dosya türü (Esas/Talimat) Dosya No'da, talimat veren mahkeme/esas bilgisi Notlar'da tutulur.
// Birden çok suç ";" ile ayrılır: "Kişiyi hürriyetinden yoksun kılma (TCK 109/1); Tehdit (TCK 106/1)".

export const SUC_ALANI_IPUCU =
  "Yalnızca suçun adı (gerekirse TCK maddesi). Birden çok suç varsa “;” ile ayırın. Talimat/esas bilgisini Dosya No ve Notlar alanına yazın.";

const TALIMAT_BASI = /^\s*talimat\b/i;
// "(Elazığ 3. Ağır Ceza 2026/197 E.)" gibi mahkeme + esas atfı
const MAHKEME_ESAS = /\(([^()]*\d{4}\s*\/\s*\d+[^()]*)\)/;

export function sucAlaniHatasi(suc: string): string | null {
  if (TALIMAT_BASI.test(suc) || MAHKEME_ESAS.test(suc)) {
    return "Suç alanına yalnızca suçun adını yazın. Talimat ve esas numarası bilgisi Dosya No ve Notlar alanına girilmelidir.";
  }
  return null;
}

// Eski kayıttaki "Talimat (Mahkeme 2026/1 E.) — Suç adı" metnini ayrıştırır (düzeltme betiği için).
export function eskiTalimatSucunuAyir(suc: string): { suc: string; talimatBilgisi: string } | null {
  const m = /^\s*talimat\s*\(([^)]*)\)\s*[—–-]\s*(.+)$/i.exec(suc);
  return m ? { talimatBilgisi: m[1].trim(), suc: m[2].trim() } : null;
}
