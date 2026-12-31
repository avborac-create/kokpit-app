"use server";

import { durusmaTarihiHatasi } from "@/modules/dava-dosyasi/lib/durusma-tarihi-denetimi";
import { zorunluGorevleriniEsitle, zorunluIlerlemeHatasi } from "@/modules/dava-dosyasi/lib/genel-zorunlu";
import { hesapIdAl } from "@/core/hesap/hesaplar";
import { dekontGoreviniEsitle, harcamaGorevleriniKapat, izSatiri, karsiKararGoreviniEsitle, karsiTahsilAl } from "@/modules/dava-dosyasi/lib/harcama-takip";
import { asamaKisaltmasi, asamaMi } from "@/modules/dava-dosyasi/lib/odeme-asamasi";
import { regulasyonluMasrafEngeli } from "@/modules/dava-dosyasi/lib/acilis-paketi";
import { turAl, YOK_ADI } from "@/modules/dava-dosyasi/lib/harcama-turu";
import { silmeSifresiniDogrula } from "@/core/auth/silme-dogrulama";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { MuvekkilSifati, HukukiMudahaleDurumu, DosyaEvresi, AdliBirimHareketYonu, MasrafYansitmaHedefi, Prisma } from "@prisma/client";
import { ekstralariAyikla } from "./dava-degeri";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi, sistemYoneticisiMi } from "@/core/auth/yetki";
import { ekonomiYetkisiniDogrula } from "@/core/auth/finans-yetki";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { dosyaCariHesapOzeti } from "./queries";
import { dosyaKimligiHatasi } from "./dosya-kimligi";
import { EK_NUMARA_ANAHTARI, ekNumaralariniOku, ekNumaraHatasi } from "./ek-numaralar";
import { ekNumaralariniYaz } from "./ek-numaralar-yaz";
import { birimKatalogHatasi } from "./adli-birim";
import { KISA_UNVAN_UYARISI, unvanKisaMi } from "@/core/unvan/unvan-kontrol";
import { musterileriListele } from "@/modules/musteri/lib/queries";
import { unvanGoreviOlustur } from "@/core/unvan/unvan-gorevi";

function metinYaAlNull(formData: FormData, alan: string): string | null {
  const deger = String(formData.get(alan) ?? "").trim();
  return deger === "" ? null : deger;
}

// useActionState ile dogrulama hatasinda formu yeniden doldurmak icin:
// gonderilen TUM duz metin/select degerlerini (File olanlar disinda)
// yakalar - React, bir form action'i tamamlandiginda (basarili ya da
// { hata } donse de fark etmez, throw ETMEDIGI surece) uncontrolled
// alanlari otomatik SIFIRLAR (React 19'un dokumante edilen davranisi);
// bu yuzden bir sonraki render'da defaultValue'yu buradan (dosya'nin
// mevcut degeri degil, kullanicinin SON yazdigi deger) beslemek gerekir
// (bkz. dava-dosyasi-form-icerik.tsx).
function formVerileriniAl(formData: FormData): Record<string, string> {
  const veriler: Record<string, string> = {};
  for (const [anahtar, deger] of formData.entries()) {
    if (typeof deger === "string") veriler[anahtar] = deger;
  }
  return veriler;
}

async function varsayilanDurumIdGetir(): Promise<string> {
  const durumlar = await secenekleriGetir("dava_dosyasi_durumu");
  const acik = durumlar.find((d) => d.kod === "acik");
  if (!acik) throw new Error("Varsayılan durum (Açık) bulunamadı.");
  return acik.id;
}

// Formdaki "Tür" / "Yargı Kolu" / "Müvekkil Sıfatı" alanları. Yargı kolu
// yalnızca Dava türünde anlamlıdır, başka türde boş bırakılır.
async function dosyaSinifiniAl(formData: FormData) {
  const turId = metinYaAlNull(formData, "turId") ?? (await varsayilanTurIdGetir());
  const tur = await prisma.secenekDegeri.findUnique({ where: { id: turId }, select: { kod: true } });
  const yargiKoluId = tur?.kod === "dava_dosyasi" ? metinYaAlNull(formData, "yargiKoluId") : null;
  // Muvekkil sifati: admin tarafindan duzenlenebilen liste + "MANUEL GIR" (listeye kalici eklenir).
  // Secilmediyse bos kalir; varsayilan sifat atanmaz.
  const secilenSifatId = await manuelSecenekIdCozumle(formData, "muvekkilSifatiId", "yeniMuvekkilSifatiEtiketi", "muvekkil_sifati");
  const secilenSifat = secilenSifatId
    ? await prisma.secenekDegeri.findUnique({ where: { id: secilenSifatId }, select: { kod: true } })
    : null;
  sifatTurUyumunuDenetle(tur?.kod, secilenSifat?.kod);
  const muvekkilSifati = sifatEnumuYaz(secilenSifat?.kod);
  return { turId, yargiKoluId, muvekkilSifati, muvekkilSifatiId: secilenSifatId, muvekkilSifatiDiger: null };
}

// "Alacakli" ve "Borclu" icra/takip terimidir: yalnizca icra dosyasinda muvekkil sifati olabilir.
// Dava dosyasinda Davaci/Davali, diger dosya turlerinde ilgili sifat secilir.
function sifatTurUyumunuDenetle(turKodu: string | null | undefined, sifatKodu: string | null | undefined) {
  if ((sifatKodu === "borclu" || sifatKodu === "alacakli") && turKodu !== "icra_dosyasi") {
    throw new Error("Alacaklı ve Borçlu sıfatı yalnızca icra dosyalarında seçilebilir. Dava dosyasında Davacı veya Davalı seçin.");
  }
}

// Liste degerinin koduna gore eski enum'u turetir (alacakli/borclu disindakiler DIGER sayilir).
function sifatEnumuYaz(kod: string | null | undefined): MuvekkilSifati {
  return kod === "borclu" ? "BORCLU" : kod === "alacakli" ? "ALACAKLI" : "DIGER";
}

async function dosyaTuruEtiketi(turId: string): Promise<string> {
  const tur = await prisma.secenekDegeri.findUnique({ where: { id: turId }, select: { etiket: true } });
  return tur?.etiket ?? "Dosya";
}

async function varsayilanTurIdGetir(): Promise<string> {
  const turler = await secenekleriGetir("dosya_turu");
  const davaDosyasi = turler.find((t) => t.kod === "dava_dosyasi");
  if (!davaDosyasi) throw new Error("Varsayılan dosya türü (Dava Dosyası) bulunamadı.");
  return davaDosyasi.id;
}

// Sadelestirilmis formda Dosya Kumesi artik kullaniciya sorulmuyor -
// musterinin kendi adiyla ayni isimde zaten bir kumesi varsa onu kullanir
// (finans/cari hesap ozeti hep ayni yerde birikir), yoksa musteri adiyla
// otomatik bir tane olusturur. Birden fazla muvekkil secilmisse ilkinin
// kumesi esas alinir (bkz. karsiTarafIdleriniCozumle'deki ayni "ilk
// musteri" varsayimi).
async function uyusmazlikGrubuOtomatikCozumle(musteriId: string): Promise<string> {
  const musteri = await prisma.musteri.findUniqueOrThrow({ where: { id: musteriId } });
  const mevcut = await prisma.uyusmazlikGrubu.findFirst({
    where: { musteriId, ad: { equals: musteri.adSoyadUnvan, mode: "insensitive" } },
  });
  if (mevcut) return mevcut.id;
  const yeni = await prisma.uyusmazlikGrubu.create({ data: { musteriId, ad: musteri.adSoyadUnvan } });
  return yeni.id;
}

function musteriIdleriniAl(formData: FormData): string[] {
  return formData.getAll("musteriIds").map(String).filter(Boolean);
}

// "Uyuşmazlık Türü" menüsünde "MANUEL GİR" seçilmişse yazılan etiketi
// (büyük/küçük harf duyarsız) listede arar, yoksa listeye kalıcı ekler.
async function hukukiIliskiTuruIdCozumle(formData: FormData): Promise<string | null> {
  return manuelSecenekIdCozumle(
    formData,
    "hukukiIliskiTuruId",
    "yeniHukukiIliskiTuruEtiketi",
    "hukuki_iliski_turu",
    metinYaAlNull(formData, "hukukiIliskiTuruUstId"),
  );
}

async function manuelSecenekIdCozumle(
  formData: FormData,
  alan: string,
  yeniAlan: string,
  listeAnahtari: string,
  ustId: string | null = null,
): Promise<string | null> {
  const secim = metinYaAlNull(formData, alan);
  if (secim !== "__manuel__") return secim;

  const etiket = metinYaAlNull(formData, yeniAlan);
  if (!etiket) return null;

  const liste = await prisma.secenekListesi.findUnique({ where: { anahtar: listeAnahtari } });
  if (!liste) return null;

  const mevcut = await prisma.secenekDegeri.findFirst({
    where: { listeId: liste.id, etiket: { equals: etiket, mode: "insensitive" } },
  });
  if (mevcut) return mevcut.id;

  const temelKod = etiket.toLocaleLowerCase("tr").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "deger";
  let kod = temelKod;
  for (let sayac = 2; await prisma.secenekDegeri.findUnique({ where: { listeId_kod: { listeId: liste.id, kod } } }); sayac++) {
    kod = `${temelKod}_${sayac}`;
  }
  const enBuyukSira = await prisma.secenekDegeri.aggregate({ where: { listeId: liste.id }, _max: { siraNo: true } });
  const yeni = await prisma.secenekDegeri.create({
    data: { listeId: liste.id, kod, etiket, siraNo: (enBuyukSira._max.siraNo ?? -1) + 1, ustId },
  });
  updateTag("secenek-listeleri");
  return yeni.id;
}

