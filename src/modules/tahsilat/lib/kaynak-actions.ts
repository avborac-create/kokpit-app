"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { kaynagiEsitle, sheetKimligi } from "./esitle";

type Sonuc = { hata?: string; mesaj?: string };
// Tablo, Nakit Kasa ve Müvekkil Nakit Akışı aynı satırları okur.
const yenile = () => revalidatePath("/kokpit/finans", "layout");
const ESKIME_MS = 30 * 60 * 1000;
const hataMetni = (e: unknown) => (e instanceof Error ? e.message : "İşlem yapılamadı.");

async function yetkili() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  if (!(await ekonomiDuzenleyebilirMi())) throw new Error("Bu işlem yalnız finans yetkilisi ve yöneticiye açık.");
  return k;
}
const ozet = (r: { degisen: number; satir: number }) => (r.degisen > 0 ? `${r.degisen} sayfa güncellendi (listede ${r.satir} satır var).` : "Liste zaten güncel.");

export async function kaynakEkle(fd: FormData): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const sheetId = sheetKimligi(String(fd.get("baglanti") ?? ""));
    if (!sheetId) throw new Error("Google Sheets bağlantısını yapıştırın (https://docs.google.com/spreadsheets/d/… ile başlar).");
    const tur = fd.get("tur") === "SIGORTA" ? "SIGORTA" : "LISTE";
    if (await prisma.tahsilatKaynagi.findUnique({ where: { sheetId } })) throw new Error("Bu liste zaten bağlı.");
    const kaynak = await prisma.tahsilatKaynagi.create({
      data: { sheetId, tur, ad: tur === "SIGORTA" ? "Sigorta tahsilat listesi" : "Tahsilat listesi", ekleyenAdi: k.adSoyad },
    });
    try {
      const r = await kaynagiEsitle(kaynak);
      yenile();
      return { mesaj: `Liste bağlandı, ${r.satir} satır aktarıldı.${r.atlanan.length > 0 ? ` Alınmayan sayfalar: ${r.atlanan.join(", ")}.` : ""}` };
    } catch (e) {
      // Hiç satır alınamadıysa yarım bir bağlantı bırakılmaz.
      if ((await prisma.tahsilatTabloSatiri.count({ where: { kaynakId: kaynak.id } })) === 0) await prisma.tahsilatKaynagi.delete({ where: { id: kaynak.id } });
      throw e;
    }
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

export async function kaynakEsitle(id: string, zorla = false): Promise<Sonuc> {
  try {
    await yetkili();
    const k = await prisma.tahsilatKaynagi.findUnique({ where: { id } });
    if (!k) throw new Error("Liste bulunamadı.");
    if (!k.aktif) throw new Error("Bu listenin eşitlemesi durdurulmuş.");
    const r = await kaynagiEsitle(k, zorla === true);
    yenile();
    return { mesaj: `${k.ad}: ${ozet(r)}` };
  } catch (e) {
    yenile();
    return { hata: hataMetni(e) };
  }
}

// Ekran açılınca, son eşitleme yarım saatten eskiyse arka planda çağrılır. Ekranı görebilen herkes tetikleyebilir.
export async function bayatlariEsitle(): Promise<{ degisti: boolean }> {
  if (!(await mevcutKullanici()) || !(await modulErisimiVarMi("finans"))) return { degisti: false };
  const sinir = new Date(Date.now() - ESKIME_MS);
  const kaynaklar = await prisma.tahsilatKaynagi.findMany({ where: { aktif: true, OR: [{ sonEsitleme: null }, { sonEsitleme: { lt: sinir } }] } });
  let degisti = false;
  for (const k of kaynaklar) {
    try {
      degisti = (await kaynagiEsitle(k)).degisen > 0 || degisti;
    } catch {
      // Hata kaynağın üzerinde saklanır ve ekranda görünür.
      degisti = true;
    }
  }
  if (kaynaklar.length > 0) yenile();
  return { degisti };
}

export async function esitlemeDurumu(id: string, aktif: boolean): Promise<Sonuc> {
  try {
    await yetkili();
    await prisma.tahsilatKaynagi.update({ where: { id }, data: { aktif: aktif === true } });
    yenile();
    return { mesaj: aktif ? "Eşitleme yeniden açıldı." : "Eşitleme durduruldu. Aktarılan satırlar Kokpit'te kalır." };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Yanlış liste bağlandıysa: Kokpit'teki kopya silinir, Google Sheets'teki asıl listeye dokunulmaz.
export async function kaynakKaldir(id: string): Promise<Sonuc> {
  try {
    await yetkili();
    await prisma.tahsilatKaynagi.delete({ where: { id } });
    yenile();
    return { mesaj: "Liste ve aktarılan satırları kaldırıldı. Google Sheets'teki liste duruyor." };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}
