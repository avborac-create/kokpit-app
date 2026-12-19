// Müvekkil adının sonuna parantez içinde yazılmış sıfat/yaş bilgisini ("Ad Soyad (Mağdur, 12 Yaş)")
// listede ayrı göstermek için ayıklar. KAYITLI VERİYE DOKUNMAZ: yalnızca görünümde ayırır;
// kayıttaki ad olduğu gibi kalır (arama, evrak, düzenleme formu eskisi gibi çalışır).
// Yalnızca bilinen sıfat/yaş sözcükleri geçen parantez ayıklanır; şirket unvanındaki "(…)" korunur.
const SIFAT_PARANTEZI = /\s*\(([^()]*(?:mağdur|müşteki|sanık|şüpheli|katılan|müdahil|çocuk|suça sürüklenen|yaş|küçük|vasi|veli)[^()]*)\)\s*$/i;

export function muvekkilAdiniAyir(ad: string): { ad: string; sifat: string | null } {
  const e = ad.match(SIFAT_PARANTEZI);
  if (!e) return { ad, sifat: null };
  const sifat = e[1].trim().replace(/^./, (c) => c.toLocaleUpperCase("tr-TR"));
  return { ad: ad.slice(0, e.index).trim(), sifat: sifat || null };
}
