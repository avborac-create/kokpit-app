export const tl = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} TL`;
// YYYY-AA-GG -> 23 Ara 2026
export const gun = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
