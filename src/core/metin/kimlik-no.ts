import { tcknGecerliMi } from "./tckn";

export const kimlikNoAdi = (tuzel: boolean) => (tuzel ? "Vergi No" : "T.C. Kimlik No");

// Bos deger hata degildir (eksiklik ayrica "sonra tamamlayacagim" kuraliyla yonetilir).
export function kimlikNoHatasi(deger: string, tuzel: boolean): string | null {
  if (!deger) return null;
  if (tuzel) return /^\d{10}$/.test(deger) ? null : "Vergi numarası 10 haneli olmalıdır.";
  return tcknGecerliMi(deger) ? null : "T.C. kimlik numarası geçersiz (11 hane); rakamları kontrol edin.";
}
