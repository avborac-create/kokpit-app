// Belge tarama: fotograftaki kagidi bulur, perspektifini duzeltir ve zeminini temizler.
// Yalniz piksel dizileriyle calisir (DOM yok); hem tarayicida hem betikte kullanilir.

export type Nokta = { x: number; y: number };
/** Sol ust, sag ust, sag alt, sol alt. */
export type Koseler = [Nokta, Nokta, Nokta, Nokta];
export type Resim = { data: Uint8ClampedArray; width: number; height: number }; // RGBA
export type TaramaModu = "belge" | "gri" | "renkli";

export function tamKare(w: number, h: number, pay = 0.02): Koseler {
  const px = w * pay;
  const py = h * pay;
  return [
    { x: px, y: py },
    { x: w - px, y: py },
    { x: w - px, y: h - py },
    { x: px, y: h - py },
  ];
}

// Kagit: parlak VE renksiz. Zemin (fayans, ahsap) parlak olsa da renklidir.
function kagitPuani(d: Uint8ClampedArray, i: number) {
  const r = d[i];
  const g = d[i + 1];
  const b = d[i + 2];
  const parlaklik = (r * 3 + g * 6 + b) / 10;
  const renk = Math.max(r, g, b) - Math.min(r, g, b);
  return Math.max(0, Math.min(255, Math.round(parlaklik - renk * 2)));
}

function otsu(deger: Uint8Array) {
  const h = new Array<number>(256).fill(0);
  for (const v of deger) h[v]++;
  const toplam = deger.length;
  let tumu = 0;
  for (let i = 0; i < 256; i++) tumu += i * h[i];
  let n0 = 0;
  let t0 = 0;
  let enIyi = 0;
  let esik = 128;
  for (let i = 0; i < 256; i++) {
    n0 += h[i];
    if (n0 === 0) continue;
    const n1 = toplam - n0;
    if (n1 === 0) break;
    t0 += i * h[i];
    const fark = t0 / n0 - (tumu - t0) / n1;
    const ayrim = n0 * n1 * fark * fark;
    if (ayrim > enIyi) {
      enIyi = ayrim;
      esik = i;
    }
  }
  return esik;
}

/** Kagidin dort kosesini tahmin eder. Emin olamazsa null doner (kullanici elle ayarlar). */
export function koseBul(resim: Resim): Koseler | null {
  const olcek = Math.max(1, Math.max(resim.width, resim.height) / 400);
  const w = Math.floor(resim.width / olcek);
  const h = Math.floor(resim.height / olcek);
  const puan = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (Math.floor(y * olcek) * resim.width + Math.floor(x * olcek)) * 4;
      puan[y * w + x] = kagitPuani(resim.data, i);
    }
  }
  const esik = otsu(puan);
  let maske = new Uint8Array(w * h);
  for (let i = 0; i < puan.length; i++) maske[i] = puan[i] > esik ? 1 : 0;
  // Asindirma: kagidi komsu parlak alanlara baglayan ince kopruleri koparir.
  const YARICAP = 3;
  const asinmis = new Uint8Array(w * h);
  for (let y = YARICAP; y < h - YARICAP; y++) {
    for (let x = YARICAP; x < w - YARICAP; x++) {
      let tam = 1;
      for (let k = -YARICAP; k <= YARICAP && tam; k++) {
        if (!maske[y * w + x + k] || !maske[(y + k) * w + x]) tam = 0;
      }
      asinmis[y * w + x] = tam;
    }
  }
  maske = asinmis;
  // En buyuk bagli parca = kagit.
  const gorulen = new Uint8Array(w * h);
  let enBuyuk: number[] = [];
  for (let bas = 0; bas < maske.length; bas++) {
    if (!maske[bas] || gorulen[bas]) continue;
    const parca = [bas];
    gorulen[bas] = 1;
    for (let k = 0; k < parca.length; k++) {
      const p = parca[k];
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q >= 0 && q < maske.length && maske[q] && !gorulen[q]) {
          gorulen[q] = 1;
          parca.push(q);
        }
      }
    }
    if (parca.length > enBuyuk.length) enBuyuk = parca;
  }
  if (enBuyuk.length < w * h * 0.15) return null;
  // Kose = (x+y) en kucuk/buyuk ve (x-y) en buyuk/kucuk noktalar.
  const uc = [
    { v: Infinity, x: 0, y: 0 },
    { v: -Infinity, x: 0, y: 0 },
    { v: -Infinity, x: 0, y: 0 },
    { v: Infinity, x: 0, y: 0 },
  ];
  for (const p of enBuyuk) {
    const x = p % w;
    const y = Math.floor(p / w);
    if (x + y < uc[0].v) uc[0] = { v: x + y, x, y };
    if (x - y > uc[1].v) uc[1] = { v: x - y, x, y };
    if (x + y > uc[2].v) uc[2] = { v: x + y, x, y };
    if (x - y < uc[3].v) uc[3] = { v: x - y, x, y };
  }
  // Asindirmanin yedigi kenari geri ver.
  const yon = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  return uc.map((n, i) => ({
    x: Math.max(0, Math.min(resim.width, (n.x + yon[i][0] * YARICAP) * olcek)),
    y: Math.max(0, Math.min(resim.height, (n.y + yon[i][1] * YARICAP) * olcek)),
  })) as Koseler;
}