// Karsi taraf secimini cozumler: "karsiTarafIds" (KarsiTarafEkleyici
// bilesenindeki, dosyaya zaten bagli olup kaldirilmamis kartlarin id'leri -
// bir icra takibi genelde cek/bono zincirindeki TUM muteselsil sorumlulara
// birden acilir, tek bir karsi tarafa degil) + "yeniKarsiTarafAdlari" (ayni
// bilesende "Ekle" ile birer birer eklenen YENI isimler, her biri gizli bir
// input olarak forma tasinir) - her yeni isim icin ayni musteri altinda
// zaten ayni isimde bir KarsiTaraf var mi diye bakilir (varsa o kullanilir,
// yoksa yeni olusturulur) - kullaniciya "var olan karsi taraflar" diye ayri
// bir liste hic gosterilmez, tek giris noktasi bu "yaz + Ekle" akisidir.
async function karsiTarafIdleriniCozumle(formData: FormData, musteriIdleri: string[]): Promise<string[]> {
  const secilenIdler = formData.getAll("karsiTarafIds").map(String).filter(Boolean);
  // "yeniKarsiTarafTcleri" her yeni isimle AYNI sirada gelir (bos olabilir).
  const tamAdlar = formData.getAll("yeniKarsiTarafAdlari").map(String);
  const tcler = formData.getAll("yeniKarsiTarafTcleri").map(String);
  const kisalar = formData.getAll("yeniKarsiTarafKisa").map(String);
  const detsisler = formData.getAll("yeniKarsiTarafDetsisleri").map(String);
  const yeniAdlar = tamAdlar
    .map((ad, i) => ({ ad: ad.trim(), tc: (tcler[i] ?? "").trim() || null, detsis: (detsisler[i] ?? "").replace(/\D/g, "").slice(0, 12) || null, kisaOnayli: kisalar[i] === "1" }))
    .filter((k) => k.ad);

  const yeniIdler: string[] = [];
  const kullanici = await mevcutKullanici();
  for (const { ad, tc, detsis, kisaOnayli } of yeniAdlar) {
    if (unvanKisaMi(ad) && !kisaOnayli) throw new Error(KISA_UNVAN_UYARISI);
    // Ayni musteri altinda ayni isimde (buyuk/kucuk harf ve bosluk
    // duyarsiz) zaten bir karsi taraf varsa YENI kayit olusturmak yerine
    // onu kullan - aksi halde ayni "Mata Kauçuk"tan birden fazla, birbirine
    // bagli olmayan kayit birikir (bkz. GELISTIRME_KUTUSU.md gecmisi).
    const mevcut = await prisma.karsiTaraf.findFirst({
      where: { musteriId: musteriIdleri[0], ad: { equals: ad, mode: "insensitive" } },
    });
    if (mevcut && tc && mevcut.tanimlayiciKod !== tc) {
      await prisma.karsiTaraf.update({ where: { id: mevcut.id }, data: { tanimlayiciKod: tc } });
    }
    if (mevcut && detsis && mevcut.detsisNo !== detsis) {
      await prisma.karsiTaraf.update({ where: { id: mevcut.id }, data: { detsisNo: detsis } });
    }
    const id = mevcut
      ? mevcut.id
      : (await prisma.karsiTaraf.create({ data: { musteriId: musteriIdleri[0], ad, tanimlayiciKod: tc, detsisNo: detsis } })).id;
    yeniIdler.push(id);
    if (kisaOnayli && unvanKisaMi(ad)) {
      await unvanGoreviOlustur({ ad, tur: "Karşı taraf", kayitId: id, kullaniciId: kullanici?.kullaniciId ?? null });
    }
  }

  return [...secilenIdler, ...yeniIdler];
}

// Talep Sonucu artik tek bir metin kutusu degil, kullanicinin ayri ayri
// ekleyip cikarabildigi maddelerin listesi (bkz. talep-sonucu-listesi.tsx) -
// sunucuda tum maddeler "\n" ile birlestirilip mevcut `talepSonucu`
// sutununa yazilir, ayri bir tablo gerekmez.
function talepSonucuAl(formData: FormData): string | null {
  const maddeler = formData
    .getAll("talepMaddeleri")
    .map(String)
    .map((m) => m.trim())
    .filter(Boolean);
  return maddeler.length > 0 ? maddeler.join("\n") : null;
}

// Formdaki her maddenin para birimi/tutar bilgisi (talepKalemleriJson), maddelerle ayni sirada.
function talepKalemleriAl(formData: FormData, maddeSayisi: number): Prisma.InputJsonValue {
  let ham: unknown = [];
  try {
    ham = JSON.parse(String(formData.get("talepKalemleriJson") ?? "[]"));
  } catch {}
  return ekstralariAyikla(ham).slice(0, maddeSayisi) as unknown as Prisma.InputJsonValue;
}

// gonderilenMusteriIdleri ve gonderilenTalepMaddeleri AYRI tutulur:
// MuvekkilSecici (defaultChecked'e dayanan uncontrolled checkbox listesi)
// ve TalepSonucuListesi (coklu "talepMaddeleri" alani) React 19'un
// form-sifirlama davranisindan etkileniyor, ama coklu deger oldugu icin
// (formData.getAll) formVerileriniAl'in tek-degerli Record'una sigmiyorlar,
// ayri tasinirlar.
export type DavaDosyasiSonucu =
  | {
      hata: string;
      gonderilenAlanlar: Record<string, string>;
      gonderilenMusteriIdleri: string[];
      gonderilenTalepMaddeleri: string[];
      // Kayit sirasinda dosyanin surumu degismisse (baska biri kaydetmis)
      // dolu gelir: formun bir sonraki gonderimde kullanacagi GUNCEL surum.
      guncelSurum?: number;
    }
  | undefined;

// useActionState ile kullanilir: dogrulama hatalarinda throw yerine
// { hata } donerek formun (ve icindeki tum musteri/karsi taraf secimleri,
// yazilmis alanlar gibi client state'in) hata sonrasi SIFIRLANMASINI
// (error.tsx'e dusup tum agacin unmount olmasini) engeller - throw edilen
// bir hata useActionState tarafindan yakalanmaz, en yakin error boundary'ye
// gider ve formu komple kaybettirir (bkz. girisYap'taki ayni desen).
export async function davaDosyasiOlustur(
  _oncekiDurum: DavaDosyasiSonucu,
  formData: FormData,
): Promise<DavaDosyasiSonucu> {
  const musteriIdleri = musteriIdleriniAl(formData);
  const davaTuruId = await manuelSecenekIdCozumle(formData, "davaTuruId", "yeniDavaTuruEtiketi", "dava_turu", metinYaAlNull(formData, "davaTuruUstId"));
  const talepSonucu = talepSonucuAl(formData);
  const gonderilenAlanlar = formVerileriniAl(formData);
  const gonderilenTalepMaddeleri = formData.getAll("talepMaddeleri").map(String);

  if (musteriIdleri.length === 0) {
    return {
      hata: "En az bir müvekkil seçilmelidir.",
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
    };
  }

  if (!metinYaAlNull(formData, "davaKonusu")) {
    return {
      hata: "Dava konusu kısaca yazılmalıdır (ör. Tasarrufun iptali, Kira tespit, Menfi tespit, İstirdat).",
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
    };
  }

  const kimlikHatasi =
    dosyaKimligiHatasi(metinYaAlNull(formData, "birimAdi"), metinYaAlNull(formData, "dosyaNo")) ??
    ekNumaraHatasi(ekNumaralariniOku(metinYaAlNull(formData, EK_NUMARA_ANAHTARI))) ??
    (await birimKatalogHatasi(metinYaAlNull(formData, "birimAdi")));
  if (kimlikHatasi) {
    return {
      hata: kimlikHatasi,
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
    };
  }

  const karsiTarafIdleri = await karsiTarafIdleriniCozumle(formData, musteriIdleri);
  const hukukiIliskiTuruId = await hukukiIliskiTuruIdCozumle(formData);
  const durusmaTarihiHam = metinYaAlNull(formData, "durusmaTarihi");

  const [durumId, { turId, yargiKoluId, muvekkilSifati, muvekkilSifatiId, muvekkilSifatiDiger }, davaTuru, uyusmazlikGrubuId] = await Promise.all([
    varsayilanDurumIdGetir(),
    dosyaSinifiniAl(formData),
    davaTuruId ? prisma.secenekDegeri.findUnique({ where: { id: davaTuruId } }) : null,
    metinYaAlNull(formData, "kumeId") ?? uyusmazlikGrubuOtomatikCozumle(musteriIdleri[0]),
  ]);
  // Konu artik ayrica sorulmuyor - Dava Turu'nden otomatik uretilir
  // (liste/detay basliklarinda TEK SATIRLIK kisa bir etiket olarak
  // kullanilir, bkz. dava-dosyalari-tablosu.tsx). Talep Sonucu BILEREK
  // buna dahil edilmiyor - o artik coklu madde icerebiliyor (bkz.
  // talep-sonucu-listesi.tsx), Konu'ya eklenirse baslik devasa buyur ve
  // zaten kendi kartinda ayrica gosterildigi icin ayni bilgi iki yerde
  // tekrar eder (bkz. kullanici geri bildirimi).
  // Dava turu girilmediyse konu dosya turunden turetilir.
  // Davanin konusu girildiyse baslik o olur (ör. "1.000.000 TL para alacagi");
  // dava turu (Eda/Tespit/Insa) hukuki korumanin niteligidir, baslik olmaz.
  const hukukiKonu = hukukiIliskiTuruId
    ? await prisma.secenekDegeri.findUnique({ where: { id: hukukiIliskiTuruId }, select: { etiket: true } })
    : null;
  const konu =
    metinYaAlNull(formData, "davaKonusu") ??
    hukukiKonu?.etiket ??
    davaTuru?.etiket ??
    (await dosyaTuruEtiketi(turId));

  const dosya = await prisma.davaDosyasi.create({
    data: {
      buroNo: metinYaAlNull(formData, "buroNo"),
      dosyaNo: metinYaAlNull(formData, "dosyaNo"),
      birimAdi: metinYaAlNull(formData, "birimAdi"),
      davaKonusu: metinYaAlNull(formData, "davaKonusu"),
      konu,
      turId,
      yargiKoluId,
      muvekkilSifati,
      muvekkilSifatiId,
      muvekkilSifatiDiger,
      hukukiIliskiTuruId,
      davaTuruId,
      talepSonucu,
      ...(talepSonucu && formData.has("talepKalemleriJson") && { talepKalemleri: talepKalemleriAl(formData, talepSonucu.split("\n").length) }),
      durusmaTarihi: durusmaTarihiHam ? new Date(durusmaTarihiHam) : null,
      uyusmazlikGrubuId,
      durumId,
      acilisTarihi: new Date(),
      muvekkiller: {
        create: musteriIdleri.map((musteriId) => ({ musteriId })),
      },
      karsiTaraflar: {
        create: karsiTarafIdleri.map((karsiTarafId) => ({ karsiTarafId })),
      },
    },
  });

  const ekListe = ekNumaralariniOku(metinYaAlNull(formData, EK_NUMARA_ANAHTARI));
  if (ekListe.length > 0) {
    const kisi = await mevcutKullanici();
    await prisma.$transaction((tx) => ekNumaralariniYaz(tx, dosya.id, ekListe, kisi?.adSoyad ?? null));
  }

  // "Bağlı dosya oluştur" ile açıldıysa seçilen role göre (alt / üst / yalnız bağlı) bağlanır.
  // Bağlanamazsa (ör. o arada başka biri dosyayı alt yaptıysa) dosya yine de oluşmuş olur.
  const bagliDosyaId = metinYaAlNull(formData, "bagliDosyaId");
  const rol = metinYaAlNull(formData, "baglantiRolu");
  if (bagliDosyaId && (rol === "ALT" || rol === "ANA" || rol === "BILMIYORUM")) {
    try {
      await dosyalariBagla(dosya.id, bagliDosyaId, rol);
    } catch {
      // dosya bağsız kalır; Dosya Ağacı > "Mevcut dosyayı bağla" ile sonra bağlanabilir
    }
  }

  revalidatePath("/kokpit/dava-dosyalari");
  redirect(`/kokpit/dava-dosyalari/${dosya.id}`);
}

