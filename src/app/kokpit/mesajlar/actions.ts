"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { pushGonder } from "@/core/bildirim/push";

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

// Mesajlar yalniz gonderen ve alici arasindadir; her sorgu kullaniciyi taraf olarak suzer.
export async function mesajGonder(aliciId: string, metin: string): Promise<{ hata?: string }> {
  const k = await girisli();
  const m = metin.trim().slice(0, 2000);
  if (!m) return { hata: "Mesaj boş olamaz." };
  if (aliciId === k.kullaniciId) return { hata: "Kendinize mesaj gönderemezsiniz." };
  const alici = await prisma.kullanici.findFirst({ where: { id: aliciId, aktifMi: true }, select: { id: true } });
  if (!alici) return { hata: "Alıcı bulunamadı." };
  await prisma.direktMesaj.create({ data: { gonderenId: k.kullaniciId, aliciId, metin: m } });
  await pushGonder([aliciId], { baslik: k.adSoyad, metin: m.slice(0, 120), url: `/kokpit/mesajlar?kisi=${k.kullaniciId}`, etiket: `mesaj-${k.kullaniciId}` });
  revalidatePath("/kokpit/mesajlar");
  return {};
}

// Karsi tarafin bana yazdigi okunmamis mesajlari okundu yapar.
export async function okunduIsaretle(digerId: string) {
  const k = await girisli();
  await prisma.direktMesaj.updateMany({ where: { gonderenId: digerId, aliciId: k.kullaniciId, okunduTarihi: null }, data: { okunduTarihi: new Date() } });
  revalidatePath("/kokpit/mesajlar");
}

// Duzeltme: yalniz gonderen. Eski metin silinmez, izinde saklanir; karsi taraf "duzeltildi" gorur.
export async function mesajDuzelt(mesajId: string, metin: string): Promise<{ hata?: string }> {
  const k = await girisli();
  const m = metin.trim().slice(0, 2000);
  if (!m) return { hata: "Mesaj boş olamaz; vazgeçmek için “Geri çek”i kullanın." };
  const x = await prisma.direktMesaj.findUnique({ where: { id: mesajId } });
  if (!x || x.gonderenId !== k.kullaniciId) return { hata: "Bu mesajı yalnızca gönderen düzeltebilir." };
  if (m === x.metin) return {};
  const iz = Array.isArray(x.eskiMetinler) ? x.eskiMetinler : [];
  await prisma.direktMesaj.update({
    where: { id: mesajId },
    data: { metin: m, duzenlendi: new Date(), eskiMetinler: [...iz, { t: new Date().toISOString(), kim: k.adSoyad, metin: x.metin }] as never },
  });
  revalidatePath("/kokpit/mesajlar");
  return {};
}

// Geri cekme (silme yerine): metin karsi tarafa gizlenir, kayit durur; gonderen geri alabilir.
export async function mesajGeriCek(mesajId: string, geriAl = false): Promise<{ hata?: string }> {
  const k = await girisli();
  const x = await prisma.direktMesaj.findUnique({ where: { id: mesajId }, select: { gonderenId: true } });
  if (!x || x.gonderenId !== k.kullaniciId) return { hata: "Bu mesajı yalnızca gönderen geri çekebilir." };
  await prisma.direktMesaj.update({ where: { id: mesajId }, data: { geriCekildi: geriAl ? null : new Date() } });
  revalidatePath("/kokpit/mesajlar");
  return {};
}

// Mesaji goreve cevirir: o an yapilamayan is unutulmasin. Gorev, mesaji ALAN kisiye (sen) atanir;
// gorev tamamlaninca mesajda "tamamlandı" gorunur (durum Is kaydindan okunur).
export async function mesajiGoreveCevir(mesajId: string): Promise<{ hata?: string; isId?: string }> {
  const k = await girisli();
  const x = await prisma.direktMesaj.findUnique({ where: { id: mesajId } });
  if (!x || (x.gonderenId !== k.kullaniciId && x.aliciId !== k.kullaniciId)) return { hata: "Mesaj bulunamadı." };
  if (x.geriCekildi) return { hata: "Geri çekilmiş mesaj göreve çevrilemez." };
  if (x.gorevId) return { isId: x.gorevId };
  const is = await prisma.is.create({
    data: {
      baslik: x.metin.replace(/\s+/g, " ").slice(0, 120),
      aciklama: x.metin.length > 120 ? x.metin : null,
      sorumluId: k.kullaniciId,
      olusturanId: k.kullaniciId,
      kaynak: `mesaj:${x.id}`,
    },
  });
  await prisma.direktMesaj.update({ where: { id: mesajId }, data: { gorevId: is.id } });
  revalidatePath("/kokpit/mesajlar");
  revalidatePath("/kokpit/isler");
  return { isId: is.id };
}
