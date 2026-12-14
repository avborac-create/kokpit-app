"use server";

import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import type { EvrakKaydi } from "@/modules/cmk-dosyalari/components/evrak-paneli";

export type DurusmaEvrakVerisi = {
  hedef: "cmk" | "dava";
  baslik: string;
  evraklar: EvrakKaydi[];
  sonEklenenId: string | null;
};

// Takvimdeki duruşma satırından açılan çekmece için: dosyanın evrakları (avukata özel evraklar yalnız sahibine).
export async function durusmaEvraklariGetir(dosyaId: string): Promise<DurusmaEvrakVerisi | { hata: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !(await modulErisimiVarMi("avukat"))) return { hata: "Evrakları görmek için yetkiniz yok." };
  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id: dosyaId },
    select: { birimAdi: true, dosyaNo: true, tur: { select: { kod: true } } },
  });
  if (!dosya) return { hata: "Dosya bulunamadı." };
  const evraklar = await prisma.cMKEvrak.findMany({
    where: { davaDosyasiId: dosyaId, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: kullanici.kullaniciId }] },
    select: { id: true, ad: true, klasor: true, evrakTarihi: true, mimeTipi: true, boyutBayt: true, onizlemeTuru: true, ozelKullaniciId: true, createdAt: true },
  });
  // "Son eklenen": sisteme en son yüklenen (özel olmayan) evrak.
  const son = evraklar.filter((e) => e.ozelKullaniciId === null).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  return {
    hedef: dosya.tur?.kod === "cmk_dosyasi" ? "cmk" : "dava",
    baslik: [dosya.birimAdi, dosya.dosyaNo].filter(Boolean).join(" · ") || "Dosya",
    sonEklenenId: son?.id ?? null,
    evraklar: evraklar.map(({ ozelKullaniciId, createdAt, ...e }) => {
      void createdAt;
      return {
        ...e,
        ozel: ozelKullaniciId !== null,
        evrakTarihi: e.evrakTarihi ? e.evrakTarihi.toISOString().slice(0, 10) : null,
        onizlemeTuru: e.onizlemeTuru as EvrakKaydi["onizlemeTuru"],
      };
    }),
  };
}