export async function davaDosyasiGuncelle(
  id: string,
  _oncekiDurum: DavaDosyasiSonucu,
  formData: FormData,
): Promise<DavaDosyasiSonucu> {
  const musteriIdleri = musteriIdleriniAl(formData);
  const davaTuruId = await manuelSecenekIdCozumle(formData, "davaTuruId", "yeniDavaTuruEtiketi", "dava_turu", metinYaAlNull(formData, "davaTuruUstId"));
  const talepSonucu = talepSonucuAl(formData);
  const gonderilenAlanlar = formVerileriniAl(formData);
  const gonderilenTalepMaddeleri = formData.getAll("talepMaddeleri").map(String);

  if (musteriIdleri.length === 0) {
    return {
      hata: "En az bir müvekkil seçilmelidir.",
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
    };
  }

  if (!metinYaAlNull(formData, "davaKonusu")) {
    return {
      hata: "Dava konusu kısaca yazılmalıdır (ör. Tasarrufun iptali, Kira tespit, Menfi tespit, İstirdat).",
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
    };
  }

  const karsiTarafIdleri = await karsiTarafIdleriniCozumle(formData, musteriIdleri);
  const hukukiIliskiTuruId = await hukukiIliskiTuruIdCozumle(formData);
  const durusmaTarihiHam = metinYaAlNull(formData, "durusmaTarihi");
  // Form Duzeni'nde gizlenen alanlar formda hic render edilmez; bunlarin
  // mevcut degerleri update'te DOKUNULMADAN korunur (bkz. "gorunenAlanlar").
  const gorunen = new Set(formData.getAll("gorunenAlanlar").map(String));
  const g = (alan: string) => gorunen.has(alan);
  const davaTuru = davaTuruId ? await prisma.secenekDegeri.findUnique({ where: { id: davaTuruId } }) : null;
  const sinif = g("dosyaSinifi") ? await dosyaSinifiniAl(formData) : null;
  const mevcut = await prisma.davaDosyasi.findUniqueOrThrow({
    where: { id },
    select: { turId: true, konu: true, birimAdi: true, dosyaNo: true },
  });
  const kimlikHatasi =
    dosyaKimligiHatasi(
      g("birimAdi") ? metinYaAlNull(formData, "birimAdi") : null,
      g("dosyaNo") ? metinYaAlNull(formData, "dosyaNo") : null,
      mevcut,
    ) ?? (g("dosyaNo") && formData.has(EK_NUMARA_ANAHTARI) ? ekNumaraHatasi(ekNumaralariniOku(metinYaAlNull(formData, EK_NUMARA_ANAHTARI))) : null) ??
    (g("birimAdi") ? await birimKatalogHatasi(metinYaAlNull(formData, "birimAdi"), mevcut.birimAdi) : null);
  if (kimlikHatasi) {
    return {
      hata: kimlikHatasi,
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
    };
  }
  const hukukiKonu =
    g("hukukiIliskiTuruId") && hukukiIliskiTuruId
      ? await prisma.secenekDegeri.findUnique({ where: { id: hukukiIliskiTuruId }, select: { etiket: true } })
      : null;
  const yeniDavaKonusu = g("davaKonusu") ? metinYaAlNull(formData, "davaKonusu") : null;
  const konu =
    yeniDavaKonusu ??
    hukukiKonu?.etiket ??
    (g("davaTuruId")
      ? (davaTuru?.etiket ?? (await dosyaTuruEtiketi(sinif?.turId ?? mevcut.turId ?? (await varsayilanTurIdGetir()))))
      : mevcut.konu);

  // Iyimser kilitleme: form acildiginda gorulen surum. Alan yoksa/bozuksa
  // (eski sekme, elle gonderim) kontrol atlanmaz, cakisma sayilir.
  const gonderilenSurum = Number(formData.get("surum"));

  // DIKKAT: durumId/acilisTarihi/uyusmazlikGrubuId/kapanisTarihi/
  // sorumluAvukatId/aciklama/icraAltTuruId/bagliOlduguDosyaId
  // BILEREK bu update'e dahil DEGIL - sadelestirilmis formda artik hic
  // toplanmiyorlar, update data'sinda olmayan bir alan Prisma tarafindan
  // DOKUNULMADAN oldugu gibi birakilir (silinmez/sifirlanmaz).
  const cakismaSurumu = await prisma.$transaction(async (tx) => {
    // Kontrol ve yazma TEK sorguda (where'deki surum) - arada baska bir
    // kayit araya giremez. count 0 ise surum degismistir, hicbir sey yazilmaz.
    const guncellenen = await tx.davaDosyasi.updateMany({
      where: { id, surum: Number.isInteger(gonderilenSurum) ? gonderilenSurum : -1 },
      data: {
        ...(g("buroNo") && { buroNo: metinYaAlNull(formData, "buroNo") }),
        ...(g("dosyaNo") && { dosyaNo: metinYaAlNull(formData, "dosyaNo") }),
        ...(g("birimAdi") && { birimAdi: metinYaAlNull(formData, "birimAdi") }),
        ...(g("davaKonusu") && { davaKonusu: metinYaAlNull(formData, "davaKonusu") }),
        konu,
        ...(sinif && {
          turId: sinif.turId,
          yargiKoluId: sinif.yargiKoluId,
          muvekkilSifati: sinif.muvekkilSifati,
          muvekkilSifatiId: sinif.muvekkilSifatiId,
          muvekkilSifatiDiger: sinif.muvekkilSifatiDiger,
        }),
        ...(g("hukukiIliskiTuruId") && { hukukiIliskiTuruId }),
        ...(g("davaTuruId") && { davaTuruId }),
        ...(g("talepSonucu") && { talepSonucu, talepKalemleri: talepSonucu && formData.has("talepKalemleriJson") ? talepKalemleriAl(formData, talepSonucu.split("\n").length) : [] }),
        ...(g("durusmaTarihi") && { durusmaTarihi: durusmaTarihiHam ? new Date(durusmaTarihiHam) : null }),
        surum: { increment: 1 },
      },
    });
    if (guncellenen.count === 0) {
      const mevcut = await tx.davaDosyasi.findUnique({ where: { id }, select: { surum: true } });
      if (!mevcut) throw new Error("Dosya bulunamadı (silinmiş olabilir).");
      return mevcut.surum;
    }

    if (g("dosyaNo") && formData.has(EK_NUMARA_ANAHTARI)) {
      const kisi = await mevcutKullanici();
      await ekNumaralariniYaz(tx, id, ekNumaralariniOku(metinYaAlNull(formData, EK_NUMARA_ANAHTARI)), kisi?.adSoyad ?? null);
    }

    await tx.dosyaMuvekkili.deleteMany({ where: { dosyaId: id, musteriId: { notIn: musteriIdleri } } });
    for (const musteriId of musteriIdleri) {
      await tx.dosyaMuvekkili.upsert({
        where: { dosyaId_musteriId: { dosyaId: id, musteriId } },
        update: {},
        create: { dosyaId: id, musteriId },
      });
    }
    await tx.dosyaKarsiTarafi.deleteMany({ where: { dosyaId: id, karsiTarafId: { notIn: karsiTarafIdleri } } });
    for (const karsiTarafId of karsiTarafIdleri) {
      await tx.dosyaKarsiTarafi.upsert({
        where: { dosyaId_karsiTarafId: { dosyaId: id, karsiTarafId } },
        update: {},
        create: { dosyaId: id, karsiTarafId },
      });
    }
    return null;
  });

  if (cakismaSurumu !== null) {
    return {
      hata:
        "Bu dosya siz düzenlerken başka biri tarafından değiştirildi. Yazdıklarınız korundu ama kaydedilmedi. " +
        "Dosyayı yeni sekmede açıp güncel halini kontrol edin; yine de sizin değerlerinizle kaydetmek " +
        "isterseniz Kaydet'e tekrar basın (diğer kişinin değişikliklerinin üzerine yazılır).",
      gonderilenAlanlar,
      gonderilenMusteriIdleri: musteriIdleri,
      gonderilenTalepMaddeleri,
      guncelSurum: cakismaSurumu,
    };
  }

  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${id}`);
  redirect(`/kokpit/dava-dosyalari/${id}`);
}

async function davaDosyasiSilIc(id: string, sifre?: string, paraTrafiginiDeSil = false, sifreDogrulandi = false) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }
  if (paraTrafiginiDeSil && !sistemYoneticisiMi(kullanici.rol)) {
    throw new Error("Para trafiği kayıtlarını silme yetkisi yalnızca sistem yöneticisindedir.");
  }
  if (!sifreDogrulandi) await silmeSifresiniDogrula(sifre);

  // Finansal kaydi olan bir dosya artik dogrudan silinemez - yanlislikla
  // gercek para hareketi/masraf/alacak kaydini yok etmemek icin. Bunun
  // yerine dosya "Kapalı"/"Arşiv" durumuna alinarak (mevcut durum alani
  // uzerinden) arsivlenir; finansal kayitlar hep gecmiste durur.
  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id },
    select: {
      _count: {
        select: {
          masraflar: true,
          karsiTarafAlacaklari: true,
          paraTrafigiKayitlari: true,
          paraTrafigiDagitimlari: true,
          finansHareketleri: true,
          altDosyalar: true,
          hacizRaporlari: true,
          cariHareketleri: true,
        },
      },
    },
  });
  if (!dosya) return;
  if (dosya._count.altDosyalar > 0) {
    throw new Error("Bu dosyanın alt dosyaları var. Önce alt dosyaları ana dosyadan ayırın.");
  }
  let { paraTrafigiKayitlari, paraTrafigiDagitimlari } = dosya._count;
  const { masraflar, karsiTarafAlacaklari, finansHareketleri, hacizRaporlari, cariHareketleri } = dosya._count;
  // Sistem yoneticisi secenegi: yalnizca BU dosyaya ait para trafigi kayitlari
  // silinir. Baska dosyalarla da iliskili (ortak) bir kayit varsa islem durur.
  let silinecekParaTrafigiIdleri: string[] = [];
  if (paraTrafiginiDeSil) {
    const bagli = await prisma.musteriParaTrafigi.findMany({
      where: { dosyalar: { some: { dosyaId: id } } },
      select: { id: true, dosyalar: { select: { dosyaId: true } } },
    });
    if (bagli.some((k) => k.dosyalar.some((d) => d.dosyaId !== id))) {
      throw new Error(
        "Dosyaya bağlı para trafiği kayıtlarından bazıları başka dosyalarla ortak; bunlar silinemez. Önce ilgili kayıtları ayırın.",
      );
    }
    silinecekParaTrafigiIdleri = bagli.map((k) => k.id);
    paraTrafigiKayitlari = 0;
    paraTrafigiDagitimlari = 0;
  }
  if (
    masraflar > 0 ||
    karsiTarafAlacaklari > 0 ||
    paraTrafigiKayitlari > 0 ||
    paraTrafigiDagitimlari > 0 ||
    finansHareketleri > 0 ||
    cariHareketleri > 0
  ) {
    throw new Error(
      "Bu dosyada finansal kayıt var, silinemez. Önce durumunu \"Kapalı\" veya \"Arşiv\" yaparak arşivleyin.",
    );
  }

  if (hacizRaporlari > 0) {
    throw new Error("Bu dosyaya bağlı haciz raporu var. Önce haciz raporlarını silin.");
  }

  await prisma.$transaction([
    ...(silinecekParaTrafigiIdleri.length > 0
      ? [prisma.musteriParaTrafigi.deleteMany({ where: { id: { in: silinecekParaTrafigiIdleri } } })]
      : []),
    prisma.davaDosyasi.delete({ where: { id } }),
  ]);
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath("/kokpit/finans/musteri-iliskileri");
}

export async function paraTrafigiSilmeSecenegiVarMi(): Promise<boolean> {
  const kullanici = await mevcutKullanici();
  return Boolean(kullanici && sistemYoneticisiMi(kullanici.rol));
}

// Canli ortamda (production) Server Action'dan firlatilan Error mesajlari
// istemciye maskelenerek ("Minified React error #441") gider; sifre hatasi
// gibi beklenen durumlarin okunur gorunmesi icin hata sonuc olarak doner.
export async function davaDosyasiSil(
  id: string,
  sifre?: string,
  paraTrafiginiDeSil = false,
): Promise<{ hata?: string }> {
  try {
    await davaDosyasiSilIc(id, sifre, paraTrafiginiDeSil);
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Silme işlemi başarısız oldu." };
  }
}

// ---- Toplu islemler (Dosyalar listesinde secilen dosyalar) ----
const TOPLU_SINIR = 200;

// Tek sifre dogrulamasiyla secili dosyalari siler. Alt dosyalar once silinir; silinemeyenler
// (finansal kaydi olan, alt dosyasi bulunan vb.) nedenleriyle birlikte dondurulur.
export async function davaDosyalariTopluSil(
  idler: string[],
  sifre?: string,
): Promise<{ hata?: string; silinen: number; hatalar: { id: string; hata: string }[] }> {
  try {
    const kullanici = await mevcutKullanici();
    if (!kullanici || !silebilirMi(kullanici.rol)) throw new Error("Bu işlem için yetkiniz yok.");
    if (idler.length === 0 || idler.length > TOPLU_SINIR) throw new Error(`En fazla ${TOPLU_SINIR} dosya seçilebilir.`);
    await silmeSifresiniDogrula(sifre);
    const kayitlar = await prisma.davaDosyasi.findMany({ where: { id: { in: idler } }, select: { id: true, anaDosyaId: true } });
    // Alt dosyalar (anaDosyaId dolu) ana dosyalardan once silinir.
    const sirali = [...kayitlar].sort((a, b) => Number(Boolean(b.anaDosyaId)) - Number(Boolean(a.anaDosyaId)));
    let silinen = 0;
    const hatalar: { id: string; hata: string }[] = [];
    for (const k of sirali) {
      try {
        await davaDosyasiSilIc(k.id, undefined, false, true);
        silinen++;
      } catch (e) {
        hatalar.push({ id: k.id, hata: e instanceof Error ? e.message : "silinemedi" });
      }
    }
    revalidatePath("/kokpit/dava-dosyalari");
    return { silinen, hatalar };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Toplu silme başarısız oldu.", silinen: 0, hatalar: [] };
  }
}

export async function davaDosyalariTopluDurum(idler: string[], durumId: string): Promise<{ hata?: string; mesaj?: string }> {
  try {
    const kullanici = await mevcutKullanici();
    if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
    if (idler.length === 0 || idler.length > TOPLU_SINIR) throw new Error(`En fazla ${TOPLU_SINIR} dosya seçilebilir.`);
    const durum = await prisma.secenekDegeri.findUnique({ where: { id: durumId }, select: { etiket: true } });
    if (!durum) throw new Error("Durum bulunamadı.");
    const sonuc = await prisma.davaDosyasi.updateMany({ where: { id: { in: idler } }, data: { durumId, surum: { increment: 1 } } });
    revalidatePath("/kokpit/dava-dosyalari");
    return { mesaj: `${sonuc.count} dosyanın durumu “${durum.etiket}” yapıldı.` };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

export async function davaDosyalariTopluSorumlu(idler: string[], avukatId: string | null): Promise<{ hata?: string; mesaj?: string }> {
  try {
    const kullanici = await mevcutKullanici();
    if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
    if (idler.length === 0 || idler.length > TOPLU_SINIR) throw new Error(`En fazla ${TOPLU_SINIR} dosya seçilebilir.`);
    if (avukatId) {
      const a = await prisma.kullanici.findUnique({ where: { id: avukatId }, select: { aktifMi: true } });
      if (!a?.aktifMi) throw new Error("Avukat bulunamadı.");
    }
    const sonuc = await prisma.davaDosyasi.updateMany({ where: { id: { in: idler } }, data: { sorumluAvukatId: avukatId, surum: { increment: 1 } } });
    revalidatePath("/kokpit/dava-dosyalari");
    return { mesaj: `${sonuc.count} dosyanın sorumlu avukatı ${avukatId ? "atandı" : "kaldırıldı"}.` };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

// "Paneli düzenle" ile dosya detayindaki kartlardan yapilan tekil alan
// guncellemeleri. Yalnizca izin verilen alanlar degistirilebilir; tur
// Dava degilse yargi kolu temizlenir, Dava Turu degisince Konu (baslik)
// yeniden uretilir (bkz. davaDosyasiGuncelle ile ayni kural).
const DETAY_DUZENLENEBILIR_ALANLAR = [
  "turId", "yargiKoluId", "durumKoduId", "durumGidisSayisi", "durumDiger", "muvekkilSifatiId", "hukukiIliskiTuruId", "davaTuruId",
  "birimAdi", "davaKonusu", "buroNo", "dosyaNo", "talepSonucu", "durusmaTarihi",
];

// Listeden sıfat seçme ya da yeni sıfat yazma (yeni yazılan listeye kalıcı eklenir; Ayarlar > Seçenek
// Listeleri'nden düzeltilebilir). Eski sıfat değişikliği kayıtlı veriyi bozmaz; yalnız bu dosyanın sıfatı değişir.
export async function muvekkilSifatiniAyarla(dosyaId: string, secimId: string, yeniEtiket: string) {
  const fd = new FormData();
  fd.set("muvekkilSifatiId", secimId);
  fd.set("yeniEtiket", yeniEtiket);
  const id = await manuelSecenekIdCozumle(fd, "muvekkilSifatiId", "yeniEtiket", "muvekkil_sifati");
  if (!id) throw new Error("Sıfat seçin ya da yazın.");
  await dosyaAlanlariniGuncelle(dosyaId, { muvekkilSifatiId: id });
  revalidatePath("/kokpit/dava-dosyalari");
}

// Dosya Kapağı'ndan yalnız karşı tarafların yerinde düzenlenmesi (ana formla aynı çözümleme).
// Kaldırılan karşı tarafın kaydı silinmez, yalnız bu dosyayla bağı kalkar.
export async function dosyaKarsiTaraflariniAyarla(dosyaId: string, formData: FormData): Promise<{ hata?: string; onceki?: string[] }> {
  try {
    if (!(await mevcutKullanici())) throw new Error("Bu işlem için yetkiniz yok.");
    const dosya = await prisma.davaDosyasi.findUniqueOrThrow({
      where: { id: dosyaId },
      select: { muvekkiller: { select: { musteriId: true } }, karsiTaraflar: { select: { karsiTarafId: true } } },
    });
    if (formData.has("yeniKarsiTarafAdlari") && dosya.muvekkiller.length === 0) {
      throw new Error("Yeni karşı taraf eklemek için önce dosyaya müvekkil bağlayın.");
    }
    const idler = await karsiTarafIdleriniCozumle(formData, dosya.muvekkiller.map((m) => m.musteriId));
    await prisma.$transaction(async (tx) => {
      await tx.dosyaKarsiTarafi.deleteMany({ where: { dosyaId, karsiTarafId: { notIn: idler } } });
      for (const karsiTarafId of idler) {
        await tx.dosyaKarsiTarafi.upsert({
          where: { dosyaId_karsiTarafId: { dosyaId, karsiTarafId } },
          update: {},
          create: { dosyaId, karsiTarafId },
        });
      }
      await tx.davaDosyasi.update({ where: { id: dosyaId }, data: { surum: { increment: 1 } } });
    });
    revalidatePath("/kokpit/dava-dosyalari");
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
    return { onceki: dosya.karsiTaraflar.map((k) => k.karsiTarafId) };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

// Dosya Kapağı'ndan yalnız müvekkillerin yerinde değiştirilmesi.
// Dosyada para kaydı varsa mevcut müvekkil çıkarılamaz: kayıtlar sahipsiz kalır ya da başka müvekkile kayar.
export async function dosyaMuvekkilleriniAyarla(dosyaId: string, musteriIdleri: string[]): Promise<{ hata?: string; onceki?: string[] }> {
  try {
    if (!(await mevcutKullanici())) throw new Error("Bu işlem için yetkiniz yok.");
    const idler = [...new Set(musteriIdleri.filter(Boolean))];
    const dosya = await prisma.davaDosyasi.findUniqueOrThrow({
      where: { id: dosyaId },
      select: {
        muvekkiller: { select: { musteriId: true } },
        cmkEki: { select: { muvekkilAdi: true } },
        _count: {
          select: {
            cariHareketleri: true, masraflar: true, paraGirisleri: true, paraTrafigiKayitlari: true,
            cariTahakkuklari: true, cariDagitimlari: true, paraTrafigiDagitimlari: true,
            anlasmalar: true, karsiTarafAlacaklari: true, finansHareketleri: true,
          },
        },
      },
    });
    if (idler.length === 0 && !dosya.cmkEki) throw new Error("En az bir müvekkil seçilmelidir.");
    const onceki = dosya.muvekkiller.map((m) => m.musteriId);
    if (onceki.some((id) => !idler.includes(id)) && Object.values(dosya._count).some((n) => n > 0)) {
      throw new Error("Bu dosyada para kaydı var; mevcut müvekkil buradan çıkarılamaz. Yeni müvekkil ekleyebilirsiniz.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.dosyaMuvekkili.deleteMany({ where: { dosyaId, musteriId: { notIn: idler } } });
      for (const musteriId of idler) {
        await tx.dosyaMuvekkili.upsert({
          where: { dosyaId_musteriId: { dosyaId, musteriId } },
          update: {},
          create: { dosyaId, musteriId },
        });
      }
      await tx.davaDosyasi.update({ where: { id: dosyaId }, data: { surum: { increment: 1 } } });
    });
    revalidatePath("/kokpit/dava-dosyalari");
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
    return { onceki };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

// Seçim listesi yalnız düzenleme açılınca yüklenir.
export async function muvekkilSecenekleriGetir(): Promise<{ id: string; adSoyadUnvan: string }[]> {
  if (!(await mevcutKullanici())) throw new Error("Bu işlem için yetkiniz yok.");
  return (await musterileriListele()).map((m) => ({ id: m.id, adSoyadUnvan: m.adSoyadUnvan }));
}

export async function dosyaAlanlariniGuncelle(dosyaId: string, degerler: Record<string, string>) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");

  // Yapboz zorunlu alanlar: aşama değişiyorsa engelleyen boş alan varsa durdur, görev alanları için görev aç.
  if (degerler.durumKoduId !== undefined && degerler.durumKoduId.trim()) {
    const engel = await zorunluIlerlemeHatasi(dosyaId);
    if (engel) throw new Error(engel);
    await zorunluGorevleriniEsitle(dosyaId, true);
  }

  const data: Record<string, unknown> = {};
  for (const [alan, ham] of Object.entries(degerler)) {
    if (!DETAY_DUZENLENEBILIR_ALANLAR.includes(alan)) {
      throw new Error("Bu alan buradan değiştirilemez.");
    }
    const deger = ham.trim();
    if (alan === "birimAdi" || alan === "dosyaNo") {
      const mevcutKimlik = await prisma.davaDosyasi.findUnique({
        where: { id: dosyaId },
        select: { birimAdi: true, dosyaNo: true },
      });
      const hata = dosyaKimligiHatasi(
        alan === "birimAdi" ? deger || null : null,
        alan === "dosyaNo" ? deger || null : null,
        mevcutKimlik ?? undefined,
      );
      if (hata) throw new Error(hata);
      if (alan === "birimAdi") {
        const katalogHatasi = await birimKatalogHatasi(deger || null, mevcutKimlik?.birimAdi);
        if (katalogHatasi) throw new Error(katalogHatasi);
      }
    }
    switch (alan) {
      case "muvekkilSifatiId": {
        if (!deger) throw new Error("Müvekkil sıfatı boş bırakılamaz.");
        const sifat = await prisma.secenekDegeri.findUnique({ where: { id: deger }, select: { kod: true } });
        if (!sifat) throw new Error("Müvekkil sıfatı bulunamadı.");
        data.muvekkilSifatiId = deger;
        data.muvekkilSifati = sifatEnumuYaz(sifat.kod);
        data.muvekkilSifatiDiger = null;
        break;
      }
      case "turId":
        if (!deger) throw new Error("Tür boş bırakılamaz.");
        data.turId = deger;
        break;
      case "davaTuruId": {
        if (!deger) throw new Error("Dava Türü boş bırakılamaz.");
        const davaTuru = await prisma.secenekDegeri.findUnique({ where: { id: deger } });
        if (!davaTuru) throw new Error("Dava Türü bulunamadı.");
        data.davaTuruId = deger;
        const mevcutKonu = await prisma.davaDosyasi.findUnique({
          where: { id: dosyaId },
          select: { davaKonusu: true, hukukiIliskiTuruId: true },
        });
        if (!mevcutKonu?.davaKonusu && !mevcutKonu?.hukukiIliskiTuruId) data.konu = davaTuru.etiket;
        break;
      }
      case "davaKonusu":
        data.davaKonusu = deger || null;
        if (deger) data.konu = deger;
        else {
          // Konu kaldırılıyorsa (yanlış giriş) başlıkta eski metin kalmasın.
          const eski = await prisma.davaDosyasi.findUnique({
            where: { id: dosyaId },
            select: { davaKonusu: true, konu: true, hukukiIliskiTuru: { select: { etiket: true } }, davaTuru: { select: { etiket: true } }, tur: { select: { etiket: true } } },
          });
          if (eski?.davaKonusu && eski.konu === eski.davaKonusu) {
            data.konu = eski.hukukiIliskiTuru?.etiket ?? eski.davaTuru?.etiket ?? eski.tur?.etiket ?? "—";
          }
        }
        break;
      case "hukukiIliskiTuruId": {
        data.hukukiIliskiTuruId = deger || null;
        if (deger) {
          const konu = await prisma.secenekDegeri.findUnique({ where: { id: deger }, select: { etiket: true } });
          if (konu) data.konu = konu.etiket;
        }
        break;
      }
      case "yargiKoluId":
        data[alan] = deger || null;
        break;
      case "durumGidisSayisi": {
        const n = Number.parseInt(deger, 10);
        data.durumGidisSayisi = Number.isFinite(n) && n >= 1 ? Math.min(n, 20) : null;
        break;
      }
      case "durumDiger":
        data.durumDiger = deger ? deger.slice(0, 80) : null;
        break;
      case "durusmaTarihi":
        data.durusmaTarihi = deger ? new Date(deger) : null;
        if (data.durusmaTarihi) {
          const engel = durusmaTarihiHatasi(data.durusmaTarihi as Date);
          if (engel) throw new Error(engel);
        }
        break;
      case "talepSonucu":
        data.talepSonucu =
          deger.split("\n").map((m) => m.trim()).filter(Boolean).join("\n") || null;
        break;
      default:
        data[alan] = deger || null;
    }
  }

  // Tur Dava degilse yargi kolu anlamsizdir.
  const turId =
    (data.turId as string | undefined) ??
    (await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { turId: true } }))?.turId;
  if (turId) {
    const tur = await prisma.secenekDegeri.findUnique({ where: { id: turId }, select: { kod: true } });
    if (tur && tur.kod !== "dava_dosyasi") data.yargiKoluId = null;
    // Tur ya da sifat bu kayitta degisiyorsa Dava + Borclu kombinasyonu engellenir
    // (eski kayitlarda yalniz baska bir alan duzenlenirken engellenmez).
    if (data.turId !== undefined || data.muvekkilSifatiId !== undefined) {
      const sifatId =
        (data.muvekkilSifatiId as string | undefined) ??
        (await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { muvekkilSifatiId: true } }))?.muvekkilSifatiId;
      const sifat = sifatId
        ? await prisma.secenekDegeri.findUnique({ where: { id: sifatId }, select: { kod: true } })
        : null;
      // Eski otomatik "alacakli" degeri yalniz tur degisirken engel olmaz (zaten "Belirtilmemis" gorunur).
      if (data.muvekkilSifatiId !== undefined || sifat?.kod !== "alacakli") sifatTurUyumunuDenetle(tur?.kod, sifat?.kod);
    }
  }

  // surum artar: ayni anda ana formu acik tutan biri kaydederken bu
  // degisikligi sessizce ezmesin, cakisma uyarisi alsin.
  await prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { ...data, surum: { increment: 1 } } });
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// "Yeni Esas" secimi: dosyanin mevcut turunu (esas no, son durum, gidis) gecmise
// yazar, dosyayi yeni tura gecirir (istege bagli yeni esas no ile) ve durumu
// secilen Yeni Esas koduna ceker. Surec cizgisi bu andan itibaren yeni tur
// olarak ilerler.
export type DurumTuruKaydi = {
  tur: number;
  dosyaNo: string | null;
  durum: string | null;
  gidis: number | null;
  neden: string;
  yeniDosyaNo: string | null;
  tarih: string;
};

export async function yeniEsasTuruBaslat(dosyaId: string, girdi: { durumKoduId: string; yeniDosyaNo: string }) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");

  const hedef = await prisma.secenekDegeri.findUnique({
    where: { id: girdi.durumKoduId },
    select: { kod: true, etiket: true },
  });
  if (!hedef || !hedef.kod.startsWith("yeni_esas")) throw new Error("Geçersiz durum.");

  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id: dosyaId },
    select: {
      dosyaNo: true,
      birimAdi: true,
      durumDiger: true,
      durumGidisSayisi: true,
      durumTurGecmisi: true,
      durumKodu: { select: { etiket: true } },
    },
  });
  if (!dosya) throw new Error("Dosya bulunamadı.");

  const yeniNo = girdi.yeniDosyaNo.trim();
  if (yeniNo) {
    const hata = dosyaKimligiHatasi(null, yeniNo, { birimAdi: dosya.birimAdi, dosyaNo: dosya.dosyaNo });
    if (hata) throw new Error(hata);
  }

  const gecmis = Array.isArray(dosya.durumTurGecmisi) ? (dosya.durumTurGecmisi as DurumTuruKaydi[]) : [];
  const kayit: DurumTuruKaydi = {
    tur: gecmis.length + 1,
    dosyaNo: dosya.dosyaNo,
    durum: dosya.durumKodu?.etiket ?? null,
    gidis: dosya.durumGidisSayisi,
    neden: hedef.etiket,
    yeniDosyaNo: yeniNo || null,
    tarih: new Date().toISOString(),
  };

  await prisma.davaDosyasi.update({
    where: { id: dosyaId },
    data: {
      durumKoduId: girdi.durumKoduId,
      durumGidisSayisi: null,
      durumDiger: null,
      durumTurGecmisi: [...gecmis, kayit],
      ...(yeniNo ? { dosyaNo: yeniNo } : {}),
      surum: { increment: 1 },
    },
  });
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Dosya agaci: bir dosyayi baska bir dosyanin ALT dosyasi yapar (ya da
// anaDosyaId=null ile ayirir). Tek seviye kurali: ana dosya olacak dosya
// kendisi alt dosya olamaz, alt dosyasi olan bir dosya baskasinin altina
// alinamaz. Alt sira no ana dosya icinde en buyuk numara + 1 olarak verilir.
export async function anaDosyaBagla(dosyaId: string, anaDosyaId: string | null) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");

  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id: dosyaId },
    select: { id: true, anaDosyaId: true, _count: { select: { altDosyalar: true } } },
  });
  if (!dosya) throw new Error("Dosya bulunamadı.");

  if (anaDosyaId === null) {
    await prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { anaDosyaId: null, altSiraNo: null } });
  } else {
    if (anaDosyaId === dosyaId) throw new Error("Bir dosya kendi ana dosyası olamaz.");
    if (dosya._count.altDosyalar > 0) {
      throw new Error("Bu dosyanın kendi alt dosyaları var, başka bir dosyanın altına alınamaz.");
    }
    const ana = await prisma.davaDosyasi.findUnique({
      where: { id: anaDosyaId },
      select: { id: true, anaDosyaId: true },
    });
    if (!ana) throw new Error("Ana dosya bulunamadı.");
    if (ana.anaDosyaId) throw new Error("Seçilen dosya zaten başka bir dosyanın alt dosyası.");
    if (dosya.anaDosyaId === anaDosyaId) return;

    await prisma.$transaction(async (tx) => {
      // Ayni ana dosyaya ayni anda iki alt dosya baglanirsa ikisi de ayni
      // "en buyuk + 1" degerini okuyup ayni sira no'yu alirdi - ana dosya
      // basina serilestir (kilit transaction bitince kendiliginden kalkar).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"alt-sira:" + anaDosyaId}))`;
      const enBuyuk = await tx.davaDosyasi.aggregate({
        where: { anaDosyaId },
        _max: { altSiraNo: true },
      });
      await tx.davaDosyasi.update({
        where: { id: dosyaId },
        data: { anaDosyaId, altSiraNo: (enBuyuk._max.altSiraNo ?? 0) + 1 },
      });
    });
  }

  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  if (anaDosyaId) revalidatePath(`/kokpit/dava-dosyalari/${anaDosyaId}`);
  if (dosya.anaDosyaId) revalidatePath(`/kokpit/dava-dosyalari/${dosya.anaDosyaId}`);
  revalidatePath("/kokpit/finans/musteri-iliskileri");
}

