"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { kumeGocPlani } from "@/modules/dava-dosyasi/lib/kume-goc";

// Dosya Kümesi lideri: kümenin gündemdeki dosyasını seçer, değiştirir ya da (dosyaId boş) seçimi kaldırır.
// Yalnız kümenin kendi üyesi lider olabilir. Hiçbir dosya ya da cari kayda dokunmaz; her değişiklik iz kaydı bırakır,
// geri alma da aynı işlemdir (eski lider yeniden seçilir) ve ayrıca iz yazar.
export async function kumeLideriniBelirle(
  grupId: string,
  dosyaId: string | null,
  not?: string,
): Promise<{ ok: true; eskiLiderId: string | null } | { ok: false; hata: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { ok: false, hata: "Oturum bulunamadı." };

  const grup = await prisma.uyusmazlikGrubu.findUnique({ where: { id: grupId }, select: { id: true, liderDosyaId: true } });
  if (!grup) return { ok: false, hata: "Küme bulunamadı." };

  if (dosyaId) {
    const dosya = await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { uyusmazlikGrubuId: true } });
    if (!dosya || dosya.uyusmazlikGrubuId !== grupId) return { ok: false, hata: "Bu dosya kümenin üyesi değil." };
  }
  if (grup.liderDosyaId === dosyaId) return { ok: true, eskiLiderId: grup.liderDosyaId };

  await prisma.$transaction([
    prisma.uyusmazlikGrubu.update({ where: { id: grupId }, data: { liderDosyaId: dosyaId } }),
    prisma.kumeLiderGecmisi.create({
      data: {
        uyusmazlikGrubuId: grupId,
        eskiLiderId: grup.liderDosyaId,
        yeniLiderId: dosyaId,
        kullaniciAdi: kullanici.adSoyad,
        not: not ?? null,
      },
    }),
  ]);
  revalidatePath("/kokpit", "layout");
  return { ok: true, eskiLiderId: grup.liderDosyaId };
}

async function dosyaEtiketi(id: string) {
  const d = await prisma.davaDosyasi.findUnique({ where: { id }, select: { kayitNo: true, altSiraNo: true, anaDosya: { select: { kayitNo: true } } } });
  return d ? kokpitNoGoster(d) : id;
}

// Dosyayı bir kümenin üyesi yapar. Aynı anda tek kümede olabilir: başka kümedeyse oradan taşınır (kayıtlar ve cari hareketler
// dosyaya bağlı kaldığı için hiçbiri değişmez). Müvekkil uyuşmazsa reddedilir. Taşınan dosya eski kümenin lideriyse o kümenin lideri boşalır.
// Her iki kümeye de iz yazılır; geri alma = dosyayı eski kümeye yeniden eklemek.
export async function kumeyeDosyaEkle(
  grupId: string,
  dosyaId: string,
): Promise<{ ok: true; eskiGrupId: string | null } | { ok: false; hata: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { ok: false, hata: "Oturum bulunamadı." };
  const [grup, dosya] = await Promise.all([
    prisma.uyusmazlikGrubu.findUnique({ where: { id: grupId }, select: { id: true, musteriId: true, liderDosyaId: true } }),
    prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { uyusmazlikGrubuId: true, muvekkiller: { select: { musteriId: true } } } }),
  ]);
  if (!grup || !dosya) return { ok: false, hata: "Küme ya da dosya bulunamadı." };
  if (dosya.uyusmazlikGrubuId === grupId) return { ok: true, eskiGrupId: grupId };
  if (!dosya.muvekkiller.some((m) => m.musteriId === grup.musteriId)) {
    return { ok: false, hata: "Bu dosya kümenin müvekkiline ait değil." };
  }
  const eski = dosya.uyusmazlikGrubuId
    ? await prisma.uyusmazlikGrubu.findUnique({ where: { id: dosya.uyusmazlikGrubuId }, select: { id: true, liderDosyaId: true } })
    : null;
  const etiket = await dosyaEtiketi(dosyaId);

  await prisma.$transaction([
    prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { uyusmazlikGrubuId: grupId } }),
    ...(eski && eski.liderDosyaId === dosyaId
      ? [prisma.uyusmazlikGrubu.update({ where: { id: eski.id }, data: { liderDosyaId: null } })]
      : []),
    ...(eski
      ? [prisma.kumeLiderGecmisi.create({ data: { uyusmazlikGrubuId: eski.id, eskiLiderId: eski.liderDosyaId, yeniLiderId: eski.liderDosyaId === dosyaId ? null : eski.liderDosyaId, kullaniciAdi: kullanici.adSoyad, not: `${etiket} kümeden çıktı (başka kümeye taşındı)` } })]
      : []),
    prisma.kumeLiderGecmisi.create({ data: { uyusmazlikGrubuId: grupId, eskiLiderId: grup.liderDosyaId, yeniLiderId: grup.liderDosyaId, kullaniciAdi: kullanici.adSoyad, not: `${etiket} kümeye üye olarak eklendi` } }),
  ]);
  revalidatePath("/kokpit", "layout");
  return { ok: true, eskiGrupId: dosya.uyusmazlikGrubuId };
}

