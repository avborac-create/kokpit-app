"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { adindanTarihBul, evrakHazirla, gorunenAdUret } from "@/modules/cmk-dosyalari/lib/evrak-hazirla";

async function oturumSart() {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Oturum bulunamadı.");
  return kullanici;
}

// "Avukata ozel" evraka yalniz sahibi dokunabilir.
async function evrakErisimiKontrolEt(evrakId: string, kullaniciId: string) {
  const evrak = await prisma.cMKEvrak.findUnique({ where: { id: evrakId }, select: { ozelKullaniciId: true } });
  if (!evrak || (evrak.ozelKullaniciId && evrak.ozelKullaniciId !== kullaniciId)) {
    throw new Error("Bu evrak bulunamadı.");
  }
}

export type EvrakHedefi = "cmk" | "dava";
const sayfaYolu = (hedef: EvrakHedefi, id: string) =>
  // CMK dosyalari da artik dava dosyasi kartinin "Evraklar" sekmesinde; "cmk" hedefi eski cagrilar icin ayni yere gider.
  hedef === "dava" || hedef === "cmk" ? `/kokpit/dava-dosyalari/${id}?sekme=evrak` : `/kokpit/dava-dosyalari/${id}`;

const IZIN_VERILEN_BOYUT = 4 * 1024 * 1024;

// Bir ya da birden fazla evraki yukler. Tarih bos birakilirsa dosya adindan
// (ör. ..._16_10_2025) yakalanmaya calisilir.
export async function evrakYukle(cmkDosyasiId: string, formData: FormData, hedef: EvrakHedefi = "cmk") {
  const kullanici = await oturumSart();
  const ozel = String(formData.get("ozel") ?? "") === "1";
  const klasor = String(formData.get("klasor") ?? "").trim() || "Diğer";
  const tarihMetni = String(formData.get("evrakTarihi") ?? "").trim();
  const dosyalar = formData.getAll("dosya").filter((d): d is File => d instanceof File && d.size > 0);
  if (dosyalar.length === 0) throw new Error("Bir dosya seçin.");
  const eklenen: string[] = [];

  for (const dosya of dosyalar) {
    if (dosya.size > IZIN_VERILEN_BOYUT) {
      throw new Error(`${dosya.name} 4 MB'tan büyük; daha küçük bir dosya yükleyin.`);
    }
    const icerik = Buffer.from(await dosya.arrayBuffer());
    const hazir = await evrakHazirla(dosya.name, icerik, dosya.type);
    const tarih = tarihMetni ? new Date(`${tarihMetni}T12:00:00Z`) : adindanTarihBul(dosya.name);
    const evrak = await prisma.cMKEvrak.create({
      data: {
        davaDosyasiId: cmkDosyasiId,
        ozelKullaniciId: ozel ? kullanici.kullaniciId : null,
        klasor,
        ad: gorunenAdUret(dosya.name),
        evrakTarihi: tarih,
        mimeTipi: hazir.mimeTipi,
        boyutBayt: dosya.size,
        onizlemeTuru: hazir.onizlemeTuru,
        icerik: {
          create: {
            orijinalAd: dosya.name,
            orijinal: new Uint8Array(icerik),
            onizleme: hazir.onizleme ? new Uint8Array(hazir.onizleme) : null,
            onizlemeMime: hazir.onizlemeMime,
            metin: hazir.metin,
          },
        },
      },
    });
    eklenen.push(evrak.id);
  }
  revalidatePath(sayfaYolu(hedef, cmkDosyasiId));
  return eklenen;
}

export async function evrakGuncelle(cmkDosyasiId: string, evrakId: string, formData: FormData, hedef: EvrakHedefi = "cmk") {
  const kullanici = await oturumSart();
  await evrakErisimiKontrolEt(evrakId, kullanici.kullaniciId);
  const ad = String(formData.get("ad") ?? "").trim();
  const klasor = String(formData.get("klasor") ?? "").trim();
  const tarihMetni = String(formData.get("evrakTarihi") ?? "").trim();
  if (!ad || !klasor) throw new Error("Ad ve klasör boş olamaz.");
  await prisma.cMKEvrak.update({
    where: { id: evrakId },
    data: { ad, klasor, evrakTarihi: tarihMetni ? new Date(`${tarihMetni}T12:00:00Z`) : null },
  });
  revalidatePath(sayfaYolu(hedef, cmkDosyasiId));
}

export async function evrakSil(cmkDosyasiId: string, evrakId: string, hedef: EvrakHedefi = "cmk") {
  const kullanici = await oturumSart();
  await evrakErisimiKontrolEt(evrakId, kullanici.kullaniciId);
  await prisma.cMKEvrak.delete({ where: { id: evrakId } });
  revalidatePath(sayfaYolu(hedef, cmkDosyasiId));
}
