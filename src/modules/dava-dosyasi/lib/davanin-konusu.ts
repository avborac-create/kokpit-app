// "Davanın konusu" kutusunun dosya türüne göre adı ve hazır seçenekleri. Kayıt hep davaKonusu alanındadır.
export type KonuTuru = { ad: string; oneriler: string[] };

export function konuTuru(tur: string): KonuTuru {
  if (tur === "Ceza" || tur === "Soruşturma" || tur === "CMK") {
    return { ad: "Suç tipi", oneriler: ["Dolandırıcılık", "Kasten yaralama", "Hakaret", "Tehdit", "Hırsızlık", "Karşılıksız çek"] };
  }
  if (tur === "Hukuk") {
    return { ad: "Mahkemeden istenen", oneriler: ["Tahliye", "İtirazın iptali", "Menfi tespit", "Tasarrufun iptali", "İstirdat", "İşçilik alacağı", "Kira tespit"] };
  }
  if (tur === "İdari") {
    return { ad: "Dava konusu işlem", oneriler: ["İdari para cezasının iptali", "Yıkım kararının iptali", "Vergi ziyaı cezasının iptali", "Atama işleminin iptali"] };
  }
  if (tur === "İcra") {
    return { ad: "Takip konusu", oneriler: ["Çek takibi", "Senet takibi", "İlamlı icra", "İlamsız icra", "Kira alacağı takibi"] };
  }
  return { ad: "Davanın konusu", oneriler: [] };
}
