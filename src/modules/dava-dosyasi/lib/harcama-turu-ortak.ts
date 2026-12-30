// Tarayıcıya da girebilen (veritabanına dokunmayan) harcama türü yardımcıları.
// "Elle gir" ve "Açıklama yok" seçenekleri listede kayıtlı değildir: tür "Diğer"e bağlanır, ad turElle'de tutulur.
export const TUR_ELLE = "__elle";
export const TUR_YOK = "__yok";
export const YOK_ADI = "Açıklama yok";

// Alt tip seçilmişse "Ana Tip › Alt Tip" (ust ilişkisi yüklüyse); eski tek kademeli kayıtlar aynen kalır.
export const turAdi = (m: { turElle?: string | null; tur: { etiket: string; ust?: { etiket: string } | null } }) =>
  m.turElle || (m.tur.ust ? `${m.tur.ust.etiket} › ${m.tur.etiket}` : m.tur.etiket);
