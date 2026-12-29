import { prisma } from "@/core/db/prisma";

// "Elle gir" ve "Açıklama yok" seçenekleri listede kayıtlı değildir: tür "Diğer"e bağlanır, ad turElle'de tutulur.
export const TUR_ELLE = "__elle";
export const TUR_YOK = "__yok";
export const YOK_ADI = "Açıklama yok";

// Alt tip seçilmişse "Ana Tip › Alt Tip" (ust ilişkisi yüklüyse); eski tek kademeli kayıtlar aynen kalır.
export const turAdi = (m: { turElle?: string | null; tur: { etiket: string; ust?: { etiket: string } | null } }) =>
  m.turElle || (m.tur.ust ? `${m.tur.ust.etiket} › ${m.tur.etiket}` : m.tur.etiket);

export async function turAl(formData: FormData): Promise<{ turId: string; turElle: string | null }> {
  const secim = String(formData.get("turId") ?? "");
  if (secim !== TUR_ELLE && secim !== TUR_YOK) return { turId: secim, turElle: null };
  const ad = secim === TUR_YOK ? YOK_ADI : String(formData.get("turElle") ?? "").trim().slice(0, 80);
  if (!ad) throw new Error("Türü elle yazın.");
  const diger = await prisma.secenekDegeri.findFirst({ where: { kod: "diger", liste: { anahtar: "masraf_turu" } }, select: { id: true } });
  if (!diger) throw new Error("Masraf türü listesinde temel tür bulunamadı.");
  return { turId: diger.id, turElle: ad };
}
