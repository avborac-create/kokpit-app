"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { menuDuzeniniTemizle } from "./kisisel-duzen";

const VARSAYILAN = "VARSAYILAN";

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function duzenMetni(girdi: unknown): string {
  const temiz = menuDuzeniniTemizle(girdi);
  if (!temiz) throw new Error("Menü düzeni okunamadı; kayıt yapılmadı.");
  return JSON.stringify(temiz);
}

// Kişisel düzen: yalnız giriş yapan kullanıcının kendi satırı.
export async function kisiselMenuDuzeniKaydet(girdi: unknown) {
  const k = await girisli();
  const duzen = duzenMetni(girdi);
  const anahtar = `K:${k.kullaniciId}`;
  await prisma.menuKisiselDuzen.upsert({
    where: { anahtar },
    create: { anahtar, duzen, guncelleyenId: k.kullaniciId },
    update: { duzen, guncelleyenId: k.kullaniciId },
  });
  revalidatePath("/kokpit", "layout");
}

// Kişisel düzeni siler: kullanıcı yönetici varsayılanına döner (geri alınabilir: yeniden düzenlenir).
export async function kisiselMenuDuzeniniSifirla() {
  const k = await girisli();
  await prisma.menuKisiselDuzen.deleteMany({ where: { anahtar: `K:${k.kullaniciId}` } });
  revalidatePath("/kokpit", "layout");
}

// Yönetici: herkes için standart düzen (kişisel düzeni olmayanlara uygulanır).
export async function varsayilanMenuDuzeniKaydet(girdi: unknown) {
  const k = await girisli();
  if (!silebilirMi(k.rol)) throw new Error("Varsayılan menü düzenini yalnızca yönetici atayabilir.");
  const duzen = duzenMetni(girdi);
  await prisma.menuKisiselDuzen.upsert({
    where: { anahtar: VARSAYILAN },
    create: { anahtar: VARSAYILAN, duzen, guncelleyenId: k.kullaniciId },
    update: { duzen, guncelleyenId: k.kullaniciId },
  });
  revalidatePath("/kokpit", "layout");
}

// Yönetici: atanmış standardı kaldırır (uygulamanın yerleşik düzenine dönülür).
export async function varsayilanMenuDuzeniniKaldir() {
  const k = await girisli();
  if (!silebilirMi(k.rol)) throw new Error("Yalnızca yönetici kaldırabilir.");
  await prisma.menuKisiselDuzen.deleteMany({ where: { anahtar: VARSAYILAN } });
  revalidatePath("/kokpit", "layout");
}
