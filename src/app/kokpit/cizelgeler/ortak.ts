// Çizelgeler: istemci ve sunucunun ortak kullandığı küçük yardımcılar.
// Bir çizelge haftalıktır: her satır bir hafta (sorumlu kişi + günler). Tarihler başlangıçtan hesaplanır.
export type CizelgeSatiri = { id: string; sorumlu: string; gizli?: boolean };
export type CizelgeHucreVerisi = { satirId: string; gun: number; deger: string; iz: string };
export type CizelgeVerisi = {
  id: string;
  ad: string;
  baslangic: string; // YYYY-MM-DD (pazartesi)
  gunSayisi: number; // 5 = Pzt-Cum, 7 = Pzt-Paz
  arsivde: boolean;
  satirlar: CizelgeSatiri[];
  hucreler: CizelgeHucreVerisi[];
};

export const GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

// "YYYY-MM-DD" + gün farkı -> Date (UTC öğle; saat dilimi kaymasın).
export function tarihEkle(baslangic: string, gunFarki: number): Date {
  const [y, a, g] = baslangic.split("-").map(Number);
  return new Date(Date.UTC(y, a - 1, g + gunFarki, 12));
}

export function gunEtiketi(baslangic: string, satirSirasi: number, gun: number): string {
  const d = tarihEkle(baslangic, satirSirasi * 7 + gun);
  return `${d.getUTCDate()}-${AY_KISA[d.getUTCMonth()]}`;
}

// Verilen tarihi (YYYY-MM-DD) o haftanın pazartesisine çeker.
export function pazartesiyeCek(tarih: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) return null;
  const d = tarihEkle(tarih, 0);
  if (Number.isNaN(d.getTime())) return null;
  const fark = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - fark);
  return d.toISOString().slice(0, 10);
}

export function basHarfler(adSoyad: string): string {
  const parcalar = adSoyad.trim().split(/\s+/).filter(Boolean);
  const h = parcalar.length > 1 ? parcalar[0][0] + parcalar[parcalar.length - 1][0] : (parcalar[0] ?? "✓").slice(0, 2);
  return h.toLocaleUpperCase("tr-TR");
}

export function satirlariOku(json: unknown): CizelgeSatiri[] {
  return Array.isArray(json) ? (json as CizelgeSatiri[]).filter((s) => s && typeof s.id === "string" && typeof s.sorumlu === "string") : [];
}

// Bugünün YYYY-MM-DD'si (İstanbul).
export function bugun(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
}