// Tek "Dosyalari bagla" akisi: ANA = bu dosya ana olur (secilen onun alt
// dosyasi olur), ALT = bu dosya secilen dosyanin altina girer, BILMIYORUM =
// yalniz "bagli dosya" isareti konur (hiyerarsi sonra belirlenebilir).
export async function dosyalariBagla(dosyaId: string, digerDosyaId: string, rol: "ANA" | "ALT" | "BILMIYORUM") {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  if (dosyaId === digerDosyaId) throw new Error("Bir dosya kendine bağlanamaz.");

  if (rol === "ANA") {
    await anaDosyaBagla(digerDosyaId, dosyaId);
  } else if (rol === "ALT") {
    await anaDosyaBagla(dosyaId, digerDosyaId);
  } else {
    const diger = await prisma.davaDosyasi.findUnique({ where: { id: digerDosyaId }, select: { id: true } });
    if (!diger) throw new Error("Seçilen dosya bulunamadı.");
    await prisma.davaDosyasi.update({
      where: { id: dosyaId },
      data: { bagliOlduguDosyaId: digerDosyaId, surum: { increment: 1 } },
    });
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
    revalidatePath(`/kokpit/dava-dosyalari/${digerDosyaId}`);
  }
}

export async function dosyaBaglantisiniKaldir(dosyaId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  await prisma.davaDosyasi.update({
    where: { id: dosyaId },
    data: { bagliOlduguDosyaId: null, surum: { increment: 1 } },
  });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

const GECERLI_YANSITMA_HEDEFLERI: MasrafYansitmaHedefi[] = ["MUVEKKIL", "BURO", "BORCLU"];

function yansitmaHedefiAl(formData: FormData): MasrafYansitmaHedefi {
  const ham = String(formData.get("yansitmaHedefi") ?? "MUVEKKIL") as MasrafYansitmaHedefi;
  return GECERLI_YANSITMA_HEDEFLERI.includes(ham) ? ham : "MUVEKKIL";
}

// Karsi taraf yalniz "Borclu" yansitmasinda anlamlidir (opsiyonel).
function masrafKarsiTarafiAl(formData: FormData): string | null {
  return yansitmaHedefiAl(formData) === "BORCLU" ? metinYaAlNull(formData, "karsiTarafId") : null;
}

export async function dosyaMasrafiEkle(dosyaId: string, formData: FormData) {
  const tarih = String(formData.get("tarih") ?? "");
  const cariKodId = String(formData.get("cariKodId") ?? "");
  const { turId, turElle } = await turAl(formData);
  const aciklama = String(formData.get("aciklama") ?? "").trim();
  const tutar = String(formData.get("tutar") ?? "");

  if (!tarih || !cariKodId || !turId || (!aciklama && turElle !== YOK_ADI) || !tutar) {
    throw new Error("Tarih, cari kod, tür, açıklama ve tutar alanları zorunludur.");
  }

  const yeni = await prisma.dosyaMasrafi.create({
    data: {
      dosyaId,
      cariKodId,
      turId,
      turElle,
      tarih: new Date(tarih),
      tarihTeyitGerekli: formData.get("tarihTeyit") === "1",
      mecra: String(formData.get("mecra") ?? "").trim() || null,
      personel: String(formData.get("personel") ?? "").trim() || null,
      aciklama,
      tutar,
      yansitmaHedefi: yansitmaHedefiAl(formData),
      karsiTarafId: masrafKarsiTarafiAl(formData),
      hesapId: await hesapIdAl(formData),
      karsiTahsil: karsiTahsilAl(formData),
      dekontBekleniyor: formData.get("dekontBekleniyor") === "1",
      izler: [izSatiri((await mevcutKullanici())?.adSoyad ?? "?", "Harcama girildi")],
    },
  });
  await karsiKararGoreviniEsitle(yeni.id);
  if (yeni.dekontBekleniyor) await dekontGoreviniEsitle(yeni.id);

  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Bloke Para gibi gecici tutulan bir kalemin gercek hayatta kalici bir
// masrafa donusmesi (or. arac yakalama avansi, arac yediemine cekilip
// icra mudurlugune bildirilirse artik geri alinamayabilir) gibi durumlar
// icin: kalem silinip yeniden girilmek yerine ayni satirin cari kodu/
// turu/tutari/aciklamasi duzenlenebilir - boylece tarihce/id korunur.
export async function dosyaMasrafiGuncelle(dosyaId: string, masrafId: string, formData: FormData) {
  const tarih = String(formData.get("tarih") ?? "");
  const cariKodId = String(formData.get("cariKodId") ?? "");
  const { turId, turElle } = await turAl(formData);
  const aciklama = String(formData.get("aciklama") ?? "").trim();
  const tutar = String(formData.get("tutar") ?? "");

  if (!tarih || !cariKodId || !turId || (!aciklama && turElle !== YOK_ADI) || !tutar) {
    throw new Error("Tarih, cari kod, tür, açıklama ve tutar alanları zorunludur.");
  }

  await regulasyonluMasrafEngeli(masrafId);
  await prisma.dosyaMasrafi.update({
    where: { id: masrafId },
    data: {
      cariKodId,
      turId,
      turElle,
      tarih: new Date(tarih),
      ...(formData.has("tarihTeyitForm") ? { tarihTeyitGerekli: formData.get("tarihTeyit") === "1" } : {}),
      ...(formData.has("mecra") ? { mecra: String(formData.get("mecra") ?? "").trim() || null } : {}),
      ...(formData.has("personel") ? { personel: String(formData.get("personel") ?? "").trim() || null } : {}),
      aciklama,
      tutar,
      yansitmaHedefi: yansitmaHedefiAl(formData),
      karsiTarafId: masrafKarsiTarafiAl(formData),
      ...(formData.has("hesapId") ? { hesapId: await hesapIdAl(formData) } : {}),
      ...(formData.has("karsiTahsil") ? { karsiTahsil: karsiTahsilAl(formData) } : {}),
      izler: { push: izSatiri((await mevcutKullanici())?.adSoyad ?? "?", "Harcama düzenlendi") },
    },
  });

  if (formData.has("karsiTahsil")) await karsiKararGoreviniEsitle(masrafId);

  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  redirect(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Listeden tek tikla "kime yansitilsin" degistirme (Muvekkil / Buro / Borclu).
export async function dosyaMasrafiYansitmaDegistir(id: string, dosyaId: string, hedef: MasrafYansitmaHedefi) {
  if (!GECERLI_YANSITMA_HEDEFLERI.includes(hedef)) throw new Error("Geçerli bir yansıtma hedefi seçin.");
  await regulasyonluMasrafEngeli(id);
  const kim = (await mevcutKullanici())?.adSoyad ?? "?";
  await prisma.dosyaMasrafi.update({
    where: { id },
    data: { yansitmaHedefi: hedef, izler: { push: izSatiri(kim, `Yansıtma ${hedef === "MUVEKKIL" ? "müvekkile" : hedef === "BURO" ? "büroya" : "karşı tarafa"} çevrildi`) } },
  });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/finans/musteri-iliskileri");
}

// Ayni muvekkile ait iki dosya arasinda avans aktarimi - bkz.
// DosyaAvansAktarimi model yorumu. `kaynakDosyaId` URL'den (bind) gelir; form
// hedef dosya, cari kod, tutar, tarih ve aciklamayi verir. Kaynaktaki
// mevcut bakiyeden fazlasi aktarilamaz (kaynak eksiye dusmesin).
export async function avansAktarimiEkle(kaynakDosyaId: string, formData: FormData) {
  const hedefDosyaId = String(formData.get("hedefDosyaId") ?? "");
  const cariKodId = String(formData.get("cariKodId") ?? "");
  const tarih = String(formData.get("tarih") ?? "");
  const aciklama = String(formData.get("aciklama") ?? "").trim();
  const tutarHam = String(formData.get("tutar") ?? "").replace(",", ".");
  const tutar = Number(tutarHam);

  if (!hedefDosyaId || !cariKodId || !tarih || !aciklama || !Number.isFinite(tutar) || tutar <= 0) {
    throw new Error("Hedef dosya, cari kod, tarih, tutar ve açıklama zorunludur.");
  }
  if (hedefDosyaId === kaynakDosyaId) {
    throw new Error("Kaynak ve hedef dosya aynı olamaz.");
  }

  const [kaynak, hedef] = await Promise.all([
    prisma.davaDosyasi.findUnique({ where: { id: kaynakDosyaId }, select: { muvekkiller: true } }),
    prisma.davaDosyasi.findUnique({ where: { id: hedefDosyaId }, select: { muvekkiller: true } }),
  ]);
  if (!kaynak || !hedef) throw new Error("Dosya bulunamadı.");
  const ortakMuvekkil = kaynak.muvekkiller.some((k) => hedef.muvekkiller.some((h) => h.musteriId === k.musteriId));
  if (!ortakMuvekkil) {
    throw new Error("Avans yalnızca aynı müvekkilin dosyaları arasında aktarılabilir.");
  }

  // Bakiye kontrolu ile kayit ARASINDA baska bir aktarim araya girmesin diye
  // kaynak dosya basina serilestirilir: kilit transaction bitene kadar
  // tutulur, ikinci aktarim ilkinin yazdigi kaydi gorerek bakiyeyi hesaplar.
  // (Bakiye okumasi kilidi tutan transaction'in disindaki baglantidan yapilir;
  // onceki aktarimlar kilit birakilmadan commit edildigi icin gorunurler.)
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"avans:" + kaynakDosyaId}))`;

    const ozet = await dosyaCariHesapOzeti(kaynakDosyaId);
    const satir = ozet.find((o) => o.cariKod.id === cariKodId);
    const mevcutBakiye = satir?.bakiye ?? 0;
    if (tutar > mevcutBakiye + 0.005) {
      throw new Error(
        `Kaynak dosyada seçilen cari kodda aktarılabilir bakiye yetersiz (mevcut: ${mevcutBakiye.toFixed(2)} TL).`,
      );
    }

    await tx.dosyaAvansAktarimi.create({
      data: {
        kaynakDosyaId,
        hedefDosyaId,
        cariKodId,
        tarih: new Date(tarih),
        tutar: tutar.toFixed(2),
        aciklama,
      },
    });
  });

  revalidatePath(`/kokpit/dava-dosyalari/${kaynakDosyaId}`);
  revalidatePath(`/kokpit/dava-dosyalari/${hedefDosyaId}`);
  revalidatePath("/kokpit/finans/musteri-iliskileri");
}

export async function avansAktarimiSil(id: string, dosyaId: string, sifre?: string) {
  await silmeSifresiniDogrula(sifre);
  await ekonomiYetkisiniDogrula();
  const aktarim = await prisma.dosyaAvansAktarimi.delete({ where: { id } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath(`/kokpit/dava-dosyalari/${aktarim.kaynakDosyaId}`);
  revalidatePath(`/kokpit/dava-dosyalari/${aktarim.hedefDosyaId}`);
  revalidatePath("/kokpit/finans/musteri-iliskileri");
}

export async function dosyaMasrafiSil(id: string, dosyaId: string, sifre?: string) {
  await silmeSifresiniDogrula(sifre);
  await ekonomiYetkisiniDogrula();

  await regulasyonluMasrafEngeli(id);
  await prisma.dosyaMasrafi.delete({ where: { id } });
  await harcamaGorevleriniKapat(id);
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Karsi Taraftan Alacak: muvekkil cari hesabindan (tasnif/masraf) BILEREK
// ayri bir mekanizma - bkz. KarsiTarafAlacagi model yorumu. Cebimizden
// para cikmaz, tersine karsi taraftan (borclu) beklenen bir tahsilattir.
function odemeBilgisiAl(formData: FormData) {
  const durum = String(formData.get("odemeDurumu") ?? "");
  const asama = asamaMi(durum) ? durum : null;
  // "ODENDI": asamasi secilmemis eski kayit oldugu gibi kalir.
  const tahsilEdildiMi = asama !== null || durum === "ODENDI";
  const tarih = String(formData.get("tahsilTarihi") ?? "");
  if (tahsilEdildiMi && tarih && !/^\d{4}-\d{2}-\d{2}$/.test(tarih)) throw new Error("Ödeme tarihi geçersiz.");
  const url = String(formData.get("dekontUrl") ?? "");
  const dekont = url.startsWith("https://")
    ? {
        dekontUrl: url,
        dekontAd: String(formData.get("dekontAd") ?? "").slice(0, 200),
        dekontTur: String(formData.get("dekontTur") ?? "").slice(0, 100),
      }
    : {};
  return {
    asama,
    tahsilEdildiMi,
    tarih: tahsilEdildiMi ? (tarih ? new Date(tarih) : new Date()) : null,
    dekont,
  };
}

// Odendi ama dekontu yoksa gorev acilir; dekont eklenince ya da odeme geri alininca gorev kapanir.
async function ilamDekontGoreviniEsitle(alacakId: string) {
  const kaynak = `ilam-dekont:${alacakId}`;
  const a = await prisma.karsiTarafAlacagi.findUnique({ where: { id: alacakId } });
  if (!a || !a.odemeAsamasi || a.dekontUrl) {
    await prisma.is.updateMany({
      where: { kaynak, durum: { not: "TAMAMLANDI" } },
      data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date() },
    });
    return;
  }
  if (await prisma.is.findFirst({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, select: { id: true } })) return;
  const k = await mevcutKullanici();
  if (!k) return;
  await prisma.is.create({
    data: {
      tur: "PARCA",
      baslik: `İlam ödemesinin dekontunu ekle: ${a.aciklama}`.slice(0, 180),
      aciklama: "Dosya Ekonomisi › Karşı taraf sekmesinde kaydın “Ödeme / düzelt” düğmesiyle dekontu ekleyin; görev kendiliğinden kapanır.",
      kaynak,
      dosyaId: a.dosyaId,
      sorumluId: k.kullaniciId,
      olusturanId: k.kullaniciId,
    },
  });
}

export async function karsiTarafAlacagiEkle(dosyaId: string, formData: FormData) {
  const tutar = String(formData.get("tutar") ?? "");
  const aciklama = String(formData.get("aciklama") ?? "").trim();

  if (!tutar || !aciklama) {
    throw new Error("Tutar ve açıklama alanları zorunludur.");
  }

  const odeme = odemeBilgisiAl(formData);
  // Para girisi (odendi) yalniz finans yetkilisinde.
  if (odeme.tahsilEdildiMi) await ekonomiYetkisiniDogrula();
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Oturum bulunamadı.");

  const kayit = await prisma.karsiTarafAlacagi.create({
    data: {
      dosyaId,
      tutar,
      aciklama,
      tahsilEdildiMi: odeme.tahsilEdildiMi,
      tahsilTarihi: odeme.tarih,
      odemeAsamasi: odeme.asama,
      ...odeme.dekont,
      izler: [izSatiri(kullanici.adSoyad, `kayıt açıldı${odeme.asama ? ` (${asamaKisaltmasi(odeme.asama)})` : ""}`)],
    },
  });
  await ilamDekontGoreviniEsitle(kayit.id);

  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Yanlis girilen tutar / aciklama / durum / tarih / dekont buradan duzeltilir.
export async function karsiTarafAlacagiGuncelle(id: string, dosyaId: string, formData: FormData): Promise<{ hata?: string }> {
  try {
    await ekonomiYetkisiniDogrula();
    const kullanici = await mevcutKullanici();
    if (!kullanici) throw new Error("Oturum bulunamadı.");
    const tutar = String(formData.get("tutar") ?? "");
    const aciklama = String(formData.get("aciklama") ?? "").trim();
    if (!tutar || !aciklama) throw new Error("Tutar ve açıklama alanları zorunludur.");
    const onceki = await prisma.karsiTarafAlacagi.findFirst({ where: { id, dosyaId } });
    if (!onceki) throw new Error("Kayıt bulunamadı.");
    const odeme = odemeBilgisiAl(formData);
    const degisen = [
      Number(tutar) !== Number(onceki.tutar) ? `tutar ${onceki.tutar} → ${tutar}` : "",
      aciklama !== onceki.aciklama ? `açıklama “${onceki.aciklama}” idi` : "",
      odeme.tahsilEdildiMi !== onceki.tahsilEdildiMi || odeme.asama !== onceki.odemeAsamasi
        ? odeme.tahsilEdildiMi
          ? `ödendi${odeme.asama ? ` (${asamaKisaltmasi(odeme.asama)})` : ""}`
          : "ödeme geri alındı"
        : "",
      onceki.tahsilTarihi && odeme.tarih && onceki.tahsilTarihi.getTime() !== odeme.tarih.getTime()
        ? `ödeme tarihi ${onceki.tahsilTarihi.toISOString().slice(0, 10)} → ${odeme.tarih.toISOString().slice(0, 10)}`
        : "",
      odeme.dekont.dekontUrl ? "dekont eklendi" : "",
    ].filter(Boolean);
    await prisma.karsiTarafAlacagi.update({
      where: { id },
      data: {
        tutar,
        aciklama,
        tahsilEdildiMi: odeme.tahsilEdildiMi,
        tahsilTarihi: odeme.tarih,
        odemeAsamasi: odeme.asama,
        ...odeme.dekont,
        ...(degisen.length ? { izler: { push: izSatiri(kullanici.adSoyad, degisen.join(", ")) } } : {}),
      },
    });
    await ilamDekontGoreviniEsitle(id);
    revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

export async function karsiTarafAlacagiTahsilDurumuDegistir(
  id: string,
  dosyaId: string,
  tahsilEdildiMi: boolean,
) {
  await prisma.karsiTarafAlacagi.update({
    where: { id },
    data: {
      tahsilEdildiMi,
      tahsilTarihi: tahsilEdildiMi ? new Date() : null,
      ...(tahsilEdildiMi ? {} : { odemeAsamasi: null }),
    },
  });
  await ilamDekontGoreviniEsitle(id);
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

export async function karsiTarafAlacagiSil(id: string, dosyaId: string, sifre?: string) {
  await silmeSifresiniDogrula(sifre);
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.karsiTarafAlacagi.delete({ where: { id } });
  await ilamDekontGoreviniEsitle(id);
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Yanlis girilen bir masraf artik SILINMEK yerine IPTAL EDILEBILIR (bkz.
// ARCHITECTURE.md) - satir kalici olarak durur, sadece Cari Hesap'a
// dahil edilmez (cariHesapOzetiHesapla'nin masrafWhere'i durumu
// "iptal_edildi" olanlari disliyor).
export async function dosyaMasrafiDurumDegistir(id: string, dosyaId: string, durumKodu: "odendi" | "iptal_edildi") {
  await regulasyonluMasrafEngeli(id);
  const durum = await prisma.secenekDegeri.findFirst({
    where: { kod: durumKodu, liste: { anahtar: "masraf_durumu" } },
  });
  if (!durum) throw new Error("Masraf durum listesi bulunamadı.");

  await prisma.dosyaMasrafi.update({ where: { id }, data: { durumId: durum.id } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// ============================================================
// Dosya Kümesi (UyusmazlikGrubu) - bkz. ARCHITECTURE.md
// ============================================================

export async function uyusmazlikGrubuOlustur(formData: FormData) {
  const musteriId = String(formData.get("musteriId") ?? "").trim();
  const ad = String(formData.get("ad") ?? "").trim();
  const notlar = metinYaAlNull(formData, "notlar");
  const durumId = metinYaAlNull(formData, "durumId");

  if (!musteriId || !ad) {
    throw new Error("Müvekkil ve küme adı zorunludur.");
  }

  const karsiTarafIdleri = await karsiTarafIdleriniCozumle(formData, [musteriId]);

  const grup = await prisma.uyusmazlikGrubu.create({
    data: {
      musteriId,
      ad,
      notlar,
      durumId,
      karsiTaraflar: {
        create: karsiTarafIdleri.map((karsiTarafId) => ({ karsiTarafId })),
      },
    },
  });

  revalidatePath("/kokpit/dava-dosyalari");
  redirect(`/kokpit/dava-dosyalari/gruplar/${grup.id}`);
}

export async function uyusmazlikGrubuGuncelle(id: string, formData: FormData) {
  const musteriId = String(formData.get("musteriId") ?? "").trim();
  const ad = String(formData.get("ad") ?? "").trim();
  const notlar = metinYaAlNull(formData, "notlar");
  const durumId = metinYaAlNull(formData, "durumId");

  if (!musteriId || !ad) {
    throw new Error("Müvekkil ve küme adı zorunludur.");
  }

  const karsiTarafIdleri = await karsiTarafIdleriniCozumle(formData, [musteriId]);

  await prisma.$transaction([
    prisma.uyusmazlikGrubu.update({
      where: { id },
      data: { musteriId, ad, notlar, durumId },
    }),
    prisma.uyusmazlikGrubuKarsiTarafi.deleteMany({
      where: { uyusmazlikGrubuId: id, karsiTarafId: { notIn: karsiTarafIdleri } },
    }),
    ...karsiTarafIdleri.map((karsiTarafId) =>
      prisma.uyusmazlikGrubuKarsiTarafi.upsert({
        where: { uyusmazlikGrubuId_karsiTarafId: { uyusmazlikGrubuId: id, karsiTarafId } },
        update: {},
        create: { uyusmazlikGrubuId: id, karsiTarafId },
      }),
    ),
  ]);

  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/gruplar/${id}`);
  redirect(`/kokpit/dava-dosyalari/gruplar/${id}`);
}

