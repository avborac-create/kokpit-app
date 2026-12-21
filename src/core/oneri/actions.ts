"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { pushGonder } from "@/core/bildirim/push";
import { oneriyiPanoyaDusur, oneriBasligi } from "./panoya-dusur";
import { oneriyiGelistirmeyeIlet } from "./gelistirme-koprusu";

async function githubKaydiAc(o: { id: string; metin: string; sayfaYolu: string; gonderen: string }) {
  const token = process.env.GITHUB_ONERI_TOKEN;
  const depo = process.env.GITHUB_ONERI_DEPO || "avborac-create/kokpit-app";
  if (!token) return;
  try {
    const baslik = oneriBasligi(o.metin) || "Öneri";
    const yanit = await fetch(`https://api.github.com/repos/${depo}/issues`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `Öneri: ${baslik}`,
        body: `${o.metin.slice(0, 6000)}\n\nGönderen: ${o.gonderen}\nSayfa: ${o.sayfaYolu}\nÖneri No: ${o.id}\n(Ekran görüntüsü Kokpit > Öneriler sayfasında.)`,
        labels: ["oneri-yolla"],
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!yanit.ok) console.error("Öneri GitHub kaydı açılamadı:", yanit.status);
  } catch (e) {
    console.error("Öneri GitHub kaydı açılamadı:", e);
  }
}

export async function oneriGonder(formData: FormData) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) {
    throw new Error("Giriş yapmalısınız.");
  }

  const metin = String(formData.get("metin") ?? "").trim();
  const sayfaYolu = String(formData.get("sayfaYolu") ?? "").trim();
  const gorselVeriHam = String(formData.get("gorselVeri") ?? "").trim();

  if (!metin) {
    throw new Error("Öneri metni zorunludur.");
  }

  const kayit = await prisma.oneri.create({
    data: {
      kullaniciId: kullanici.kullaniciId,
      metin,
      sayfaYolu: sayfaYolu || "/",
      gorselVeri: gorselVeriHam || null,
    },
  });

  // Panoya dusur: kart olusmazsa oneri yine de kayitlidir (Oneriler sayfasinda durur), gonderim hata vermez.
  try {
    await oneriyiPanoyaDusur({ id: kayit.id, metin, sayfaYolu: sayfaYolu || "/", gonderen: kullanici.adSoyad, gonderenId: kullanici.kullaniciId });
  } catch (e) {
    console.error("Öneri panoya düşürülemedi:", e);
  }
  revalidatePath("/kokpit/gelistirmeler");

  // Claude'un (geliştirme oturumlarının) öneriyi doğrudan görebilmesi için GitHub'da kayıt açılır.
  // Anahtar tanımlı değilse ya da GitHub yanıt vermezse öneri yine de kayıtlıdır.
  await githubKaydiAc({ id: kayit.id, metin, sayfaYolu: sayfaYolu || "/", gonderen: kullanici.adSoyad });

  // Geliştirme akışına ilet (GitHub kaydı + Claude oturumu). Hata olursa öneri yine kayıtlıdır.
  try {
    await oneriyiGelistirmeyeIlet({
      id: kayit.id,
      metin,
      sayfaYolu: sayfaYolu || "/",
      gonderen: kullanici.adSoyad,
      gonderenEposta: kullanici.eposta,
      gonderenRol: kullanici.rol,
      gorselVarMi: Boolean(gorselVeriHam),
    });
  } catch (e) {
    console.error("Öneri geliştirme akışına iletilemedi:", e);
  }

  // Yoneticilere anlik bildirim (gonderenin kendisi yoneticiyse ona gitmez).
  const yoneticiler = await prisma.kullanici.findMany({ where: { aktifMi: true, rol: "YONETICI", id: { not: kullanici.kullaniciId } }, select: { id: true } });
  await pushGonder(yoneticiler.map((y) => y.id), { baslik: `Yeni öneri · ${kullanici.adSoyad}`, metin: metin.slice(0, 150), url: "/kokpit/oneriler", etiket: "oneri" });
  revalidatePath("/kokpit/oneriler");
}

export async function oneriIslendiIsaretle(id: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.oneri.update({ where: { id }, data: { islendiMi: true } });
  revalidatePath("/kokpit/oneriler");
}

export async function oneriSil(id: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.oneri.delete({ where: { id } });
  revalidatePath("/kokpit/oneriler");
}