// Ana/alt dosya düzeninden kümeye geçişi UYGULAR (yalnız YÖNETİCİ). Plan sunucuda yeniden hesaplanır (istemciye güvenilmez).
// Hiçbir dosya, cari kayıt ya da ana/alt bağı (anaDosyaId, KN-57A numaraları) değişmez; yalnız küme üyeliği ve lider alanı yazılır.
// Her değişiklik iz kaydı bırakır ve notunda eski kümeyi yazar: yanlış taşınan dosya "Mevcut dosyayı kümeye ekle" ile eski kümesine döndürülür.
export async function kumeGocunuUygula(): Promise<{ ok: true; tasinan: number; liderAtanan: number } | { ok: false; hata: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici || kullanici.rol !== "YONETICI") return { ok: false, hata: "Bu işlem yalnız yönetici içindir." };
  
  const plan = await kumeGocPlani();
  let tasinan = 0;
  let liderAtanan = 0;
  for (const a of plan.agaclar) {
    const islemler = [];
    for (const alt of a.altlar.filter((x) => x.tasinacak)) {
      islemler.push(prisma.davaDosyasi.update({ where: { id: alt.id }, data: { uyusmazlikGrubuId: a.kumeId } }));
      islemler.push(
        prisma.kumeLiderGecmisi.create({
          data: { uyusmazlikGrubuId: a.kumeId, eskiLiderId: a.liderMevcut, yeniLiderId: a.liderMevcut, kullaniciAdi: kullanici.adSoyad, not: `Ana/alt geçişi: ${alt.no} üye oldu (eski küme: ${alt.mevcutKume ?? "yok"})` },
        }),
      );
    }
    if (a.liderAtanacak) {
      islemler.push(prisma.uyusmazlikGrubu.update({ where: { id: a.kumeId }, data: { liderDosyaId: a.anaId } }));
      islemler.push(
        prisma.kumeLiderGecmisi.create({
          data: { uyusmazlikGrubuId: a.kumeId, eskiLiderId: null, yeniLiderId: a.anaId, kullaniciAdi: kullanici.adSoyad, not: `Ana/alt geçişi: ana dosya ${a.anaNo} lider yapıldı` },
        }),
      );
    }
    if (islemler.length) {
      await prisma.$transaction(islemler);
      tasinan += a.altlar.filter((x) => x.tasinacak).length;
      if (a.liderAtanacak) liderAtanan++;
    }
  }
  for (const k of plan.tekliKumeler) {
    await prisma.$transaction([
      prisma.uyusmazlikGrubu.update({ where: { id: k.kumeId }, data: { liderDosyaId: k.dosyaId } }),
      prisma.kumeLiderGecmisi.create({
        data: { uyusmazlikGrubuId: k.kumeId, eskiLiderId: null, yeniLiderId: k.dosyaId, kullaniciAdi: kullanici.adSoyad, not: `Tek dosyalı küme: ${k.dosyaNo} lider yapıldı` },
      }),
    ]);
    liderAtanan++;
  }
  revalidatePath("/kokpit", "layout");
  return { ok: true, tasinan, liderAtanan };
}
