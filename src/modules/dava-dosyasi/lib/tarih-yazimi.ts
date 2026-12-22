// Ekranlarda tek tarih yazımı: gün, ay, yıl (saat varsa saat de), Türkiye saatiyle.
const gunSaat = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const gun = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

export function tarihSaatYaz(d: Date): string {
  return gunSaat.format(d);
}

// Saatsiz "yyyy-mm-dd" değerini gün ay yıl yazar; başka biçimdeki metne dokunmaz.
export function tarihDegeriYaz(deger: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deger)) return deger;
  const d = new Date(`${deger}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? deger : gun.format(d);
}
