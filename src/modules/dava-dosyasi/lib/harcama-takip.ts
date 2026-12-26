import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

// Harcama takibi ortak yardımcıları: iz satırı, "karşı taraftan alınabilir mi" değeri ve bağlı görevler.
export const KARSI_TAHSIL = ["HAYIR", "EVET", "BELIRSIZ"] as const;

export function karsiTahsilAl(formData: FormData): string | null {
  if (String(formData.get("yansitmaHedefi") ?? "") === "BORCLU") return "EVET";
  const v = String(formData.get("karsiTahsil") ?? "");
  return (KARSI_TAHSIL as readonly string[]).includes(v) ? v : null;
}

export function izSatiri(kim: string, ne: string) {
  return `${new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })} · ${kim} · ${ne}`;
}

const karsiKaynak = (id: string) => `masrafkarsi:${id}`;
const dekontKaynak = (id: string) => `masrafdekont:${id}`;

async function gorevKapat(kaynak: string) {
  await prisma.is.updateMany({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date() } });
}

async function gorevAc(masrafId: string, kaynak: string, baslik: string, aciklama: string) {
  if (await prisma.is.findFirst({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, select: { id: true } })) return;
  const [k, m] = await Promise.all([
    mevcutKullanici(),
    prisma.dosyaMasrafi.findUnique({ where: { id: masrafId }, select: { dosyaId: true, aciklama: true } }),
  ]);
  if (!k || !m) return;
  await prisma.is.create({
    data: { tur: "PARCA", baslik: `${baslik}: ${m.aciklama}`.slice(0, 180), aciklama, kaynak, dosyaId: m.dosyaId, sorumluId: k.kullaniciId, olusturanId: k.kullaniciId },
  });
}

export async function karsiKararGoreviniEsitle(masrafId: string) {
  const m = await prisma.dosyaMasrafi.findUnique({ where: { id: masrafId }, select: { karsiTahsil: true } });
  if (m?.karsiTahsil === "BELIRSIZ") {
    await gorevAc(masrafId, karsiKaynak(masrafId), "Karşı taraftan istenecek mi, karar verin", "Dosyanın Harcamalar sekmesinde seçim yapılınca bu görev kendiliğinden kapanır.");
  } else await gorevKapat(karsiKaynak(masrafId));
}

export async function dekontGoreviniEsitle(masrafId: string) {
  const m = await prisma.dosyaMasrafi.findUnique({ where: { id: masrafId }, select: { dekontBekleniyor: true } });
  if (m?.dekontBekleniyor) {
    await gorevAc(masrafId, dekontKaynak(masrafId), "Dekont bekleniyor", "Dekontu dosyanın Harcamalar sekmesine ekleyip harcamada \"Dekont geldi\" deyin; görev kapanır.");
  } else await gorevKapat(dekontKaynak(masrafId));
}

export async function harcamaGorevleriniKapat(masrafId: string) {
  await gorevKapat(karsiKaynak(masrafId));
  await gorevKapat(dekontKaynak(masrafId));
}
