// Sol menu "Menü Düzeni": sürükle-bırak sırası + kişisel klasörler.
// Yönetici standart (VARSAYILAN) atar; kullanıcı isterse kendi düzenini kurar, istediği an varsayılana döner.
// Saf fonksiyonlar: sunucuda ve istemcide ortak kullanılır (veritabanına dokunmaz).

export type MenuKlasoru = { id: string; ad: string; ogeler: string[] };
export type MenuKaydi = string | MenuKlasoru;
export type MenuDuzeni = { v: 1; ogeler: MenuKaydi[] };

// Sürüklenebilir ana öğeler (Çanta, Yönetim ve Ayarlar sabit kalır).
export const MENU_OGE_ADLARI: Record<string, string> = {
  "ana-sayfa": "Ana Sayfa",
  "hizli-veri-girisi": "Hızlı Veri Girişi",
  takvim: "Takvim",
  isler: "Görevler",
  musteriler: "Müvekkiller",
  dosyalar: "Dosyalar",
  ekip: "Ekip / Personel",
  finans: "Finans",
  receteler: "Reçeteler",
  cizelgeler: "Çizelgeler",
  otopilot: "Otopilot",
  "smm-hesapla": "SMM Hesapla",
  "masraf-foyu": "Masraf Föyü Teslimi",
  "infaz-hesaplama": "İnfaz Hesaplama",
};

export const VARSAYILAN_MENU_DUZENI: MenuDuzeni = {
  v: 1,
  ogeler: [
    "ana-sayfa",
    "hizli-veri-girisi",
    "takvim",
    "isler",
    "musteriler",
    "dosyalar",
    "ekip",
    "finans",
    { id: "araclar", ad: "Araçlar", ogeler: ["receteler", "cizelgeler", "otopilot", "smm-hesapla", "masraf-foyu", "infaz-hesaplama"] },
  ],
};

export const KLASOR_ADI_SINIRI = 40;
export const KLASOR_SAYISI_SINIRI = 20;

export function klasorMu(k: MenuKaydi): k is MenuKlasoru {
  return typeof k !== "string";
}

// Kayıtlı JSON'u güvenle okur; bozuksa null (çağıran varsayılana düşer).
export function menuDuzeniniCoz(ham: string | null | undefined): MenuDuzeni | null {
  if (!ham) return null;
  try {
    return menuDuzeniniTemizle(JSON.parse(ham));
  } catch {
    return null;
  }
}

// Bilinmeyen / yinelenen öğeleri atar; klasörler tek seviye; ad ve sayı sınırları uygulanır.
export function menuDuzeniniTemizle(girdi: unknown): MenuDuzeni | null {
  if (!girdi || typeof girdi !== "object") return null;
  const liste = (girdi as { ogeler?: unknown }).ogeler;
  if (!Array.isArray(liste)) return null;
  const goruldu = new Set<string>();
  const klasorIdleri = new Set<string>();
  const ogeler: MenuKaydi[] = [];
  const oge = (x: unknown): string | null => {
    if (typeof x !== "string" || !(x in MENU_OGE_ADLARI) || goruldu.has(x)) return null;
    goruldu.add(x);
    return x;
  };
  for (const k of liste) {
    if (typeof k === "string") {
      const o = oge(k);
      if (o) ogeler.push(o);
    } else if (k && typeof k === "object") {
      const { id, ad, ogeler: alt } = k as Partial<MenuKlasoru>;
      if (typeof id !== "string" || !id || klasorIdleri.has(id) || klasorIdleri.size >= KLASOR_SAYISI_SINIRI) continue;
      const temizAd = (typeof ad === "string" ? ad.trim() : "").slice(0, KLASOR_ADI_SINIRI) || "Klasör";
      klasorIdleri.add(id);
      const icerik = (Array.isArray(alt) ? alt : []).map(oge).filter((x): x is string => !!x);
      ogeler.push({ id: id.slice(0, 40), ad: temizAd, ogeler: icerik });
    }
  }
  return { v: 1, ogeler };
}

// Görünür öğelere göre uyarlar: yetkisiz öğeler düşer, düzende olmayan (yeni eklenen) öğeler sona eklenir.
export function menuDuzeniniUygula(duzen: MenuDuzeni, gorunur: Set<string>): MenuDuzeni {
  const goruldu = new Set<string>();
  const ogeler: MenuKaydi[] = [];
  for (const k of duzen.ogeler) {
    if (klasorMu(k)) {
      const alt = k.ogeler.filter((o) => gorunur.has(o) && !goruldu.has(o));
      alt.forEach((o) => goruldu.add(o));
      ogeler.push({ ...k, ogeler: alt });
    } else if (gorunur.has(k) && !goruldu.has(k)) {
      goruldu.add(k);
      ogeler.push(k);
    }
  }
  for (const o of Object.keys(MENU_OGE_ADLARI)) {
    if (gorunur.has(o) && !goruldu.has(o)) ogeler.push(o);
  }
  return { v: 1, ogeler };
}

