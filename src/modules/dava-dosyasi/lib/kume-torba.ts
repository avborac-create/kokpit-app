// Her müvekkil için sistemin otomatik açtığı "torba" küme (adı müvekkilin adıdır, bkz. uyusmazlikGrubuOtomatikCozumle).
// Torba bir OLAY kümesi değildir: Dosya Kümesi arayüzünde dosya "kümesiz" sayılır, torbaya lider atanmaz ve liste torbaya göre gruplanmaz.
export function torbaKumeMi(kumeAdi: string, musteriAdi: string | null | undefined): boolean {
  if (!musteriAdi) return false;
  const norm = (s: string) => s.trim().toLocaleLowerCase("tr-TR");
  return norm(kumeAdi) === norm(musteriAdi);
}
