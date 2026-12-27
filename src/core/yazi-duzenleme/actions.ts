"use server";

import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { etiketleriGetir } from "@/core/arayuz-etiketi/queries";

// Geliştirici modu için: giriş yapan yönetici mi ve şu an kayıtlı arayüz yazıları (anahtar -> metin).
// Yazıları kaydetmek için mevcut etiketleriKaydet kullanılır (yalnız yönetici, boş = ilk hâline dön).
export async function yaziDurumu(): Promise<{ yonetici: boolean; etiketler: Record<string, string> }> {
  const kullanici = await mevcutKullanici();
  const etiketler = await etiketleriGetir();
  return { yonetici: !!kullanici && silebilirMi(kullanici.rol), etiketler };
}
