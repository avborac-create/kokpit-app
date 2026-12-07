// Gun ile belirlenen surenin son gunu hafta sonuna ya da resmi tatile rastlarsa sure,
// izleyen ilk is gunune uzar (TBK m.93, HMK m.93, CMK m.39). Istemci ve sunucuda ortaktir.
// Yarim gunler (arifeler, 28 Ekim) sureyi uzatmaz. Sonradan ilan edilen idari izinler listede yoktur.

// 2429 sayili Kanun: her yil ayni gun.
const SABIT: Record<string, string> = {
  "01-01": "Yılbaşı",
  "04-23": "23 Nisan",
  "05-01": "1 Mayıs",
  "05-19": "19 Mayıs",
  "07-15": "15 Temmuz",
  "08-30": "30 Ağustos",
  "10-29": "29 Ekim",
};

// Dini bayramlar (Diyanet takvimi): [Ramazan'in 1. gunu, Kurban'in 1. gunu]. Yeni yillar buraya eklenir.
const DINI: Record<string, [string, string]> = {
  "2024": ["04-10", "06-16"],
  "2025": ["03-30", "06-06"],
  "2026": ["03-20", "05-27"],
  "2027": ["03-09", "05-16"],
  "2028": ["02-26", "05-05"],
  "2029": ["02-14", "04-24"],
  "2030": ["02-04", "04-13"],
};

const GUN = 86_400_000;
const ogle = (g: string) => Date.parse(`${g}T12:00:00Z`);
const sonraki = (g: string) => new Date(ogle(g) + GUN).toISOString().slice(0, 10);

// Gun tatilse tatilin adi, is gunuyse null.
export function tatilAdi(g: string): string | null {
  const sabit = SABIT[g.slice(5)];
  if (sabit) return sabit;
  const yil = g.slice(0, 4);
  const dini = DINI[yil];
  if (dini) {
    const sira = (ilk: string) => Math.round((ogle(g) - ogle(`${yil}-${ilk}`)) / GUN);
    const r = sira(dini[0]);
    if (r >= 0 && r < 3) return "Ramazan Bayramı";
    const k = sira(dini[1]);
    if (k >= 0 && k < 4) return "Kurban Bayramı";
  }
  const haftaGunu = new Date(ogle(g)).getUTCDay();
  return haftaGunu === 6 ? "Cumartesi" : haftaGunu === 0 ? "Pazar" : null;
}

// yyyy-mm-dd: gun tatilse izleyen ilk is gunu.
export function ilkIsGunu(g: string): string {
  let gun = g;
  while (tatilAdi(gun)) gun = sonraki(gun);
  return gun;
}

// Date karsiligi: Istanbul takvim gunune bakar, saati korur.
export function ilkIsGununeUzat(d: Date): Date {
  const g = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(d);
  return new Date(d.getTime() + (ogle(ilkIsGunu(g)) - ogle(g)));
}
