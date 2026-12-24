// Sunucu sayfaları da çağırdığı için "use client" dosyasında durmamalı.
export type ReceteMadde = { id: string; ustId: string | null; metin: string; tamam: boolean; uygulanmaz: boolean; not: string; iz: string };
export type ReceteVerisi = { id: string; ad: string; sablonMu: boolean; arsivde: boolean; maddeler: ReceteMadde[] };

// Sayim: "uygulanmaz" maddeler paydadan dusulur.
export function receteIlerleme(maddeler: ReceteMadde[]) {
  const sayilacak = maddeler.filter((m) => !m.uygulanmaz);
  return { tamam: sayilacak.filter((m) => m.tamam).length, toplam: sayilacak.length };
}
