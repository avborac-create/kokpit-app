"use server";

import { revalidatePath, updateTag } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";

const AYARLAR_YOLU = "/kokpit/ayarlar/secenekler";

async function yetkiKontrolEt() {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }
}

// "Peşin Harç" -> "pesin_harc" gibi makine-okunur bir anahtar uretir. Kod
// bir kere olusturulunca DEGISTIRILMEZ (bkz. secenekDegeriGuncelle) - baska
// yerlerdeki kod bazli eslemeler (orn. TIP_KOD_ILE_ESLESEN_CARI_KOD_KODU)
// bu yuzden guvenlidir.
function etiketiKoduDonustur(etiket: string): string {
  const harfDonusumleri: Record<string, string> = {
    ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u",
    Ç: "c", Ğ: "g", İ: "i", Ö: "o", Ş: "s", Ü: "u",
  };
  const donusturulmus = etiket
    .split("")
    .map((harf) => harfDonusumleri[harf] ?? harf)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return donusturulmus || "deger";
}

export async function secenekDegeriEkle(listeId: string, formData: FormData) {
  await yetkiKontrolEt();

  const etiket = String(formData.get("etiket") ?? "").trim();
  if (!etiket) {
    throw new Error("Etiket alanı zorunludur.");
  }

  const temelKod = etiketiKoduDonustur(etiket);
  let kod = temelKod;
  let sayac = 2;
  while (await prisma.secenekDegeri.findUnique({ where: { listeId_kod: { listeId, kod } } })) {
    kod = `${temelKod}_${sayac}`;
    sayac += 1;
  }

  const enBuyukSira = await prisma.secenekDegeri.aggregate({
    where: { listeId },
    _max: { siraNo: true },
  });

  const ustId = String(formData.get("ustId") ?? "").trim() || null;
  await ikiKademeDenetle(null, ustId);

  await prisma.secenekDegeri.create({
    data: {
      listeId,
      kod,
      etiket,
      siraNo: (enBuyukSira._max.siraNo ?? -1) + 1,
      ustId,
    },
  });

  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}

// Harcama tipleri gibi iki kademeli listelerde (Ana tip > Alt tip) üçüncü kademe oluşmasın:
// üst seçilecekse kendisi bir alt değer olamaz, altı olan değer başkasının altına konamaz.
async function ikiKademeDenetle(id: string | null, ustId: string | null) {
  if (!ustId) return;
  const ust = await prisma.secenekDegeri.findUnique({ where: { id: ustId }, select: { ustId: true, liste: { select: { anahtar: true } } } });
  if (ust?.liste.anahtar !== "masraf_turu") return;
  if (ust.ustId) throw new Error("Alt tipin altına yeni kademe eklenemez; önce ana tipi seçin.");
  if (id && (await prisma.secenekDegeri.count({ where: { ustId: id } })) > 0) throw new Error("Altında tip olan bir ana tip başka bir ana tipin altına taşınamaz.");
}

// Dosya formundaki yerinde duzenleme paneli icin: liste anahtariyla ekler.
export async function secenekDegeriEkleAnahtarla(listeAnahtari: string, etiket: string, ustId: string | null) {
  await yetkiKontrolEt();
  const liste = await prisma.secenekListesi.findUnique({ where: { anahtar: listeAnahtari } });
  if (!liste) throw new Error("Liste bulunamadı.");
  const fd = new FormData();
  fd.set("etiket", etiket);
  if (ustId) fd.set("ustId", ustId);
  await secenekDegeriEkle(liste.id, fd);
}

// Bir degerin bagli oldugu ust degeri (ör. konunun hukuk dali) degistirir; null = hicbir dala bagli degil.
export async function secenekDegeriUstDegistir(id: string, ustId: string | null) {
  await yetkiKontrolEt();
  await ikiKademeDenetle(id, ustId);
  await prisma.secenekDegeri.update({ where: { id }, data: { ustId } });
  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}

export async function secenekDegeriEtiketGuncelle(id: string, formData: FormData) {
  await yetkiKontrolEt();

  const etiket = String(formData.get("etiket") ?? "").trim();
  if (!etiket) {
    throw new Error("Etiket alanı zorunludur.");
  }

  await prisma.secenekDegeri.update({ where: { id }, data: { etiket } });
  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}

export async function secenekDegeriMaktuTutarGuncelle(id: string, formData: FormData) {
  await yetkiKontrolEt();

  const ham = String(formData.get("maktuTutar") ?? "").trim();
  const maktuTutar = ham === "" ? null : Number(ham);
  if (maktuTutar !== null && !Number.isFinite(maktuTutar)) {
    throw new Error("Maktu tutar geçerli bir sayı olmalıdır.");
  }

  await prisma.secenekDegeri.update({ where: { id }, data: { maktuTutar } });
  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}

export async function secenekDegeriAktifligiDegistir(id: string, aktifMi: boolean) {
  await yetkiKontrolEt();
  await prisma.secenekDegeri.update({ where: { id }, data: { aktifMi } });
  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}

export async function secenekDegeriSiraDegistir(id: string, yon: "yukari" | "asagi") {
  await yetkiKontrolEt();

  const deger = await prisma.secenekDegeri.findUnique({ where: { id } });
  if (!deger) return;

  const komsu = await prisma.secenekDegeri.findFirst({
    where: {
      listeId: deger.listeId,
      siraNo: yon === "yukari" ? { lt: deger.siraNo } : { gt: deger.siraNo },
    },
    orderBy: { siraNo: yon === "yukari" ? "desc" : "asc" },
  });
  if (!komsu) return;

  await prisma.$transaction([
    prisma.secenekDegeri.update({ where: { id: deger.id }, data: { siraNo: komsu.siraNo } }),
    prisma.secenekDegeri.update({ where: { id: komsu.id }, data: { siraNo: deger.siraNo } }),
  ]);

  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}

// Kodda sabit olan bir listeyi ilk duzenlemede veritabanina kurar (yalniz eksikse; var olana dokunmaz).
export async function secenekListesiniHazirla(listeAnahtari: string, ad: string, etiketler: string[]) {
  await yetkiKontrolEt();
  const temiz = etiketler.map((e) => e.trim()).filter(Boolean).slice(0, 100);
  const mevcut = await prisma.secenekListesi.findUnique({ where: { anahtar: listeAnahtari }, include: { _count: { select: { degerler: true } } } });
  if (mevcut && mevcut._count.degerler > 0) return;
  const liste = mevcut ?? (await prisma.secenekListesi.create({ data: { anahtar: listeAnahtari, ad } }));
  const kullanilan = new Set<string>();
  await prisma.secenekDegeri.createMany({
    data: temiz.map((etiket, i) => {
      let kod = etiketiKoduDonustur(etiket);
      while (kullanilan.has(kod)) kod += "_";
      kullanilan.add(kod);
      return { listeId: liste.id, kod, etiket, siraNo: i };
    }),
  });
  revalidatePath(AYARLAR_YOLU);
  updateTag("secenek-listeleri");
}