export async function uyusmazlikGrubuSil(id: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  const grup = await prisma.uyusmazlikGrubu.findUnique({
    where: { id },
    select: {
      _count: { select: { dosyalar: true, paraTrafigiKayitlari: true, dagitimlar: true } },
    },
  });
  if (!grup) return;

  if (grup._count.dosyalar > 0) {
    throw new Error("Bu kümeye bağlı yargısal dosya(lar) var, silinemez. Önce dosyaları başka bir kümeye taşıyın.");
  }
  if (grup._count.paraTrafigiKayitlari > 0 || grup._count.dagitimlar > 0) {
    throw new Error(
      "Bu kümede doğrudan bağlı finansal kayıt var, silinemez. Önce durumunu \"Arşiv\" yaparak arşivleyin.",
    );
  }

  await prisma.uyusmazlikGrubu.delete({ where: { id } });
  revalidatePath("/kokpit/dava-dosyalari");
}

// ============================================================
// Avukat Sapkasi (HukukiMudahale) + Karar Sonrasi Takip (dosyaEvresi)
// bkz. ARCHITECTURE.md "Dava Dosyasi Yasam Dongusu"
// ============================================================

const GECERLI_HUKUKI_MUDAHALE_DURUMLARI: HukukiMudahaleDurumu[] = [
  "BEKLEMEDE",
  "DEVAM_EDIYOR",
  "TAMAMLANDI",
  "IPTAL_EDILDI",
];

