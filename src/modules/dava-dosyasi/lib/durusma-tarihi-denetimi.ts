// Duruşma günü girişinde yazım hatası denetimi (istemci ve sunucu aynı kuralı kullanır).
export function durusmaTarihiHatasi(d: Date): string | null {
  if (Number.isNaN(d.getTime())) return "Tarih okunamadı; gün ve saati yeniden seçin.";
  const yil = d.getUTCFullYear();
  if (yil < 2000 || yil > 2099) return "Yıl hatalı görünüyor; tarihi kontrol edin.";
  return null;
}

// Engellemeyen ama onay isteyen durumlar: geçmiş tarih, hafta sonu, mesai dışı saat.
export function durusmaTarihiUyarisi(d: Date, simdi = new Date()): string | null {
  const ist = new Date(d.getTime() + 3 * 60 * 60 * 1000);
  const uyarilar: string[] = [];
  if (d < simdi) uyarilar.push("geçmiş bir tarih");
  if (ist.getUTCDay() === 0 || ist.getUTCDay() === 6) uyarilar.push("hafta sonu");
  if (ist.getUTCHours() < 8 || ist.getUTCHours() >= 19) uyarilar.push("mesai dışı bir saat");
  return uyarilar.length ? `Seçtiğiniz gün ${uyarilar.join(", ")}.` : null;
}
