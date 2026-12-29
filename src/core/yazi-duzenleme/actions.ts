"use server";

import { gercekKullanici } from "@/core/auth/mevcut-kullanici";
import { yetkiliGonderenMi } from "@/core/oneri/gelistirme-koprusu";
import { etiketleriGetir } from "@/core/arayuz-etiketi/queries";

// Geliştirici modu için: giriş yapan kişi bu moda yetkili mi ve şu an kayıtlı arayüz yazıları (anahtar -> metin).
// Yetki: yönetici hesabı ya da kullanıcının kendi hesapları (OZEL_HESAP_EPOSTALARI) - "Öneri Yolla" ile aynı kural.
// "Kullanıcı gözüyle çalış" açıkken de gerçek kişiye bakılır.
export async function yaziDurumu(): Promise<{ yetkili: boolean; etiketler: Record<string, string> }> {
  const kisi = await gercekKullanici();
  const etiketler = await etiketleriGetir();
  return { yetkili: !!kisi && yetkiliGonderenMi(kisi.rol, kisi.eposta), etiketler };
}
