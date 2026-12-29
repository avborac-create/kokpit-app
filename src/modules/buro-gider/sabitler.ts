// Büro Gideri: grup adları ve ortak yardımcılar (istemci ve sunucu).
export const GRUPLAR = [
  { k: "PERSONEL", ad: "Personel maaş ve prim", renk: "#f2b04c" },
  { k: "SABIT", ad: "Sabit giderler", renk: "#2fb5c9" },
  { k: "MUHASEBE", ad: "Muhasebe ve vergi", renk: "#8b6cf0" },
  { k: "PRIM", ad: "Primler ve ek ödemeler", renk: "#32d74b" },
  { k: "AYHAN", ad: "Ayhan Sınmaz listesi (kira, kart, kredi)", renk: "#ff7a70" },
] as const;

// Büro toplamına girmeyen, ayrı gösterilen gruplar (kullanıcı onayıyla değiştirilebilir).
export const TOPLAMA_GIRMEYEN = new Set<string>(["AYHAN"]);

export const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
