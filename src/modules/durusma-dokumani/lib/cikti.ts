// Duruşma dokümanı çıktısı (PDF / Word) için ortak ara biçim.
// Bölümlerdeki (temizlenmiş) HTML ve tanık verisi, iki üreticinin de okuduğu sade bloklara çevrilir.

export type Parca = { m: string; b?: boolean; i?: boolean; u?: boolean; v?: boolean };
export type Blok = { onek?: string; girinti?: number; parcalar: Parca[]; kalin?: boolean; bosluk?: boolean };
export type CiktiBolumu = { ad: string; ozel: boolean; bloklar: Blok[] };
export type CiktiDokumani = { baslik: string; tarih: string | null; hazirlayan: string; bolumler: CiktiBolumu[] };

const VARLIKLAR: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'" };
function varlikCoz(s: string): string {
  return s.replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (t) => VARLIKLAR[t] ?? t);
}

const BLOK_ETIKETLERI = new Set(["p", "div", "li", "h3", "h4", "ul", "ol"]);

// Editörün ürettiği HTML'yi (b, i, u, mark, p, div, br, ul, ol, li, h3, h4, span) bloklara çevirir.
export function htmlBloklari(html: string): Blok[] {
  const bloklar: Blok[] = [];
  let parcalar: Parca[] = [];
  let onek: string | undefined;
  let girinti = 0;
  let kalinBaslik = false;
  const durum = { b: 0, i: 0, u: 0, v: 0 };
  const listeler: { sirali: boolean; n: number }[] = [];

  const bitir = () => {
    const doluMu = parcalar.some((p) => p.m.trim() !== "");
    if (doluMu) bloklar.push({ onek, girinti: girinti || undefined, parcalar, kalin: kalinBaslik || undefined });
    parcalar = [];
    onek = undefined;
    girinti = 0;
  };
  const metinEkle = (ham: string) => {
    const m = varlikCoz(ham).replace(/[\r\n]+/g, " ");
    if (!m) return;
    parcalar.push({ m, b: durum.b > 0 || kalinBaslik || undefined, i: durum.i > 0 || undefined, u: durum.u > 0 || undefined, v: durum.v > 0 || undefined });
  };

  const jeton = /<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let es: RegExpExecArray | null;
  while ((es = jeton.exec(html))) {
    if (es[4] !== undefined) {
      metinEkle(es[4]);
      continue;
    }
    const kapanis = es[1] === "/";
    const e = es[2].toLowerCase();
    if (e === "br") {
      parcalar.push({ m: "\n" });
      continue;
    }
    if (e === "b" || e === "strong") durum.b += kapanis ? -1 : 1;
    else if (e === "i" || e === "em") durum.i += kapanis ? -1 : 1;
    else if (e === "u") durum.u += kapanis ? -1 : 1;
    else if (e === "mark") durum.v += kapanis ? -1 : 1;
    else if (BLOK_ETIKETLERI.has(e)) {
      bitir();
      if (e === "ul" || e === "ol") {
        if (kapanis) listeler.pop();
        else listeler.push({ sirali: e === "ol", n: 0 });
      } else if (e === "li" && !kapanis) {
        const l = listeler[listeler.length - 1];
        if (l) {
          l.n += 1;
          onek = l.sirali ? `${l.n}.` : "•";
          girinti = listeler.length;
        }
      } else if (e === "h3" || e === "h4") {
        kalinBaslik = !kapanis;
      }
    }
    if (durum.b < 0) durum.b = 0;
    if (durum.i < 0) durum.i = 0;
    if (durum.u < 0) durum.u = 0;
    if (durum.v < 0) durum.v = 0;
  }
  bitir();
  // Bastaki/sondaki bosluklar ve satir sonu bosluklari temizlenir.
  for (const b of bloklar) {
    if (b.parcalar[0]) b.parcalar[0].m = b.parcalar[0].m.replace(/^\s+/, "");
    const son = b.parcalar[b.parcalar.length - 1];
    if (son) son.m = son.m.replace(/\s+$/, "");
  }
  return bloklar;
}

// Tanık soruları: her tanık için başlık satırı, özet ve numaralı sorular (cevap notuyla).
export function tanikBloklari(veri: unknown): Blok[] {
  const liste = (veri as { taniklar?: unknown } | null)?.taniklar;
  if (!Array.isArray(liste)) return [];
  const bloklar: Blok[] = [];
  for (const ham of liste) {
    const t = (ham ?? {}) as { ad?: unknown; taraf?: unknown; ozet?: unknown; sorular?: unknown };
    const ad = typeof t.ad === "string" && t.ad.trim() ? t.ad.trim() : "Tanık";
    const taraf = typeof t.taraf === "string" ? t.taraf : "";
    bloklar.push({ parcalar: [{ m: taraf ? `${ad} (${taraf})` : ad, b: true }], kalin: true, bosluk: true });
    if (typeof t.ozet === "string" && t.ozet.trim()) bloklar.push({ parcalar: [{ m: t.ozet.trim(), i: true }] });
    const sorular = Array.isArray(t.sorular) ? t.sorular : [];
    sorular.forEach((s, n) => {
      const q = (s ?? {}) as { t?: unknown; ok?: unknown; cv?: unknown };
      const metin = typeof q.t === "string" ? q.t.trim() : "";
      if (!metin) return;
      bloklar.push({ onek: `${n + 1}.`, girinti: 1, parcalar: [{ m: metin }, ...(q.ok === true ? [{ m: "  (soruldu)", i: true }] : [])] });
      if (typeof q.cv === "string" && q.cv.trim()) bloklar.push({ girinti: 2, parcalar: [{ m: "Cevap: ", b: true }, { m: q.cv.trim() }] });
    });
  }
  return bloklar;
}

export function bolumBloklari(tur: string, html: string, veri: unknown): Blok[] {
  return tur === "TANIK" ? tanikBloklari(veri) : htmlBloklari(html);
}

export function dosyaAdiTemizle(s: string): string {
  return s.replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 100) || "Duruşma dokümanı";
}