const GECERLI_DOSYA_EVRELERI: DosyaEvresi[] = [
  "ACILIS",
  "DERDEST",
  "KARAR_VERILDI",
  "GEREKCELI_KARAR_BEKLENIYOR",
  "GEREKCELI_KARAR_HAZIR",
  "TEBLIG_BEKLENIYOR",
  "KANUN_YOLU_DEGERLENDIRME",
  "ISTINAFTA",
  "BAM_KARARI_GELDI",
  "TEMYIZ_DEGERLENDIRME",
  "TEMYIZDE",
  "KESINLESME_BEKLENIYOR",
  "KESINLESTI",
];

export async function hukukiMudahaleEkle(davaDosyasiId: string, formData: FormData) {
  const baslik = String(formData.get("baslik") ?? "").trim();
  if (!baslik) {
    throw new Error("Müdahale başlığı zorunludur.");
  }

  await prisma.hukukiMudahale.create({
    data: {
      davaDosyasiId,
      baslik,
      aciklama: metinYaAlNull(formData, "aciklama"),
      mudahaleTuruId: metinYaAlNull(formData, "mudahaleTuruId"),
      oncelikId: metinYaAlNull(formData, "oncelikId"),
      sorumluAvukatId: metinYaAlNull(formData, "sorumluAvukatId"),
      sonTarih: (() => {
        const deger = metinYaAlNull(formData, "sonTarih");
        return deger ? new Date(deger) : null;
      })(),
    },
  });

  revalidatePath(`/kokpit/dava-dosyalari/${davaDosyasiId}`);
  revalidatePath("/kokpit/dava-dosyalari/avukat-sapkasi");
}

