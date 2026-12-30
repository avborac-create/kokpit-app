import { prisma } from "@/core/db/prisma";

import { TUR_ELLE, TUR_YOK, YOK_ADI } from "./harcama-turu-ortak";

export { TUR_ELLE, TUR_YOK, YOK_ADI, turAdi } from "./harcama-turu-ortak";

export async function turAl(formData: FormData): Promise<{ turId: string; turElle: string | null }> {
  const secim = String(formData.get("turId") ?? "");
  if (secim !== TUR_ELLE && secim !== TUR_YOK) return { turId: secim, turElle: null };
  const ad = secim === TUR_YOK ? YOK_ADI : String(formData.get("turElle") ?? "").trim().slice(0, 80);
  if (!ad) throw new Error("Türü elle yazın.");
  const diger = await prisma.secenekDegeri.findFirst({ where: { kod: "diger", liste: { anahtar: "masraf_turu" } }, select: { id: true } });
  if (!diger) throw new Error("Masraf türü listesinde temel tür bulunamadı.");
  return { turId: diger.id, turElle: ad };
}