// ---- Düzenleme işlemleri (saf; taslak kopyası döner) ----
function kopya(d: MenuDuzeni): MenuDuzeni {
  return { v: 1, ogeler: d.ogeler.map((k) => (klasorMu(k) ? { ...k, ogeler: [...k.ogeler] } : k)) };
}
function kimlik(k: MenuKaydi) {
  return klasorMu(k) ? k.id : k;
}
// Öğenin bulunduğu kap: kök (null) ya da klasör dizisi.
function kapBul(d: MenuDuzeni, id: string): { dizi: MenuKaydi[] | string[]; sira: number; klasor: MenuKlasoru | null } | null {
  const kok = d.ogeler.findIndex((k) => kimlik(k) === id);
  if (kok >= 0) return { dizi: d.ogeler, sira: kok, klasor: null };
  for (const k of d.ogeler) {
    if (klasorMu(k)) {
      const i = k.ogeler.indexOf(id);
      if (i >= 0) return { dizi: k.ogeler, sira: i, klasor: k };
    }
  }
  return null;
}

export function ogeKaydir(d: MenuDuzeni, id: string, yon: -1 | 1): MenuDuzeni {
  const n = kopya(d);
  const kap = kapBul(n, id);
  if (!kap) return d;
  const hedef = kap.sira + yon;
  if (hedef < 0 || hedef >= kap.dizi.length) return d;
  const dizi = kap.dizi as unknown[];
  [dizi[kap.sira], dizi[hedef]] = [dizi[hedef], dizi[kap.sira]];
  return n;
}

// hedefKlasor: null = kök. oncesi: bu öğenin önüne koy (yoksa sona).
export function ogeTasi(d: MenuDuzeni, id: string, hedefKlasor: string | null, oncesi?: string): MenuDuzeni {
  if (id === oncesi) return d;
  const n = kopya(d);
  const kap = kapBul(n, id);
  if (!kap) return d;
  const klasorMuydu = kap.klasor === null && klasorMu(n.ogeler[kap.sira]);
  if (klasorMuydu && hedefKlasor !== null) return d; // klasör klasöre girmez
  const [tasinan] = (kap.dizi as unknown[]).splice(kap.sira, 1) as [MenuKaydi];
  let hedefDizi: unknown[] = n.ogeler;
  if (hedefKlasor !== null) {
    const kl = n.ogeler.find((k): k is MenuKlasoru => klasorMu(k) && k.id === hedefKlasor);
    if (!kl) return d;
    hedefDizi = kl.ogeler;
  }
  let yer = oncesi ? hedefDizi.findIndex((k) => kimlik(k as MenuKaydi) === oncesi) : -1;
  if (yer < 0) yer = hedefDizi.length;
  hedefDizi.splice(yer, 0, tasinan);
  return n;
}

export function klasorEkle(d: MenuDuzeni, ad: string): MenuDuzeni {
  if (d.ogeler.filter(klasorMu).length >= KLASOR_SAYISI_SINIRI) return d;
  const n = kopya(d);
  n.ogeler.push({ id: `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, ad: ad.trim().slice(0, KLASOR_ADI_SINIRI) || "Yeni klasör", ogeler: [] });
  return n;
}

export function klasorAdiDegistir(d: MenuDuzeni, id: string, ad: string): MenuDuzeni {
  const n = kopya(d);
  const k = n.ogeler.find((x): x is MenuKlasoru => klasorMu(x) && x.id === id);
  if (!k) return d;
  k.ad = ad.slice(0, KLASOR_ADI_SINIRI);
  return n;
}

// Klasör silinirse içindekiler silinmez: klasörün yerine, kökte sırayla açılır.
export function klasorSil(d: MenuDuzeni, id: string): MenuDuzeni {
  const n = kopya(d);
  const i = n.ogeler.findIndex((x) => klasorMu(x) && x.id === id);
  if (i < 0) return d;
  const k = n.ogeler[i] as MenuKlasoru;
  n.ogeler.splice(i, 1, ...k.ogeler);
  return n;
}