const uzaklik = (a: Nokta, b: Nokta) => Math.hypot(a.x - b.x, a.y - b.y);

// Birim kareyi (0..1) dortgene tasiyan izdusum katsayilari (Heckbert).
function izdusum([p0, p1, p2, p3]: Koseler) {
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;
  const payda = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / payda;
  const h = (dx1 * dy3 - dx3 * dy1) / payda;
  return { a: p1.x - p0.x + g * p1.x, b: p3.x - p0.x + h * p3.x, c: p0.x, d: p1.y - p0.y + g * p1.y, e: p3.y - p0.y + h * p3.y, f: p0.y, g, h };
}

/** Dortgeni dikdortgene acar. Uzun kenar en fazla `enUzun` piksel. */
export function perspektifDuzelt(resim: Resim, k: Koseler, enUzun = 2000): Resim {
  let w = Math.max(uzaklik(k[0], k[1]), uzaklik(k[3], k[2]));
  let h = Math.max(uzaklik(k[0], k[3]), uzaklik(k[1], k[2]));
  const kucult = Math.min(1, enUzun / Math.max(w, h));
  w = Math.max(1, Math.round(w * kucult));
  h = Math.max(1, Math.round(h * kucult));
  const { a, b, c, d, e, f, g, h: hh } = izdusum(k);
  const cikti = new Uint8ClampedArray(w * h * 4);
  const kaynak = resim.data;
  const W = resim.width;
  const H = resim.height;
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const z = g * u + hh * v + 1;
      const sx = Math.max(0, Math.min(W - 1.001, (a * u + b * v + c) / z));
      const sy = Math.max(0, Math.min(H - 1.001, (d * u + e * v + f) / z));
      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const i = (y0 * W + x0) * 4;
      const o = (y * w + x) * 4;
      for (let n = 0; n < 3; n++) {
        const ust = kaynak[i + n] * (1 - fx) + kaynak[i + 4 + n] * fx;
        const alt = kaynak[i + W * 4 + n] * (1 - fx) + kaynak[i + W * 4 + 4 + n] * fx;
        cikti[o + n] = ust * (1 - fy) + alt * fy;
      }
      cikti[o + 3] = 255;
    }
  }
  return { data: cikti, width: w, height: h };
}

/** Golge ve sari isigi giderir: her bolgenin kagit rengi beyaza cekilir. */
export function temizle(resim: Resim, mod: TaramaModu): Resim {
  if (mod === "renkli") return resim;
  const { data, width: w, height: h } = resim;
  const HUCRE = Math.max(16, Math.round(Math.max(w, h) / 50));
  const gw = Math.ceil(w / HUCRE);
  const gh = Math.ceil(h / HUCRE);
  // Her hucrede kagit rengi: parlakligin ust dilimi (yazi pikselleri elenir).
  const zemin = new Float32Array(gw * gh * 3);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const ornek: number[][] = [[], [], []];
      for (let y = gy * HUCRE; y < Math.min(h, (gy + 1) * HUCRE); y += 2) {
        for (let x = gx * HUCRE; x < Math.min(w, (gx + 1) * HUCRE); x += 2) {
          const i = (y * w + x) * 4;
          for (let n = 0; n < 3; n++) ornek[n].push(data[i + n]);
        }
      }
      for (let n = 0; n < 3; n++) {
        ornek[n].sort((p, q) => p - q);
        zemin[(gy * gw + gx) * 3 + n] = ornek[n][Math.floor(ornek[n].length * 0.85)] ?? 255;
      }
    }
  }
  // Komsu hucrelerin en parlagiyla yumusat (buyuk koyu alanlar zemin sanilmasin).
  const yumusak = new Float32Array(zemin.length);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      for (let n = 0; n < 3; n++) {
        let toplam = 0;
        let adet = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = gx + dx;
            const y = gy + dy;
            if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
            toplam += zemin[(y * gw + x) * 3 + n];
            adet++;
          }
        }
        yumusak[(gy * gw + gx) * 3 + n] = Math.max(60, toplam / adet);
      }
    }
  }
  const cikti = new Uint8ClampedArray(data.length);
  const SIYAH = 0.35;
  const BEYAZ = 0.93;
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, Math.min(gh - 1, y / HUCRE - 0.5));
    const y0 = fy | 0;
    const y1 = Math.min(gh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(gw - 1, x / HUCRE - 0.5));
      const x0 = fx | 0;
      const x1 = Math.min(gw - 1, x0 + 1);
      const tx = fx - x0;
      const i = (y * w + x) * 4;
      for (let n = 0; n < 3; n++) {
        const ust = yumusak[(y0 * gw + x0) * 3 + n] * (1 - tx) + yumusak[(y0 * gw + x1) * 3 + n] * tx;
        const alt = yumusak[(y1 * gw + x0) * 3 + n] * (1 - tx) + yumusak[(y1 * gw + x1) * 3 + n] * tx;
        const oran = data[i + n] / (ust * (1 - ty) + alt * ty);
        cikti[i + n] = ((oran - SIYAH) / (BEYAZ - SIYAH)) * 255;
      }
      if (mod === "gri") {
        const gri = (cikti[i] * 3 + cikti[i + 1] * 6 + cikti[i + 2]) / 10;
        cikti[i] = cikti[i + 1] = cikti[i + 2] = gri;
      }
      cikti[i + 3] = 255;
    }
  }
  return { data: cikti, width: w, height: h };
}
