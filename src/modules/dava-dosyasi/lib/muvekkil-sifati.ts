// "Alacaklı" bir icra/takip terimidir: yalnız icra dosyasında anlamlıdır. Eskiden her dosyaya
// otomatik yazıldığı için icra dışındaki kayıtlarda "seçilmemiş" sayılır (kayıtlı veri değiştirilmez).
export const BELIRTILMEMIS_SIFAT = "Belirtilmemiş";

export function muvekkilSifatiMetni(dosya: {
  tur?: { kod: string } | null;
  muvekkilSifati: "ALACAKLI" | "BORCLU" | "DIGER";
  muvekkilSifatiDiger?: string | null;
  muvekkilSifatiDegeri?: { kod: string; etiket: string } | null;
}): string {
  const deger = dosya.muvekkilSifatiDegeri;
  const alacakliMi = deger ? deger.kod === "alacakli" : dosya.muvekkilSifati === "ALACAKLI";
  if (alacakliMi && dosya.tur?.kod !== "icra_dosyasi") return BELIRTILMEMIS_SIFAT;
  if (deger) return deger.etiket;
  if (dosya.muvekkilSifati === "BORCLU") return "Borçlu";
  if (dosya.muvekkilSifati === "DIGER") return dosya.muvekkilSifatiDiger || BELIRTILMEMIS_SIFAT;
  return "Alacaklı";
}
