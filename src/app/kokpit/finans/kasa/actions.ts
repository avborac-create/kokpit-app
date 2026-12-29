"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { kasaOzeti } from "./kasa-veri";

type Sonuc = { hata?: string; mesaj?: string };

async function yetkili() {
  const k = await mevcutKullanici();
  if (!k || !silebilirMi(k.rol)) throw new Error("Bu işlem için yetkiniz yok.");
  return k;
}
const yenile = () => revalidatePath("/kokpit/finans", "layout");
const sayi = (v: unknown) => Math.round(Number(String(v ?? "").replace(",", ".") || NaN) * 100) / 100;
const izEkle = (gecmis: Prisma.JsonValue, kim: string, ne: string) =>
  [...(Array.isArray(gecmis) ? gecmis : []), { t: new Date().toISOString(), kim, ne }] as Prisma.InputJsonValue;
const ozet = (h: { tarih: Date; tutar: Prisma.Decimal; aciklama: string | null }) =>
  `${h.tarih.toISOString().slice(0, 10).split("-").reverse().join(".")}, ${Number(h.tutar).toLocaleString("tr-TR")} TL${h.aciklama ? `, ${h.aciklama}` : ""}`;

function gunAl(v: unknown): Date {
  const t = String(v ?? "");
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(t))) throw new Error("Tarih yazın.");
  if (Date.parse(t) > Date.now() + 86400000) throw new Error("Tarih ileri bir gün olamaz.");
  return new Date(t);
}

async function hareketiHazirla(fd: FormData) {
  const kod = await prisma.kasaKodu.findUnique({ where: { id: String(fd.get("kodId") ?? "") } });
  if (!kod) throw new Error("Ne için olduğunu seçin.");
  const personelId = String(fd.get("personelId") ?? "") || null;
  if (kod.personelMi && !personelId) throw new Error("Personeli seçin.");
  const tutar = sayi(fd.get("tutar"));
  if (!Number.isFinite(tutar) || tutar <= 0) throw new Error("Tutar sıfırdan büyük olmalıdır.");
  return {
    kodId: kod.id,
    yon: kod.yon,
    tarih: gunAl(fd.get("tarih")),
    tutar,
    aciklama: String(fd.get("aciklama") ?? "").trim().slice(0, 1000) || null,
    belge: String(fd.get("belge") ?? "").trim().slice(0, 100) || null,
    personelId: kod.personelMi ? personelId : null,
  };
}

// Kasa eksiye düşüyorsa kayıt engellenmez (unutulan bir giriş olabilir), kullanıcı uyarılır.
async function sonucMesaji(mesaj: string): Promise<Sonuc> {
  yenile();
  const { bakiye } = await kasaOzeti();
  return { mesaj: bakiye < -0.001 ? `${mesaj} Kasa ${bakiye.toLocaleString("tr-TR")} TL görünüyor: girilmemiş bir nakit girişi olabilir ya da kasayı sayın.` : mesaj };
}

export async function kasaHareketiEkle(fd: FormData): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const veri = await hareketiHazirla(fd);
    await prisma.kasaHareketi.create({ data: { ...veri, olusturanId: k.kullaniciId, gecmis: izEkle([], k.adSoyad, "Eklendi") } });
    return await sonucMesaji("Kaydedildi.");
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

export async function kasaHareketiGuncelle(id: string, fd: FormData): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const veri = await hareketiHazirla(fd);
    const eski = await prisma.kasaHareketi.findUnique({ where: { id } });
    if (!eski || eski.iptalZamani) throw new Error("Kayıt bulunamadı.");
    await prisma.kasaHareketi.update({ where: { id }, data: { ...veri, gecmis: izEkle(eski.gecmis, k.adSoyad, `Düzeltildi. Önceki: ${ozet(eski)}`) } });
    return await sonucMesaji("Düzeltildi.");
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

// Silinen hareket "Silinenler" bölümünde kalır ve geri getirilebilir.
export async function kasaHareketiIptal(id: string, iptal: boolean): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const h = await prisma.kasaHareketi.findUnique({ where: { id } });
    if (!h) throw new Error("Kayıt bulunamadı.");
    await prisma.kasaHareketi.update({ where: { id }, data: { iptalZamani: iptal ? new Date() : null, gecmis: izEkle(h.gecmis, k.adSoyad, iptal ? "Silindi" : "Geri getirildi") } });
    return await sonucMesaji(iptal ? "Silindi. Aşağıdaki Silinenler bölümünden geri getirebilirsiniz." : "Geri getirildi.");
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Yapılamadı." };
  }
}

export async function kasaSayimiEkle(fd: FormData): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const tarih = gunAl(fd.get("tarih"));
    const sayilan = sayi(fd.get("sayilan"));
    if (!Number.isFinite(sayilan) || sayilan < 0) throw new Error("Sayılan tutarı yazın.");
    const { bakiye } = await kasaOzeti();
    await prisma.kasaSayimi.create({
      data: { tarih, sayilan, beklenen: bakiye, fark: Math.round((sayilan - bakiye) * 100) / 100, aciklama: String(fd.get("aciklama") ?? "").trim() || null, olusturanId: k.kullaniciId },
    });
    yenile();
    return { mesaj: "Sayım kaydedildi; bakiye buradan yürüyecek." };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

export async function kasaSayimiIptal(id: string, iptal: boolean): Promise<Sonuc> {
  try {
    const k = await yetkili();
    await prisma.kasaSayimi.update({ where: { id }, data: { iptalZamani: iptal ? new Date() : null, iptalEden: iptal ? k.adSoyad : null } });
    return await sonucMesaji(iptal ? "Sayım geri alındı; bakiye önceki sayımdan yürüyor." : "Sayım yeniden geçerli.");
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Yapılamadı." };
  }
}