export async function hukukiMudahaleGuncelle(id: string, davaDosyasiId: string, formData: FormData) {
  const baslik = String(formData.get("baslik") ?? "").trim();
  if (!baslik) {
    throw new Error("Müdahale başlığı zorunludur.");
  }
  const durum = String(formData.get("durum") ?? "") as HukukiMudahaleDurumu;
  if (!GECERLI_HUKUKI_MUDAHALE_DURUMLARI.includes(durum)) {
    throw new Error("Geçerli bir durum seçin.");
  }
  const sonTarihHam = metinYaAlNull(formData, "sonTarih");

  await prisma.hukukiMudahale.update({
    where: { id },
    data: {
      baslik,
      aciklama: metinYaAlNull(formData, "aciklama"),
      mudahaleTuruId: metinYaAlNull(formData, "mudahaleTuruId"),
      oncelikId: metinYaAlNull(formData, "oncelikId"),
      sorumluAvukatId: metinYaAlNull(formData, "sorumluAvukatId"),
      sonTarih: sonTarihHam ? new Date(sonTarihHam) : null,
      durum,
      tamamlanmaTarihi: durum === "TAMAMLANDI" ? new Date() : null,
    },
  });

  revalidatePath(`/kokpit/dava-dosyalari/${davaDosyasiId}`);
  revalidatePath("/kokpit/dava-dosyalari/avukat-sapkasi");
}

