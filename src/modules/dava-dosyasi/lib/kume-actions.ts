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
    prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { uyusmazlikGrubuId: true, muvekkiller: { select: { musteriId: true } }, ilgiliKisiler: { where: { kaldirmaTarihi: null }, select: { musteriId: true } } } }),
  ]);
  if (!grup || !dosya) return { ok: false, hata: "Küme ya da dosya bulunamadı." };
  if (dosya.uyusmazlikGrubuId === grupId) return { ok: true, eskiGrupId: grupId };
  if (!dosya.muvekkiller.some((m) => m.musteriId === grup.musteriId) && !dosya.ilgiliKisiler.some((k) => k.musteriId === grup.musteriId)) {
    return { ok: false, hata: "Bu dosyada kümenin sahibi kişi müvekkil ya da ilgili kişi olarak yok." };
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
    let kumeId = a.kumeId;
    if (a.yeniKume) {
      // Ana dosya müvekkil torbasında: torbaya dokunmadan yeni bir olay kümesi kurulur.
      const yeni = await prisma.uyusmazlikGrubu.create({ data: { musteriId: a.musteriId, ad: a.kumeAdi, liderDosyaId: a.anaId } });
      kumeId = yeni.id;
      await prisma.$transaction([
        prisma.davaDosyasi.update({ where: { id: a.anaId }, data: { uyusmazlikGrubuId: kumeId } }),
        prisma.kumeLiderGecmisi.create({
          data: { uyusmazlikGrubuId: kumeId, eskiLiderId: null, yeniLiderId: a.anaId, kullaniciAdi: kullanici.adSoyad, not: `Ana/alt geçişi: yeni küme kuruldu, ana dosya ${a.anaNo} lider (eski küme: müvekkil torbası)` },
        }),
      ]);
      liderAtanan++;
    }
    const islemler = [];
    for (const alt of a.altlar.filter((x) => x.tasinacak)) {
      islemler.push(prisma.davaDosyasi.update({ where: { id: alt.id }, data: { uyusmazlikGrubuId: kumeId } }));
      islemler.push(
        prisma.kumeLiderGecmisi.create({
          data: { uyusmazlikGrubuId: kumeId, eskiLiderId: a.yeniKume ? a.anaId : a.liderMevcut, yeniLiderId: a.yeniKume ? a.anaId : a.liderMevcut, kullaniciAdi: kullanici.adSoyad, not: `Ana/alt geçişi: ${alt.no} üye oldu (eski küme: ${alt.mevcutKume ?? "yok"})` },
        }),
      );
    }
    if (a.liderAtanacak && !a.yeniKume) {
      islemler.push(prisma.uyusmazlikGrubu.update({ where: { id: kumeId }, data: { liderDosyaId: a.anaId } }));
      islemler.push(
        prisma.kumeLiderGecmisi.create({
          data: { uyusmazlikGrubuId: kumeId, eskiLiderId: null, yeniLiderId: a.anaId, kullaniciAdi: kullanici.adSoyad, not: `Ana/alt geçişi: ana dosya ${a.anaNo} lider yapıldı` },
        }),
      );
      liderAtanan++;
    }
    if (islemler.length) {
      await prisma.$transaction(islemler);
    }
    tasinan += a.altlar.filter((x) => x.tasinacak).length;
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

// Olay kümesi kurar: YENİ bir UyusmazlikGrubu açar, seçilen dosyaları oraya alır (müvekkil torbasından ya da başka kümeden çıkarır).
// Dosya, cari kayıt ve ana/alt bağı değişmez; yalnız küme üyeliği yazılır. Her dosyanın eski kümesi döndürülür (geri alma için).
export async function yeniKumeKur(input: {
  dosyaIdleri: string[];
  ad: string;
  liderId: string | null;
  ekonomiModu?: "KUME" | "MUNFERIT";
}): Promise<{ ok: true; kumeId: string; eskiler: Record<string, string | null> } | { ok: false; hata: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { ok: false, hata: "Oturum bulunamadı." };
  const ad = input.ad.trim();
  const idler = [...new Set(input.dosyaIdleri)];
  if (!ad) return { ok: false, hata: "Küme adı yazın." };
  if (idler.length < 2) return { ok: false, hata: "Küme için en az iki dosya seçin." };
  if (input.liderId && !idler.includes(input.liderId)) return { ok: false, hata: "Lider kümedeki dosyalardan biri olmalı." };

  const dosyalar = await prisma.davaDosyasi.findMany({
    where: { id: { in: idler } },
    select: {
      id: true, kayitNo: true, altSiraNo: true, uyusmazlikGrubuId: true, anaDosya: { select: { kayitNo: true } },
      muvekkiller: { select: { musteriId: true } },
      ilgiliKisiler: { where: { kaldirmaTarihi: null }, select: { musteriId: true } },
    },
  });
  if (dosyalar.length !== idler.length) return { ok: false, hata: "Bazı dosyalar bulunamadı." };
  // Küme sahibi: tüm dosyalarda ortak olan kişi. Önce ortak müvekkil aranır; yoksa dosyalardaki müvekkil VEYA ilgili kişi
  // kayıtlarından ortak olan biri (ör. bir dosyada müvekkil, diğerinde müvekkilin şirketi ilgili kişi) sahip olur.
  const ortakMuvekkil = dosyalar.map((d) => d.muvekkiller.map((m) => m.musteriId)).reduce((a, b) => a.filter((x) => b.includes(x)));
  const ortakIlgili = dosyalar
    .map((d) => [...d.muvekkiller.map((m) => m.musteriId), ...d.ilgiliKisiler.map((k) => k.musteriId)])
    .reduce((a, b) => a.filter((x) => b.includes(x)));
  const sahipId = ortakMuvekkil[0] ?? ortakIlgili[0];
  if (!sahipId) return { ok: false, hata: "Seçilen dosyaların ortak müvekkili ya da ortak ilgili kişisi yok. Küme kurmak için dosyalarda ortak bir kişi (müvekkil veya ilgili kişi) bulunmalı; gerekirse dosyaya ilgili kişi ekleyin." };

  const eskiler: Record<string, string | null> = Object.fromEntries(dosyalar.map((d) => [d.id, d.uyusmazlikGrubuId]));
  const yeni = await prisma.uyusmazlikGrubu.create({
    data: { musteriId: sahipId, ad, liderDosyaId: input.liderId, ekonomiModu: input.ekonomiModu ?? "MUNFERIT" },
  });
  const etiket = (d: (typeof dosyalar)[number]) => kokpitNoGoster(d);
  await prisma.$transaction([
    prisma.davaDosyasi.updateMany({ where: { id: { in: idler } }, data: { uyusmazlikGrubuId: yeni.id } }),
    // Eski kümenin lideri taşınanlardan biriyse eski kümenin lideri boşalır.
    prisma.uyusmazlikGrubu.updateMany({ where: { liderDosyaId: { in: idler }, id: { not: yeni.id } }, data: { liderDosyaId: null } }),
    prisma.kumeLiderGecmisi.create({
      data: { uyusmazlikGrubuId: yeni.id, eskiLiderId: null, yeniLiderId: input.liderId, kullaniciAdi: kullanici.adSoyad, not: `Küme kuruldu: ${dosyalar.map(etiket).join(", ")}${input.liderId ? "" : " (lider seçilmedi)"}` },
    }),
  ]);
  revalidatePath("/kokpit", "layout");
  return { ok: true, kumeId: yeni.id, eskiler };
}

// Az önce kurulan kümeyi geri alır: dosyalar eski kümelerine döner; yeni küme boşsa ve başka kaydı yoksa silinir.
export async function yeniKumeyiGeriAl(kumeId: string, eskiler: Record<string, string | null>): Promise<{ ok: boolean; hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { ok: false, hata: "Oturum bulunamadı." };
  const kume = await prisma.uyusmazlikGrubu.findUnique({
    where: { id: kumeId },
    select: { id: true, dosyalar: { select: { id: true } }, _count: { select: { paraTrafigiKayitlari: true, dagitimlar: true } } },
  });
  if (!kume) return { ok: true };
  const buradaki = kume.dosyalar.map((d) => d.id);
  const geri = Object.entries(eskiler).filter(([id, eski]) => buradaki.includes(id) && eski);
  await prisma.$transaction([
    ...geri.map(([id, eski]) => prisma.davaDosyasi.update({ where: { id }, data: { uyusmazlikGrubuId: eski } })),
    prisma.kumeLiderGecmisi.create({
      data: { uyusmazlikGrubuId: kumeId, eskiLiderId: null, yeniLiderId: null, kullaniciAdi: kullanici.adSoyad, not: "Küme kurma geri alındı" },
    }),
  ]);
  const kalan = await prisma.davaDosyasi.count({ where: { uyusmazlikGrubuId: kumeId } });
  if (kalan === 0 && kume._count.paraTrafigiKayitlari === 0 && kume._count.dagitimlar === 0) {
    await prisma.uyusmazlikGrubu.delete({ where: { id: kumeId } });
  }
  revalidatePath("/kokpit", "layout");
  return { ok: true };
}
