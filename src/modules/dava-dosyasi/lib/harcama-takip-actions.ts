"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { talepOlustur } from "@/modules/odeme-talebi/lib/actions";
import { talepNo } from "@/modules/odeme-talebi/lib/ortak";
import { turAdi } from "./harcama-turu";
import { dekontGoreviniEsitle, izSatiri, KARSI_TAHSIL, karsiKararGoreviniEsitle } from "./harcama-takip";

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Bu işlem için oturum açmalısınız.");
  return k;
}

function yenile(dosyaId: string) {
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

async function yaz(id: string, dosyaId: string, ne: string, data: Prisma.DosyaMasrafiUpdateInput) {
  const k = await girisli();
  await prisma.dosyaMasrafi.update({ where: { id, dosyaId }, data: { ...data, izler: { push: izSatiri(k.adSoyad, ne) } } });
  yenile(dosyaId);
}

export async function karsiTahsilDegistir(id: string, dosyaId: string, deger: string) {
  if (!(KARSI_TAHSIL as readonly string[]).includes(deger)) throw new Error("Geçerli bir seçim yapın.");
  const etiket = deger === "EVET" ? "karşı taraftan istenecek" : deger === "HAYIR" ? "karşı taraftan istenmeyecek" : "karar bekliyor";
  await yaz(id, dosyaId, etiket, { karsiTahsil: deger, ...(deger === "EVET" ? {} : { karsiTahsilTarihi: null }) });
  await karsiKararGoreviniEsitle(id);
}

export async function karsiTahsilEdildi(id: string, dosyaId: string, tahsil: boolean) {
  await yaz(id, dosyaId, tahsil ? "Karşı taraftan tahsil edildi" : "Tahsil işareti geri alındı", { karsiTahsilTarihi: tahsil ? new Date() : null });
}

// Talep dışı yoldan (telefon, mesaj…) zaten istendiyse.
export async function istendiIsaretle(id: string, dosyaId: string, formData: FormData) {
  const tarih = String(formData.get("tarih") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) throw new Error("İstenme tarihini seçin.");
  const not = String(formData.get("not") ?? "").trim().slice(0, 200) || null;
  await yaz(id, dosyaId, "Müvekkilden istendi olarak işaretlendi", { istenmeTarihi: new Date(`${tarih}T12:00:00`), istenmeNotu: not });
}

export async function istenmeGeriAl(id: string, dosyaId: string) {
  await yaz(id, dosyaId, "İstendi işareti kaldırıldı", { istenmeTarihi: null, istenmeNotu: null, odemeTalebiId: null });
}

export async function dekontGeldi(id: string, dosyaId: string, geldi: boolean) {
  await yaz(id, dosyaId, geldi ? "Dekont geldi" : "Dekont bekleniyor", { dekontBekleniyor: !geldi });
  await dekontGoreviniEsitle(id);
}

// Harcamadan taslak Ödeme Talebi açar; kullanıcı talep sayfasında düzeltip gönderir. Cari kayda yazmaz.
export async function harcamadanOdemeTalebi(id: string, dosyaId: string) {
  const k = await girisli();
  const m = await prisma.dosyaMasrafi.findUnique({
    where: { id, dosyaId },
    include: {
      tur: true,
      durum: true,
      dosya: { include: { tur: true, muvekkiller: true, karsiTaraflar: { include: { karsiTaraf: true } } } },
    },
  });
  if (!m || m.durum?.kod === "iptal_edildi") throw new Error("Harcama bulunamadı.");
  if (m.yansitmaHedefi !== "MUVEKKIL") throw new Error("Yalnız müvekkile yansıyan harcama istenebilir.");
  if (m.odemeTalebiId) {
    const eski = await prisma.odemeTalebi.findUnique({ where: { id: m.odemeTalebiId }, select: { durum: true } });
    if (eski && eski.durum !== "IPTAL") redirect(`/kokpit/odeme-talebi/${m.odemeTalebiId}`);
  }
  const musteriId = m.dosya.muvekkiller[0]?.musteriId;
  if (!musteriId) throw new Error("Dosyada müvekkil yok.");
  const talepId = await talepOlustur({
    musteriId,
    talepTarihi: new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }),
    karsiTaraf: m.dosya.karsiTaraflar.map((x) => x.karsiTaraf.ad).join(", "),
    konu: m.dosya.konu ?? "",
    hesapMetni: "",
    kalemler: [{ dosyaTuru: m.dosya.tur?.etiket ?? "Dava", masrafCesidi: turAdi(m), dosyaNo: m.dosya.dosyaNo ?? "", iadeVar: false, tutar: Number(m.tutar) }],
  });
  const t = await prisma.odemeTalebi.findUniqueOrThrow({ where: { id: talepId }, select: { no: true, talepTarihi: true } });
  await prisma.dosyaMasrafi.update({
    where: { id },
    data: { odemeTalebiId: talepId, istenmeTarihi: null, istenmeNotu: null, izler: { push: izSatiri(k.adSoyad, `Ödeme talebi açıldı (${talepNo(t.no, t.talepTarihi)})`) } },
  });
  yenile(dosyaId);
  redirect(`/kokpit/odeme-talebi/${talepId}`);
}