// Listeden hizli durum degistirme (ör. "Tamamlandi" isaretleme) - tam
// duzenleme formuna girmeden.
export async function hukukiMudahaleDurumDegistir(id: string, davaDosyasiId: string, durum: HukukiMudahaleDurumu) {
  if (!GECERLI_HUKUKI_MUDAHALE_DURUMLARI.includes(durum)) {
    throw new Error("Geçerli bir durum seçin.");
  }

  await prisma.hukukiMudahale.update({
    where: { id },
    data: { durum, tamamlanmaTarihi: durum === "TAMAMLANDI" ? new Date() : null },
  });

  revalidatePath(`/kokpit/dava-dosyalari/${davaDosyasiId}`);
  revalidatePath("/kokpit/dava-dosyalari/avukat-sapkasi");
}

export async function hukukiMudahaleSil(id: string, davaDosyasiId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.hukukiMudahale.delete({ where: { id } });
  revalidatePath(`/kokpit/dava-dosyalari/${davaDosyasiId}`);
  revalidatePath("/kokpit/dava-dosyalari/avukat-sapkasi");
}

// Karar Sonrasi Takip: dosyaEvresi + kontrol alanlari TEK yerde
// (DavaDosyasi'nin kendi kaydi) guncellenir - ayri bir tablo/model yok.
// evreDegisiklikTarihi SADECE evre gercekten degistiginde guncellenir.
export async function dosyaEvresiGuncelle(davaDosyasiId: string, formData: FormData) {
  const dosyaEvresiHam = metinYaAlNull(formData, "dosyaEvresi");
  if (dosyaEvresiHam && !GECERLI_DOSYA_EVRELERI.includes(dosyaEvresiHam as DosyaEvresi)) {
    throw new Error("Geçerli bir dosya evresi seçin.");
  }
  const dosyaEvresi = (dosyaEvresiHam as DosyaEvresi | null) ?? null;

  const sonrakiKontrolTarihiHam = metinYaAlNull(formData, "sonrakiKontrolTarihi");
  const sonKontrolTarihiHam = metinYaAlNull(formData, "sonKontrolTarihi");

  const mevcut = await prisma.davaDosyasi.findUnique({
    where: { id: davaDosyasiId },
    select: { dosyaEvresi: true },
  });
  if (!mevcut) return;

  await prisma.davaDosyasi.update({
    where: { id: davaDosyasiId },
    data: {
      dosyaEvresi,
      evreDegisiklikTarihi: dosyaEvresi !== mevcut.dosyaEvresi ? new Date() : undefined,
      sonrakiKontrolTarihi: sonrakiKontrolTarihiHam ? new Date(sonrakiKontrolTarihiHam) : null,
      sonrakiKontrolSorusu: metinYaAlNull(formData, "sonrakiKontrolSorusu"),
      sonKontrolTarihi: sonKontrolTarihiHam ? new Date(sonKontrolTarihiHam) : null,
      sonKontrolSonucu: metinYaAlNull(formData, "sonKontrolSonucu"),
    },
  });

  revalidatePath(`/kokpit/dava-dosyalari/${davaDosyasiId}`);
  revalidatePath("/kokpit/dava-dosyalari/karar-sonrasi-takip");
}

// ============================================================
// Büro <-> Adli Birim Cari Hesabı (Dosya Ekonomisi sekmesi) -
// bkz. AdliBirimHareketi model yorumu. Klasik cari hesap mantığı: büro
// adli birime (mahkeme/icra dairesi) öderse ODEME (borç hanesi), adli
// birimden para gelirse (iade, aktarılan tahsilat vb.) TAHSILAT (alacak
// hanesi).
// ============================================================

const GECERLI_ADLI_BIRIM_HAREKET_YONLERI: AdliBirimHareketYonu[] = ["ODEME", "TAHSILAT"];

export async function adliBirimHareketiEkle(dosyaId: string, formData: FormData) {
  const tarih = String(formData.get("tarih") ?? "");
  const yon = String(formData.get("yon") ?? "") as AdliBirimHareketYonu;
  const aciklama = String(formData.get("aciklama") ?? "").trim();
  const tutar = String(formData.get("tutar") ?? "");

  if (!tarih || !GECERLI_ADLI_BIRIM_HAREKET_YONLERI.includes(yon) || !aciklama || !tutar) {
    throw new Error("Tarih, yön, açıklama ve tutar alanları zorunludur.");
  }

  await prisma.adliBirimHareketi.create({
    data: { dosyaId, yon, tarih: new Date(tarih), aciklama, tutar },
  });

  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

export async function adliBirimHareketiSil(id: string, dosyaId: string, sifre?: string) {
  await silmeSifresiniDogrula(sifre);
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) {
    throw new Error("Bu işlem için yetkiniz yok.");
  }

  await prisma.adliBirimHareketi.delete({ where: { id } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Dosya kartindaki vekil paneli: sorumlu avukat secimi ve UYAP vekil onay kutulari.
export async function sorumluAvukatiGuncelle(dosyaId: string, avukatId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  await prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { sorumluAvukatId: avukatId || null } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// tur: "kullanici" (buro kullanicisi) ya da "dis" (calisilan avukat listesi).
export async function uyapVekilDurumunuGuncelle(
  dosyaId: string,
  avukatId: string,
  kayitli: boolean,
  tur: "kullanici" | "dis" = "kullanici",
) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  const anahtar = tur === "dis" ? { calisilanAvukatId: avukatId } : { kullaniciId: avukatId };
  if (kayitli) {
    const var_ = await prisma.dosyaUyapVekili.findFirst({ where: { davaDosyasiId: dosyaId, ...anahtar } });
    if (!var_) await prisma.dosyaUyapVekili.create({ data: { davaDosyasiId: dosyaId, ...anahtar } });
  } else {
    await prisma.dosyaUyapVekili.deleteMany({ where: { davaDosyasiId: dosyaId, ...anahtar } });
  }
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Calisilan (dis buro) avukat ekler; ayni adli aktif kayit varsa onu dondurur.
export async function calisilanAvukatEkle(adSoyad: string, buro: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  const ad = adSoyad.trim();
  if (!ad) throw new Error("Avukat adı boş olamaz.");
  const mevcut = await prisma.calisilanAvukat.findFirst({
    where: { aktifMi: true, adSoyad: { equals: ad, mode: "insensitive" } },
    select: { id: true, adSoyad: true, buro: true },
  });
  if (mevcut) return mevcut;
  return prisma.calisilanAvukat.create({
    data: { adSoyad: ad, buro: buro.trim() || null },
    select: { id: true, adSoyad: true, buro: true },
  });
}

// Listeden kaldirir (pasife alir); gecmis dosyalardaki vekil kaydi silinmez ama listede gorunmez.
export async function calisilanAvukatKaldir(avukatId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  await prisma.calisilanAvukat.update({ where: { id: avukatId }, data: { aktifMi: false } });
}

// Dava degeri paneli: her talep maddesinin kalem/tur/kismi/artirim-islah bilgileri.
export async function talepKalemleriniKaydet(dosyaId: string, ham: unknown) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için yetkiniz yok.");
  const ekstralar = ekstralariAyikla(ham);
  await prisma.davaDosyasi.update({
    where: { id: dosyaId },
    data: { talepKalemleri: ekstralar as unknown as Prisma.InputJsonValue, surum: { increment: 1 } },
  });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}
