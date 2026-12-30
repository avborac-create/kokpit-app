"use client";

import { hucreleriYaz, type HucreYazisi } from "@/modules/tahsilat/lib/duzeltme-actions";
import type { Deger } from "@/modules/tahsilat/lib/tablo-sutunlari";

// Tabloda yazılan hücreler önce ekranda görünür, sonra sırayla sunucuya gider. Depo sayfa değişse de yaşar:
// ay değiştirilince ya da geri gelinince kaydedilmekte olan hücre kaybolmaz.

type Yazi = HucreYazisi & { zaman: number | null };
type Durum = { surum: number; bekleyen: number; hata: string | null; kayip: number };

const yazilar = new Map<string, Yazi>();
const kuyruk = new Map<string, Yazi>();
const dinleyenler = new Set<() => void>();
let durum: Durum = { surum: 0, bekleyen: 0, hata: null, kayip: 0 };
let calisiyor = false;
let zamanlayici: ReturnType<typeof setTimeout> | undefined;
let deneme = 0;

const anahtar = (id: string, k: string) => `${id}\u0000${k}`;
function duyur(d: Partial<Durum> = {}) {
  durum = { ...durum, ...d, surum: durum.surum + 1, bekleyen: kuyruk.size };
  dinleyenler.forEach((f) => f());
}
export const abone = (f: () => void) => {
  dinleyenler.add(f);
  return () => void dinleyenler.delete(f);
};
export const durumAl = () => durum;
const BOS: Durum = { surum: 0, bekleyen: 0, hata: null, kayip: 0 };
export const bosDurum = () => BOS;

export function yaz(liste: HucreYazisi[]) {
  for (const x of liste) {
    const y: Yazi = { ...x, zaman: null };
    yazilar.set(anahtar(x.id, x.k), y);
    kuyruk.delete(anahtar(x.id, x.k));
    kuyruk.set(anahtar(x.id, x.k), y);
  }
  duyur();
  planla(250);
}
function planla(ms: number) {
  clearTimeout(zamanlayici);
  zamanlayici = setTimeout(gonder, ms);
}
export async function gonder() {
  if (calisiyor || kuyruk.size === 0) return;
  calisiyor = true;
  const parti = [...kuyruk.entries()].slice(0, 2000);
  let sonra = 0;
  try {
    const s = await hucreleriYaz(parti.map(([, { id, k, v, liste, donem }]) => ({ id, k, v, liste, donem })));
    if (s.hata) {
      duyur({ hata: s.hata });
      sonra = -1;
    } else {
      deneme = 0;
      for (const [a, y] of parti) {
        if (kuyruk.get(a) === y) kuyruk.delete(a);
        if (s.kayip.includes(y.id)) {
          if (yazilar.get(a) === y) yazilar.delete(a);
        } else y.zaman = s.zaman;
      }
      duyur({ hata: null, kayip: durum.kayip + s.kayip.length });
    }
  } catch {
    deneme++;
    duyur({ hata: "Bağlantı yok, değişiklikler bu ekranda bekliyor." });
    sonra = Math.min(60_000, 3000 * 2 ** deneme);
  }
  calisiyor = false;
  if (sonra >= 0 && kuyruk.size > 0) planla(sonra || 50);
}
// Kaydedilemeyen değişikliklerden vazgeçilir; ekranda sunucudaki hal kalır.
export function vazgec() {
  for (const [a, y] of kuyruk) if (yazilar.get(a) === y) yazilar.delete(a);
  kuyruk.clear();
  duyur({ hata: null });
}
// Sunucudan daha yeni gelen veriyle örtüşen yazılar artık gereksizdir.
export function gecerliler(uretim: number): Map<string, Map<string, Deger | undefined>> {
  const m = new Map<string, Map<string, Deger | undefined>>();
  for (const y of yazilar.values()) {
    if (y.zaman !== null && y.zaman <= uretim) continue;
    if (!m.has(y.id)) m.set(y.id, new Map());
    m.get(y.id)!.set(y.k, y.v);
  }
  return m;
}
export const yeniSatirDonemi = (id: string) => {
  for (const y of yazilar.values()) if (y.id === id) return { liste: y.liste, donem: y.donem };
  return null;
};
// Kuyruk boşalınca bir kez çalışır (ör. geri getirilen satırı sunucudan okumak için).
export function bosalinca(f: () => void) {
  if (kuyruk.size === 0) return f();
  const birak = abone(() => {
    if (kuyruk.size > 0) return;
    birak();
    f();
  });
}

// Düzen ve daraltılmış sütun grupları bu cihazda hatırlanır.
export type Duzen = "A" | "B" | "C";
const AYAR = "kokpit-tahsilat-tablosu-duzen";
let ayarBellek: string | null = null;
const ayarDinleyen = new Set<() => void>();
export const ayarAbone = (f: () => void) => {
  ayarDinleyen.add(f);
  return () => void ayarDinleyen.delete(f);
};
export const ayarAl = (): string => {
  if (ayarBellek === null) {
    try {
      ayarBellek = localStorage.getItem(AYAR) ?? "";
    } catch {
      ayarBellek = "";
    }
  }
  return ayarBellek;
};
export function ayarYaz(v: { d: Duzen; k: Partial<Record<Duzen, string[]>> }) {
  ayarBellek = JSON.stringify(v);
  try {
    localStorage.setItem(AYAR, ayarBellek);
  } catch {
    // Saklanamıyorsa bu oturumda geçerli kalır.
  }
  ayarDinleyen.forEach((f) => f());
}
export function ayarCoz(ham: string): { d: Duzen; k: Partial<Record<Duzen, string[]>> } {
  try {
    const x = JSON.parse(ham) as { d?: Duzen; k?: Partial<Record<Duzen, string[]>> };
    return { d: x.d === "B" || x.d === "C" ? x.d : "A", k: x.k ?? {} };
  } catch {
    return { d: "A", k: {} };
  }
}
