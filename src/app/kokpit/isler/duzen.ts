// Alt gruplama ve kosullu renk (Notion). Yalniz goruntuyu degistirir; gorev kayitlarina dokunmaz. Tercihler cihazda saklanir.
import { ONCELIKLER, SINIFLAR, TURLER, oncelikSirasi } from "./durum";
import type { Is } from "./is-listesi";

export const ALT_GRUPLAR = [
  { k: "", ad: "Yok" },
  { k: "sorumlu", ad: "Sorumluya göre" },
  { k: "oncelik", ad: "Önceliğe göre" },
  { k: "sinif", ad: "Sınıfa göre" },
  { k: "tur", ad: "Tarza göre" },
  { k: "dosya", ad: "Dosyaya göre" },
] as const;

// [sira anahtari, baslik]; "~" ile baslayanlar (bos degerler) sonda kalir.
function altAnahtar(i: Is, alan: string): [string, string] {
  if (alan === "sorumlu") return i.sorumluId ? [i.sorumluAd, i.sorumluAd] : ["~", "Atanmadı"];
  if (alan === "oncelik") return i.oncelik ? [String(oncelikSirasi(i.oncelik)), `Öncelik ${i.oncelik}`] : ["~", "Önceliksiz"];
  if (alan === "sinif") {
    const n = SINIFLAR.findIndex((x) => x.anahtar === i.sinif);
    return n < 0 ? ["~", "Sınıfsız"] : [String(n), SINIFLAR[n].ad];
  }
  if (alan === "tur") {
    const n = TURLER.findIndex((x) => x.anahtar === i.tur);
    return n < 0 ? ["~", "Tarzsız"] : [String(n), TURLER[n].kisa];
  }
  if (!i.dosya) return ["~", "Dosyasız"];
  const ad = [i.dosya.muvekkil, i.dosya.etiket].filter(Boolean).join(" · ");
  return [ad, ad];
}

// Gorev sirasi alt grup icinde korunur. Alan bossa tek, basliksiz grup doner.
export function altGrupla(isler: Is[], alan: string): { ad: string; isler: Is[] }[] {
  if (!ALT_GRUPLAR.some((a) => a.k && a.k === alan)) return [{ ad: "", isler }];
  const m = new Map<string, { ad: string; isler: Is[] }>();
  for (const i of isler) {
    const [k, ad] = altAnahtar(i, alan);
    const g = m.get(`${k}|${ad}`) ?? { ad, isler: [] };
    g.isler.push(i);
    m.set(`${k}|${ad}`, g);
  }
  return [...m.entries()].sort(([a], [b]) => Number(a.startsWith("~")) - Number(b.startsWith("~")) || a.localeCompare(b, "tr-TR", { numeric: true })).map(([, g]) => g);
}

export const RENKLER = [
  { k: "kirmizi", ad: "Kırmızı", kod: "#ef4444" },
  { k: "turuncu", ad: "Turuncu", kod: "#f59e0b" },
  { k: "yesil", ad: "Yeşil", kod: "#22c55e" },
  { k: "mavi", ad: "Mavi", kod: "#3b82f6" },
  { k: "mor", ad: "Mor", kod: "#a855f7" },
  { k: "pembe", ad: "Pembe", kod: "#ec4899" },
] as const;

const gunEkle = (gun: string, n: number) => new Date(Date.parse(`${gun}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const KOSULLAR: { k: string; ad: string; uyar: (i: Is, bugun: string) => boolean }[] = [
  { k: "gecikmis", ad: "Son günü geçmiş", uyar: (i, b) => !!i.vade && i.durum !== "TAMAMLANDI" && i.vade < b },
  { k: "yakin", ad: "Son güne 7 gün ya da az", uyar: (i, b) => !!i.vade && i.durum !== "TAMAMLANDI" && i.vade >= b && i.vade <= gunEkle(b, 7) },
  ...ONCELIKLER.map((o) => ({ k: `oncelik:${o.anahtar}`, ad: `Öncelik ${o.ad}`, uyar: (i: Is) => i.oncelik === o.anahtar })),
  ...SINIFLAR.map((s) => ({ k: `sinif:${s.anahtar}`, ad: s.ad, uyar: (i: Is) => i.sinif === s.anahtar })),
  ...TURLER.map((t) => ({ k: `tur:${t.anahtar}`, ad: `Tarz: ${t.kisa}`, uyar: (i: Is) => i.tur === t.anahtar })),
  { k: "atanmamis", ad: "Sorumlusu yok", uyar: (i) => !i.sorumluId },
  { k: "dosyali", ad: "Dosyaya bağlı", uyar: (i) => !!i.dosya },
];

export type RenkKurali = { kosul: string; renk: (typeof RENKLER)[number]["k"] };

export function renkKurallariniCoz(ham: string | null): RenkKurali[] {
  try {
    const v: unknown = JSON.parse(ham ?? "");
    return Array.isArray(v) ? v.filter((x): x is RenkKurali => !!x && KOSULLAR.some((k) => k.k === x.kosul) && RENKLER.some((r) => r.k === x.renk)) : [];
  } catch {
    return [];
  }
}

// Ilk uyan kuralin rengi (kural sirasi onceliktir); uyan yoksa bos.
export function satirRengi(i: Is, kurallar: RenkKurali[], bugun: string): string {
  const kural = kurallar.find((k) => KOSULLAR.find((x) => x.k === k.kosul)?.uyar(i, bugun));
  return RENKLER.find((r) => r.k === kural?.renk)?.kod ?? "";
}
