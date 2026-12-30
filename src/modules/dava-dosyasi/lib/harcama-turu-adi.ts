// İstemci bileşenleri de kullanır: veritabanı içe aktarımı eklemeyin.
// Alt tip seçilmişse "Ana Tip › Alt Tip" (ust ilişkisi yüklüyse); eski tek kademeli kayıtlar aynen kalır.
export const turAdi = (m: { turElle?: string | null; tur: { etiket: string; ust?: { etiket: string } | null } }) =>
  m.turElle || (m.tur.ust ? `${m.tur.ust.etiket} › ${m.tur.etiket}` : m.tur.etiket);
