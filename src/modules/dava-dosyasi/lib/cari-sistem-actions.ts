"use server";

import { aktarilabilirTutar } from "./avans-durumu";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi, ekonomiYetkisiniDogrula } from "@/core/auth/finans-yetki";
import { silmeSifresiniDogrula } from "@/core/auth/silme-dogrulama";
import { dosyaMasrafiEkle } from "@/modules/dava-dosyasi/lib/actions";
import { dosyaEtiketiYaz, kapsamOzeti, virmanBasligiYenile } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { MUVEKKILE_ODEME } from "@/modules/dava-dosyasi/lib/tasnif-sabitleri";
import { eksiyeDusmeKontrolu, paraBakiyesi } from "@/modules/dava-dosyasi/lib/para-bakiye";
import { cariGunlukle } from "@/core/gunluk/islem-gunlugu";
import { smmGorevleriniGuncelle } from "@/modules/dava-dosyasi/lib/smm-gorevi";
import { iadeGorevleriniGuncelle } from "@/modules/dava-dosyasi/lib/iade-gorevi";

// Vekalet hesaplarina para girdiyse serbest meslek makbuzu gorevi acilir; gorev acilamazsa asil islem bozulmaz.
async function smmKontrol(dosyaIdleri: string[]) {
  try {
    await smmGorevleriniGuncelle(dosyaIdleri);
  } catch (hata) {
    console.error("SMM gorevi acilamadi", hata);
  }
}

// 109 Iade hesabinda bakiye varsa gorev acilir, sifirlandiysa kapanir; gorev acilamazsa asil islem bozulmaz.
async function iadeKontrol(musteriId: string, dosyaId: string | null) {
  if (!dosyaId) return;
  try {
    await iadeGorevleriniGuncelle({ musteriId, dosyaId });
  } catch (hata) {
    console.error("Iade gorevi guncellenemedi", hata);
  }
}

function yenile() {
  revalidatePath("/kokpit", "layout");
}

// Ekonomi kayitlarini degistirme/silme: sistem yoneticisi ya da finans yetkilisi.
async function yoneticiyiDogrula() {
  await ekonomiYetkisiniDogrula();
}

async function silmeYetkisiniDogrula(sifre: string | undefined) {
  await silmeSifresiniDogrula(sifre);
  await yoneticiyiDogrula();
}

function tutarAl(formData: FormData): number {
  const tutar = Number(String(formData.get("tutar") ?? "").replace(",", "."));
  if (!Number.isFinite(tutar) || tutar <= 0) throw new Error("Tutar sıfırdan büyük bir sayı olmalıdır.");
  return Math.round(tutar * 100) / 100;
}

function tarihAl(formData: FormData): Date {
  const tarih = String(formData.get("tarih") ?? "");
  if (!tarih) throw new Error("Tarih zorunludur.");
  return new Date(tarih);
}

const metin = (formData: FormData, alan: string) => String(formData.get(alan) ?? "").trim();

// "Tarih teyidi gerekli" isareti: tarihi kesin bilinmeyen kayitlarda formdaki kutu isaretlenir.
const teyitAl = (formData: FormData) => formData.get("tarihTeyit") === "1";

// Para Trafigi hesabi grubu: formdaki gizli "paraGrup" alani BORCLU ise 201 (karsi taraf), degilse musteri para trafigi.
function paraGrubuAl(formData: FormData): "MUVEKKIL" | "BORCLU" {
  return String(formData.get("paraGrup") ?? "") === "BORCLU" ? "BORCLU" : "MUVEKKIL";
}

// Dosya, bu muvekkile ait mi? (baska muvekkilin dosyasina kayit islenmesin)
async function dosyaMuvekkilinMi(musteriId: string, dosyaId: string) {
  const sayac = await prisma.dosyaMuvekkili.count({ where: { dosyaId, musteriId } });
  if (sayac === 0) throw new Error("Seçilen dosya bu müvekkile ait değil.");
}

// Para geldi: Para Trafigi'ne ALACAK. Dosya duzeyinden girilirse dosyaya
// etiketlenir (muvekkil ekraninda da gorunur); muvekkil duzeyinde dosya bos olabilir.
async function odemeEkle_(musteriId: string, formData: FormData) {
  const dosyaId = metin(formData, "dosyaId") || null;
  if (dosyaId) await dosyaMuvekkilinMi(musteriId, dosyaId);
  const paraGrup = paraGrubuAl(formData);
  const para = await prisma.cariHesap.findFirst({ where: { paraHesabiMi: true, grup: paraGrup } });
  if (!para) throw new Error("Para Trafiği hesabı bulunamadı.");
  const tarih = tarihAl(formData);
  const aciklama = metin(formData, "aciklama") || "GELEN ÖDEME";
  // Tek yontem ya da parcali odeme: her satir (yontem + tutar) ayri bir kayit olarak yazilir.
  const yontemler = formData.getAll("yontemId").map(String);
  const tutarlar = formData.getAll("tutar").map((t) => Number(String(t).replace(",", ".")));
  if (tutarlar.length === 0 || tutarlar.some((t) => !Number.isFinite(t) || t <= 0)) {
    throw new Error("Her satırın tutarı sıfırdan büyük bir sayı olmalıdır.");
  }
  // "Ayni anda mahsup yap": odeme kaydedildikten hemen sonra, ayni tarihle, secilen hesaba aktarilir.
  const virmanIstendi = metin(formData, "virman") === "1";
  const hedefIdleri = formData.getAll("virmanHedefId").map((x) => String(x).trim());
  const hamTutarlar = formData.getAll("virmanTutari").map((x) => String(x).trim());
  const hamBorclar = formData.getAll("virmanBorcu").map((x) => String(x).trim());
  const toplam = Math.round(tutarlar.reduce((x, y) => x + y, 0) * 100) / 100;
  // Her virman satiri: hedef hesap + tutar (+ istege bagli borclandirma). Tek satirda tutar bos ise odemenin tamami aktarilir.
  const virmanSatirlari: { hedefId: string; tutar: number; borc: string }[] = [];
  if (virmanIstendi) {
    if (!dosyaId) throw new Error("Aynı anda mahsup için bir dosya seçilmelidir.");
    if (hedefIdleri.length === 0 || hedefIdleri.some((h) => !h)) throw new Error("Mahsup için hedef hesap seçilmelidir.");
    hedefIdleri.forEach((hedefId, i) => {
      const ham = hamTutarlar[i] ?? "";
      if (!ham && hedefIdleri.length > 1) throw new Error("Birden fazla mahsup varsa her satırın tutarı yazılmalıdır.");
      const t = ham ? Math.round(Number(ham.replace(",", ".")) * 100) / 100 : toplam;
      if (!Number.isFinite(t) || t <= 0) throw new Error("Mahsup tutarı sıfırdan büyük olmalıdır.");
      virmanSatirlari.push({ hedefId, tutar: t, borc: hamBorclar[i] ?? "" });
    });
    const virmanToplami = Math.round(virmanSatirlari.reduce((x, y) => x + y.tutar, 0) * 100) / 100;
    if (virmanToplami > toplam + 0.001) {
      throw new Error(`Mahsup toplamı (${virmanToplami.toLocaleString("tr-TR")} TL), girilen ödemeden (${toplam.toLocaleString("tr-TR")} TL) fazla olamaz.`);
    }
  }
  await prisma.cariHareketi.createMany({
    data: tutarlar.map((t, i) => ({
      musteriId,
      dosyaId,
      hesapId: para.id,
      yon: "ALACAK" as const,
      tarih,
      tutar: Math.round(t * 100) / 100,
      aciklama,
      odemeYontemiId: yontemler[i] || null,
      tarihTeyitGerekli: teyitAl(formData),
      borcludanMi: paraGrup === "MUVEKKIL" && metin(formData, "paraKaynagi") === "borclu",
    })),
  });
  if (virmanIstendi && dosyaId) {
    for (const [i, v] of virmanSatirlari.entries()) {
      const vf = new FormData();
      vf.set("hedefHesapId", v.hedefId);
      vf.set("dosyaId", dosyaId);
      vf.set("kaynak", "dosya");
      vf.set("paraGrup", paraGrup);
      vf.set("tarih", String(formData.get("tarih") ?? ""));
      if (teyitAl(formData)) vf.set("tarihTeyit", "1");
      vf.set("tutar", String(v.tutar));
      if (v.borc) vf.set("borcTutari", v.borc);
      if (aciklama !== "GELEN ÖDEME") vf.set("aciklama", aciklama);
      try {
        await virmanYap(musteriId, dosyaId, vf);
      } catch (hata) {
        throw new Error(`Ödeme kaydedildi ancak ${i + 1}. mahsup yapılamadı: ${hata instanceof Error ? hata.message : "bilinmeyen hata"}`);
      }
    }
  }
  if (dosyaId) await smmKontrol([dosyaId]);
  yenile();
}

// Para hesabi disindaki bir hesaba (Akdi Vekalet, Bloke Para...) BORC yaz.
async function borcEkle_(musteriId: string, formData: FormData) {
  const hesapId = metin(formData, "hesapId");
  const dosyaId = metin(formData, "dosyaId");
  if (!hesapId || !dosyaId) throw new Error("Hesap ve dosya seçilmelidir.");
  await dosyaMuvekkilinMi(musteriId, dosyaId);
  const hesap = await prisma.cariHesap.findUnique({ where: { id: hesapId } });
  if (!hesap || hesap.paraHesabiMi || hesap.masrafHesabiMi) throw new Error("Bu hesaba buradan borç yazılamaz.");
  const tutar = tutarAl(formData);
  const aciklama = metin(formData, "aciklama");
  if (hesap.iadeHesabiMi) {
    // 109 Iade hesabinda BORC = muvekkile iade EDILDI; orada duran tutardan fazlasi iade edilemez.
    const ozet = await kapsamOzeti({ musteriId, dosyaId });
    const duran = Math.max(0, ozet.hesaplar.find((h) => h.hesapId === hesap.id)?.bakiye ?? 0);
    if (tutar > duran + 0.001) {
      throw new Error(`${hesap.no} - ${hesap.ad} hesabında bu dosyada iade edilecek tutar ${duran.toLocaleString("tr-TR")} TL; daha fazlası iade edilemez.`);
    }
  }
  const hareket = await prisma.cariHareketi.create({
    data: {
      musteriId,
      dosyaId,
      hesapId,
      yon: "BORC",
      tarih: tarihAl(formData),
      tarihTeyitGerekli: teyitAl(formData),
      tutar,
      aciklama: hesap.iadeHesabiMi ? (aciklama ? `MÜVEKKİLE İADE EDİLDİ — ${aciklama}` : "MÜVEKKİLE İADE EDİLDİ") : aciklama || null,
    },
  });
  await iadeKontrol(musteriId, dosyaId);
  yenile();
  return hareket.id;
}

// Dosya Kapak Hesabi: bir borclandirici hesabin (Akdi Vekalet, Harcama...) bu dosyadaki borcunu AZALTAN kayit.
// Kaynak: muvekkil odemesi (Para Trafigi'ne gelir, ayni anda hesaba mahsup edilir), karsi taraf tahsilati
// (201 Para Trafigi'ne gelir, hesaba mahsup edilir) ya da indirim (para hareketi yok, dogrudan ALACAK).
// Kalan borctan fazlasi girilemez; yanlis kayit Defter'den duzeltilir/silinir (iz: islem gunlugu).
async function borcAzalt_(musteriId: string, formData: FormData) {
  const hesapId = metin(formData, "hesapId");
  const dosyaId = metin(formData, "dosyaId");
  const kaynak = metin(formData, "kaynak");
  if (!hesapId || !dosyaId) throw new Error("Hesap ve dosya seçilmelidir.");
  if (!["muvekkil", "karsi", "indirim"].includes(kaynak)) throw new Error("Borcu neyin azalttığı seçilmelidir.");
  await dosyaMuvekkilinMi(musteriId, dosyaId);
  const hesap = await prisma.cariHesap.findUnique({ where: { id: hesapId } });
  if (!hesap || hesap.grup !== "MUVEKKIL" || hesap.paraHesabiMi || hesap.tutulanHesapMi || /avans/i.test(hesap.ad)) {
    throw new Error("Bu hesabın borcu buradan azaltılamaz.");
  }
  const tutar = tutarAl(formData);
  const tarih = tarihAl(formData);
  const ozet = await kapsamOzeti({ musteriId, dosyaId });
  const o = ozet.hesaplar.find((h) => h.hesapId === hesap.id);
  const kalan = Math.round(((o?.borc ?? 0) - (o?.alacak ?? 0)) * 100) / 100;
  if (tutar > kalan + 0.001) {
    throw new Error(`${hesap.no} - ${hesap.ad} hesabında bu dosyada kalan borç ${kalan.toLocaleString("tr-TR")} TL; daha fazlası düşülemez.`);
  }
  const not = metin(formData, "aciklama");
  if (kaynak === "indirim") {
    await prisma.cariHareketi.create({
      data: { musteriId, dosyaId, hesapId: hesap.id, yon: "ALACAK", tarih, tarihTeyitGerekli: teyitAl(formData), tutar, aciklama: not ? `İNDİRİM — ${not}` : "İNDİRİM" },
    });
    yenile();
    return;
  }
  const fd = new FormData();
  fd.set("dosyaId", dosyaId);
  fd.set("tarih", String(formData.get("tarih") ?? ""));
  fd.set("tutar", String(tutar));
  if (teyitAl(formData)) fd.set("tarihTeyit", "1");
  fd.set("yontemId", "");
  fd.set("aciklama", kaynak === "karsi" ? (not ? `KARŞI TARAF TAHSİLATI — ${not}` : "KARŞI TARAF TAHSİLATI") : not ? `MÜVEKKİL ÖDEMESİ — ${not}` : "MÜVEKKİL ÖDEMESİ");
  fd.set("paraGrup", kaynak === "karsi" ? "BORCLU" : "MUVEKKIL");
  fd.set("virman", "1");
  fd.append("virmanHedefId", hesap.id);
  fd.append("virmanTutari", String(tutar));
  await odemeEkle_(musteriId, fd);
}

// Harcama (Masraflar): mevcut masraf kaydi akisi; dosya secimi formdan gelir.
async function masrafEkle_(musteriId: string, formData: FormData) {
  const dosyaId = metin(formData, "dosyaId");
  if (!dosyaId) throw new Error("Dosya seçilmelidir.");
  await dosyaMuvekkilinMi(musteriId, dosyaId);
  await dosyaMasrafiEkle(dosyaId, formData);
  yenile();
}

// Virman: Para Trafigi'nden bir dosyanin hesabina. Iki satir (ayni virmanId):
// Para Trafigi'nde BORC, hedef hesapta ALACAK. kapsamDosyaId doluysa dosya
// ekranindan (o dosyanin kendi para bakiyesinden), bossa muvekkil
// havuzundan yapilir.
async function virmanYap_(musteriId: string, kapsamDosyaId: string, formData: FormData) {
  const hedefHesapId = metin(formData, "hedefHesapId");
  const dosyaId = kapsamDosyaId || metin(formData, "dosyaId");
  if (!hedefHesapId || !dosyaId) throw new Error("Hedef hesap ve dosya seçilmelidir.");
  // Kaynak: "havuz" (muvekkil para trafigi), "dosya" (dosyanin para trafigi) ya da
  // "hesap:<id>" (baska bir cari hesaptaki fazla odeme - hesaplar arasi virman).
  const kaynakDeger = metin(formData, "kaynak") || "havuz";
  const hesapKaynakId = kaynakDeger.startsWith("hesap:") ? kaynakDeger.slice(6) : null;
  const havuzdan = !hesapKaynakId && (!kapsamDosyaId || kaynakDeger === "havuz");
  await dosyaMuvekkilinMi(musteriId, dosyaId);
  const tutar = tutarAl(formData);
  const tarih = tarihAl(formData);
  const teyit = teyitAl(formData);
  // Kullanicinin notu varsa otomatik virman metninin sonuna eklenir.
  const not = metin(formData, "aciklama");
  const acik = (oto: string) => (not ? `${oto} — ${not}` : oto);
  // Hangi gelen paradan mahsup edildigi (istege bagli "Tahsilat sec"): kismi mahsupta kalan tutar buradan izlenir.
  const kaynakHareketId = metin(formData, "tahsilatId").replace(/^hareket-/, "") || null;
  // Dagitim sirasinda hedef hesabi ayni anda borclandirma (istege bagli): virmandan AYRI bir BORC kaydi yazilir.
  // Kullanici borclandirma aciklamasini ayri yazdiysa o kullanilir (bos birakilirsa yalniz "BORÇLANDIRMA").
  const borcAciklamaVar = formData.has("borcAciklama");
  const borcAciklama = metin(formData, "borcAciklama");
  const borcHam = metin(formData, "borcTutari");
  const borcTutari = borcHam ? Math.round(Number(borcHam.replace(",", ".")) * 100) / 100 : 0;
  if (borcHam && (!Number.isFinite(borcTutari) || borcTutari <= 0)) throw new Error("Borçlandırma tutarı sıfırdan büyük bir sayı olmalıdır.");

  await prisma.$transaction(async (tx) => {
    const [para, hedef] = await Promise.all([
      tx.cariHesap.findFirst({ where: { paraHesabiMi: true, grup: paraGrubuAl(formData) } }),
      tx.cariHesap.findUnique({ where: { id: hedefHesapId } }),
    ]);
    if (!para || !hedef || hedef.paraHesabiMi) throw new Error("Geçerli bir hedef hesap seçin.");
    if (borcTutari > 0 && hedef.tutulanHesapMi) throw new Error("Adliyede tutulan hesaplar borçlandırılamaz; borçlandırma alanını boş bırakın.");
    const borcYaz = async () => {
      if (borcTutari > 0) {
        await tx.cariHareketi.create({
          data: { musteriId, dosyaId, hesapId: hedef.id, yon: "BORC", tarih, tarihTeyitGerekli: teyit, tutar: borcTutari, aciklama: borcAciklamaVar ? (borcAciklama ? `BORÇLANDIRMA — ${borcAciklama}` : "BORÇLANDIRMA") : acik("BORÇLANDIRMA") },
        });
      }
    };

    // Hesaplar arasi virman: kaynak hesapta (bu dosyada) fazla odeme olmali; kaynakta BORC, hedefte ALACAK.
    if (hesapKaynakId) {
      const kaynakHesap = await tx.cariHesap.findUnique({ where: { id: hesapKaynakId } });
      if (!kaynakHesap || kaynakHesap.paraHesabiMi) throw new Error("Geçerli bir kaynak hesap seçin.");
      if (kaynakHesap.id === hedef.id) throw new Error("Kaynak ve hedef hesap aynı olamaz.");
      const ozet = await kapsamOzeti({ musteriId, dosyaId });
      // Normal hesap: fazla odeme. Avans: orada duran para. Tutulan hesap (adliye): orada duran tutar.
      const mevcut = aktarilabilirTutar(ozet.hesaplar.find((h) => h.hesapId === kaynakHesap.id), kaynakHesap.tutulanHesapMi);
      if (tutar > mevcut + 0.001) {
        throw new Error(
          `${kaynakHesap.no} - ${kaynakHesap.ad} hesabında bu dosyada aktarılabilir tutar ${mevcut.toLocaleString("tr-TR")} TL; daha fazlası aktarılamaz.`,
        );
      }
      const virmanId = randomUUID();
      await tx.cariHareketi.create({
        data: {
          musteriId, dosyaId, hesapId: kaynakHesap.id, yon: "BORC", tarih, tarihTeyitGerekli: teyit, tutar, virmanId,
          aciklama: acik(`${hedef.no}-${hedef.ad.toLocaleUpperCase("tr-TR")} VİRMAN`),
        },
      });
      await tx.cariHareketi.create({
        data: {
          musteriId, dosyaId, hesapId: hedef.id, yon: "ALACAK", tarih, tarihTeyitGerekli: teyit, tutar, virmanId,
          aciklama: acik(`${kaynakHesap.no}-${kaynakHesap.ad.toLocaleUpperCase("tr-TR")} VİRMAN`),
        },
      });
      await borcYaz();
      return;
    }

    const kaynak = await paraBakiyesi(tx, musteriId, havuzdan ? undefined : kapsamDosyaId, paraGrubuAl(formData));
    if (tutar > kaynak + 0.001) {
      throw new Error(
        kaynak <= 0.001
          ? "Para trafiğinde ayrılacak para kalmamış: gelen paraların tamamı zaten bir hesaba mahsup/virman edilmiş. Yanlış hesaba ayrıldıysa, ilgili MAHSUP satırının Düzenle düğmesinden hedef hesabı değiştirin."
          : `${havuzdan ? "Müvekkil havuzunda" : "Bu dosyanın para trafiğinde"} ${kaynak.toLocaleString("tr-TR")} TL var; daha fazlası aktarılamaz.`,
      );
    }
    if (kaynakHareketId) {
      const tahsilat = await tx.cariHareketi.findUnique({ where: { id: kaynakHareketId } });
      if (!tahsilat || tahsilat.musteriId !== musteriId || tahsilat.hesapId !== para.id || tahsilat.yon !== "ALACAK") throw new Error("Seçilen tahsilat geçerli değil.");
      const ayrilan = await tx.cariHareketi.aggregate({ where: { kaynakHareketId, hesapId: para.id, yon: "BORC" }, _sum: { tutar: true } });
      const kalanTahsilat = Number(tahsilat.tutar) - Number(ayrilan._sum.tutar ?? 0);
      if (tutar > kalanTahsilat + 0.001) throw new Error(`Seçilen tahsilatın mahsup edilmemiş kısmı ${kalanTahsilat.toLocaleString("tr-TR")} TL; daha fazlası ayrılamaz.`);
    }
    const virmanId = randomUUID();
    await tx.cariHareketi.create({
      data: {
        musteriId, dosyaId, hesapId: para.id, yon: "BORC", tarih, tarihTeyitGerekli: teyit, tutar, virmanId, kaynakHareketId,
        havuzKaynakli: havuzdan,
        aciklama: acik(`${hedef.no}-${hedef.ad.toLocaleUpperCase("tr-TR")} VİRMAN`),
      },
    });
    await tx.cariHareketi.create({
      data: {
        musteriId, dosyaId, hesapId: hedef.id, yon: "ALACAK", tarih, tarihTeyitGerekli: teyit, tutar, virmanId, kaynakHareketId,
        aciklama: acik(`${para.no}-${para.ad.toLocaleUpperCase("tr-TR")} VİRMAN`),
      },
    });
    await borcYaz();
  });
  await smmKontrol([dosyaId]);
  await iadeKontrol(musteriId, dosyaId);
  yenile();
}

// Canlida (production) Server Action'dan firlatilan hata mesaji istemciye ulasmaz ("Minified React error #441"
// gorunur); bu yuzden beklenen hatalar (yanlis sifre, eksiye dusme...) {hata} olarak DONDURULUR ve pencerede okunur gosterilir.
async function hataDondur(is: () => Promise<void>): Promise<{ hata?: string }> {
  try {
    await is();
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

async function hareketSil_(id: string, sifre?: string): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await silmeYetkisiniDogrula(sifre);
    let silinen: { musteriId: string; dosyaId: string | null } | null = null;
    await prisma.$transaction(async (tx) => {
      const h = await tx.cariHareketi.findUnique({ where: { id } });
      if (!h) return;
      await tx.cariHareketi.delete({ where: { id } });
      await eksiyeDusmeKontrolu(tx, h.musteriId, h.dosyaId);
      silinen = { musteriId: h.musteriId, dosyaId: h.dosyaId };
    });
    { const s = silinen as { musteriId: string; dosyaId: string | null } | null; if (s) await iadeKontrol(s.musteriId, s.dosyaId); }
    yenile();
  });
}

async function virmanSil_(virmanId: string, sifre?: string): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await silmeYetkisiniDogrula(sifre);
    let silinen: { musteriId: string; dosyaId: string | null } | null = null;
    await prisma.$transaction(async (tx) => {
      const satirlar = await tx.cariHareketi.findMany({ where: { virmanId } });
      await tx.cariHareketi.deleteMany({ where: { virmanId } });
      const ilk = satirlar[0];
      if (ilk) await eksiyeDusmeKontrolu(tx, ilk.musteriId, ilk.dosyaId);
      if (ilk) silinen = { musteriId: ilk.musteriId, dosyaId: ilk.dosyaId };
    });
    { const s = silinen as { musteriId: string; dosyaId: string | null } | null; if (s) await iadeKontrol(s.musteriId, s.dosyaId); }
    yenile();
  });
}

// Tarih / tutar / aciklama sonradan duzeltilebilir (virman satirlari haric -
// onlari silip yeniden yapin). Tutar dusurulurse Para Trafigi eksiye dusemez.
async function hareketGuncelle_(id: string, formData: FormData) {
  const tutar = tutarAl(formData);
  const tarih = tarihAl(formData);
  const aciklama = metin(formData, "aciklama") || null;
  const yontemId = formData.has("yontemId") ? metin(formData, "yontemId") || null : undefined;
  const teyitVar = formData.has("tarihTeyitForm");
  const donus = await prisma.$transaction(async (tx) => {
    const h = await tx.cariHareketi.findUnique({ where: { id }, include: { hesap: true } });
    if (!h) throw new Error("Kayıt bulunamadı.");
    if (h.virmanId) throw new Error("Mahsup kayıtları düzenlenemez; silip yeniden yapın.");
    await tx.cariHareketi.update({
      where: { id },
      data: { tarih, tutar, aciklama, ...(yontemId !== undefined ? { odemeYontemiId: yontemId } : {}), ...(teyitVar ? { tarihTeyitGerekli: teyitAl(formData) } : {}) },
    });
    await eksiyeDusmeKontrolu(tx, h.musteriId, h.dosyaId);
    return { musteriId: h.musteriId, dosyaId: h.dosyaId, hesapNo: h.hesap.no };
  });
  await iadeKontrol(donus.musteriId, donus.dosyaId);
  yenile();
  redirect(
    `/kokpit/finans/musteri-iliskileri/${donus.musteriId}/cari-hesap?sayfa=${donus.dosyaId ?? "genel"}&alt=${donus.hesapNo}`,
  );
}

// Defterde yerinde duzenleme (sayfa degistirmez, hatayi pencereye dondurur).
// hareket: tarih / tutar / aciklama (+ odeme sekli). virman: iki bagli satirin
// tarih ve tutari birlikte guncellenir (yoneticiye ozel); Para Trafigi eksiye dusemez.
async function satirGuncelle_(tip: "hareket" | "virman", id: string, formData: FormData): Promise<{ hata?: string }> {
  try {
    const tutar = tutarAl(formData);
    const tarih = tarihAl(formData);
    let etkilenen: { musteriId: string; dosyaId: string | null } | null = null;
    if (tip === "virman") {
      await yoneticiyiDogrula();
      await prisma.$transaction(async (tx) => {
        let satirlar = await tx.cariHareketi.findMany({ where: { virmanId: id } });
        if (satirlar.length === 0) throw new Error("Mahsup bulunamadı.");
        await tx.cariHareketi.updateMany({ where: { virmanId: id }, data: { tarih, tutar, ...(formData.has("tarihTeyitForm") ? { tarihTeyitGerekli: teyitAl(formData) } : {}) } });
        // Hedef hesap yerinde degistirilebilir: ALACAK satiri yeni hesaba tasinir, BORC satirinin metni yeni hesabi gosterir.
        const yeniHedefId = metin(formData, "hedefHesapId");
        const alacakSatiri = satirlar.find((s) => s.yon === "ALACAK");
        const borcSatiri = satirlar.find((s) => s.yon === "BORC");
        if (yeniHedefId && alacakSatiri && borcSatiri && yeniHedefId !== alacakSatiri.hesapId) {
          const yeni = await tx.cariHesap.findUnique({ where: { id: yeniHedefId } });
          if (!yeni || yeni.paraHesabiMi) throw new Error("Geçerli bir hedef hesap seçin.");
          if (yeni.id === borcSatiri.hesapId) throw new Error("Hedef hesap, paranın çıktığı hesapla aynı olamaz.");
          const not = (borcSatiri.aciklama ?? "").split(" — ").slice(1).join(" — ");
          const taban = `${yeni.no}-${yeni.ad.toLocaleUpperCase("tr-TR")} VİRMAN`;
          await tx.cariHareketi.update({ where: { id: alacakSatiri.id }, data: { hesapId: yeni.id } });
          await tx.cariHareketi.update({ where: { id: borcSatiri.id }, data: { aciklama: not ? `${taban} — ${not}` : taban } });
          satirlar = await tx.cariHareketi.findMany({ where: { virmanId: id } });
        }
        if (formData.has("aciklama")) {
          const not = metin(formData, "aciklama");
          for (const s of satirlar) {
            const taban = (s.aciklama ?? "").split(" — ")[0];
            await tx.cariHareketi.update({ where: { id: s.id }, data: { aciklama: not ? `${taban} — ${not}` : taban } });
          }
        }
        const gorulen = new Set<string>();
        for (const s of satirlar) {
          const anahtar = `${s.musteriId}|${s.dosyaId ?? ""}`;
          if (gorulen.has(anahtar)) continue;
          gorulen.add(anahtar);
          await eksiyeDusmeKontrolu(tx, s.musteriId, s.dosyaId);
        }
        if (satirlar[0]) etkilenen = { musteriId: satirlar[0].musteriId, dosyaId: satirlar[0].dosyaId };
      });
    } else {
      const aciklama = metin(formData, "aciklama") || null;
      const yontemId = formData.has("yontemId") ? metin(formData, "yontemId") || null : undefined;
      await prisma.$transaction(async (tx) => {
        const h = await tx.cariHareketi.findUnique({ where: { id } });
        if (!h) throw new Error("Kayıt bulunamadı.");
        if (h.virmanId) throw new Error("Mahsup kayıtları bu yoldan düzenlenemez.");
        await tx.cariHareketi.update({
          where: { id },
          data: {
            tarih, tutar, aciklama,
            ...(formData.has("tarihTeyitForm") ? { tarihTeyitGerekli: teyitAl(formData) } : {}),
            ...(yontemId !== undefined ? { odemeYontemiId: yontemId } : {}),
            ...(formData.has("borcludanForm") ? { borcludanMi: formData.get("borcludan") === "1" } : {}),
          },
        });
        await eksiyeDusmeKontrolu(tx, h.musteriId, h.dosyaId);
        etkilenen = { musteriId: h.musteriId, dosyaId: h.dosyaId };
      });
    }
    const e = etkilenen as { musteriId: string; dosyaId: string | null } | null;
    if (e) await iadeKontrol(e.musteriId, e.dosyaId);
    yenile();
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

// Virman duzenleme penceresi icin: virmanin su anki hedef hesabi ve secilebilecek hesaplar (Para Trafigi haric).
export async function virmanDuzenleBilgisi(virmanId: string): Promise<{ hedefId: string | null; hedefler: { id: string; etiket: string }[] }> {
  await yoneticiyiDogrula();
  const [satirlar, hesaplar] = await Promise.all([
    prisma.cariHareketi.findMany({ where: { virmanId, yon: "ALACAK" }, select: { hesapId: true } }),
    prisma.cariHesap.findMany({ where: { paraHesabiMi: false }, orderBy: { no: "asc" }, select: { id: true, no: true, ad: true } }),
  ]);
  return { hedefId: satirlar[0]?.hesapId ?? null, hedefler: hesaplar.map((h) => ({ id: h.id, etiket: `${h.no} - ${h.ad}` })) };
}

// Defterde coklu secim: toplu silme (sifreli) ve toplu tarih degistirme. Yalniz yonetici.
export type TopluOge = { tip: "hareket" | "virman"; id: string };

function topluAyir(ogeler: TopluOge[]) {
  return {
    hareketIdleri: ogeler.filter((o) => o.tip === "hareket").map((o) => o.id),
    virmanIdleri: ogeler.filter((o) => o.tip === "virman").map((o) => o.id),
  };
}

async function topluSil_(ogeler: TopluOge[], sifre?: string): Promise<{ hata?: string }> {
  try {
    await silmeYetkisiniDogrula(sifre);
    if (ogeler.length === 0) throw new Error("Kayıt seçilmedi.");
    const { hareketIdleri, virmanIdleri } = topluAyir(ogeler);
    await prisma.$transaction(async (tx) => {
      const kosul = { OR: [{ id: { in: hareketIdleri } }, { virmanId: { in: virmanIdleri } }] };
      const satirlar = await tx.cariHareketi.findMany({ where: kosul });
      await tx.cariHareketi.deleteMany({ where: kosul });
      const gorulen = new Set<string>();
      for (const s of satirlar) {
        const anahtar = `${s.musteriId}|${s.dosyaId ?? ""}`;
        if (gorulen.has(anahtar)) continue;
        gorulen.add(anahtar);
        await eksiyeDusmeKontrolu(tx, s.musteriId, s.dosyaId);
      }
    });
    yenile();
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

export type OncekiTarih = { id: string; tarih: string };

// Secili para (ALACAK) kayitlarinin her birini TAM tutariyla hedef hesaba virmanlar
// (Para Trafigi'nde BORC, hedefte ALACAK; ayni virmanId). Aciklama: odemenin kendi aciklamasi.
async function topluVirman_(ogeler: TopluOge[], hedefHesapId: string): Promise<{ hata?: string; sayi?: number }> {
  try {
    const { hareketIdleri } = topluAyir(ogeler);
    if (hareketIdleri.length === 0) throw new Error("Mahsup yapılacak ödeme kaydı seçilmedi (yalnızca ödeme satırları aktarılabilir).");
    if (!hedefHesapId) throw new Error("Hedef hesap seçilmelidir.");
    const dosyalar = new Set<string>();
    let sayi = 0;
    await prisma.$transaction(async (tx) => {
      const hedef = await tx.cariHesap.findUnique({ where: { id: hedefHesapId } });
      if (!hedef || hedef.paraHesabiMi) throw new Error("Geçerli bir hedef hesap seçin.");
      const satirlar = await tx.cariHareketi.findMany({ where: { id: { in: hareketIdleri } }, include: { hesap: true }, orderBy: { tarih: "asc" } });
      const gorulen = new Set<string>();
      for (const h of satirlar) {
        if (!h.hesap.paraHesabiMi || h.yon !== "ALACAK" || h.virmanId) continue;
        if (!h.dosyaId) throw new Error("Dosyası olmayan ödeme kaydı mahsuplanamaz; kaydı dosyaya bağlayın.");
        if (hedef.tutulanHesapMi) throw new Error("Bu işlem için adliyede tutulan hesaplar seçilemez.");
        const tutar = Number(h.tutar);
        const virmanId = randomUUID();
        const not = h.aciklama?.trim();
        const acik = (oto: string) => (not ? `${oto} — ${not}` : oto);
        await tx.cariHareketi.create({
          data: { musteriId: h.musteriId, dosyaId: h.dosyaId, hesapId: h.hesapId, yon: "BORC", tarih: h.tarih, tutar, virmanId, aciklama: acik(`${hedef.no}-${hedef.ad.toLocaleUpperCase("tr-TR")} VİRMAN`) },
        });
        await tx.cariHareketi.create({
          data: { musteriId: h.musteriId, dosyaId: h.dosyaId, hesapId: hedef.id, yon: "ALACAK", tarih: h.tarih, tutar, virmanId, aciklama: acik(`${h.hesap.no}-${h.hesap.ad.toLocaleUpperCase("tr-TR")} VİRMAN`) },
        });
        sayi++;
        dosyalar.add(h.dosyaId);
        const anahtar = `${h.musteriId}|${h.dosyaId}`;
        if (!gorulen.has(anahtar)) {
          gorulen.add(anahtar);
        }
      }
      if (sayi === 0) throw new Error("Seçilen kayıtlar arasında aktarılabilir bir ödeme (alacak) satırı yok.");
      for (const a of gorulen) {
        const [musteriId, dosyaId] = a.split("|");
        await eksiyeDusmeKontrolu(tx, musteriId, dosyaId);
      }
    });
    await smmKontrol([...dosyalar]);
    yenile();
    return { sayi };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

// Doner: degisen kayitlarin ESKI tarihleri (geri alma icin).
async function topluTarihDegistir_(ogeler: TopluOge[], tarihMetni: string): Promise<{ hata?: string; onceki?: OncekiTarih[] }> {
  try {
    await yoneticiyiDogrula();
    if (ogeler.length === 0) throw new Error("Kayıt seçilmedi.");
    if (!tarihMetni) throw new Error("Tarih zorunludur.");
    const tarih = new Date(tarihMetni);
    if (Number.isNaN(tarih.getTime())) throw new Error("Geçerli bir tarih girin.");
    const { hareketIdleri, virmanIdleri } = topluAyir(ogeler);
    const kosul = { OR: [{ id: { in: hareketIdleri } }, { virmanId: { in: virmanIdleri } }] };
    const onceki = (await prisma.cariHareketi.findMany({ where: kosul, select: { id: true, tarih: true } })).map((h) => ({
      id: h.id,
      tarih: h.tarih.toISOString(),
    }));
    await prisma.cariHareketi.updateMany({ where: kosul, data: { tarih } });
    yenile();
    return { onceki };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}

// Toplu tarih degisikligini geri alir: her kaydi eski tarihine dondurur.
export async function tarihleriGeriYukle(onceki: OncekiTarih[]): Promise<{ hata?: string }> {
  try {
    await yoneticiyiDogrula();
    await prisma.$transaction(
      onceki.map((o) => prisma.cariHareketi.update({ where: { id: o.id }, data: { tarih: new Date(o.tarih) } })),
    );
    yenile();
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Geri alma başarısız oldu." };
  }
}

// ---- Hesap yonetimi (admin) ----

export async function hesapEkle(formData: FormData) {
  await yoneticiyiDogrula();
  const no = Number(metin(formData, "no"));
  const ad = metin(formData, "ad");
  if (!Number.isInteger(no) || no <= 0 || !ad) throw new Error("Geçerli bir hesap kodu ve adı girin.");
  // Hesap plani: 100'ler muvekkil, 200'ler borclu, 300'ler adliye hesaplari.
  if (no < 100 || no > 399) throw new Error("Hesap kodu 100–399 aralığında olmalıdır (100'ler müvekkil, 200'ler karşı taraf, 300'ler adliye).");
  const grup = no >= 300 ? "ADLIYE" : no >= 200 ? "BORCLU" : "MUVEKKIL";
  // Adliye hesaplari varsayilan olarak "tutulan" (adliyede duran para) hesabidir.
  const tur = metin(formData, "tur");
  const tutulan = tur ? tur === "tutulan" : grup === "ADLIYE";
  // Hesap turu zorunlu: "Bu hesap neyi yonetecek?"
  const hesapTuru = metin(formData, "hesapTuru");
  if (hesapTuru !== "BORCLANDIRICI" && hesapTuru !== "MUVEKKIL_VARLIGI") throw new Error("Bu hesabın neyi yöneteceğini seçin (müvekkilin büroya borçları ya da büronun müvekkile borçları).");
  const kullanici = await mevcutKullanici();
  if (await prisma.cariHesap.findUnique({ where: { no } })) throw new Error(`${no} kodlu bir hesap zaten var.`);
  await prisma.cariHesap.create({
    data: { no, ad, grup, tutulanHesapMi: tutulan, tur: hesapTuru, varlikTuru: hesapTuru === "MUVEKKIL_VARLIGI" ? metin(formData, "varlikTuru") || null : null, turDegistiren: kullanici?.adSoyad ?? null, turDegisimi: new Date() },
  });
  yenile();
}

// Hesap turu degistirme: yalniz hareketi olmayan hesapta; kim/ne zaman izi tutulur; sonuc eski turu dondurur (Geri al icin).
export async function hesapTuruKaydet(id: string, tur: "BORCLANDIRICI" | "MUVEKKIL_VARLIGI", varlikTuru: string | null) {
  return hesapSonucuyla(async () => {
    const hesap = await prisma.cariHesap.findUnique({ where: { id } });
    if (!hesap) return { hata: "Hesap bulunamadı." };
    if (hesap.tur === "OZEL" || hesap.paraHesabiMi) return { hata: "Para Trafiği özel hesaptır; türü değişmez." };
    if (hesap.tur === tur && (hesap.varlikTuru ?? null) === (varlikTuru ?? null)) return {};
    if (hesap.tur && hesap.tur !== tur) {
      const kayit = await prisma.cariHareketi.count({ where: { hesapId: id } });
      if (kayit > 0) return { hata: `"${hesap.ad}" hesabında ${kayit} kayıt var; türü değiştirilemez. Gerekirse yeni bir hesap açıp kayıtları virmanla taşıyın.` };
    }
    const kullanici = await mevcutKullanici();
    await prisma.cariHesap.update({ where: { id }, data: { tur, varlikTuru: tur === "MUVEKKIL_VARLIGI" ? varlikTuru : null, turDegistiren: kullanici?.adSoyad ?? null, turDegisimi: new Date() } });
    yenile();
    return {};
  });
}

type HesapSonucu = { hata?: string; dolu?: string };

const seriGrubu = (no: number) => (no >= 300 ? "ADLIYE" : no >= 200 ? "BORCLU" : "MUVEKKIL");

// Sistemin adindan tanidigi hesaplar: ad degisirken bu sozcuk korunmali.
const TANINAN_ADLAR = [
  { desen: /avans/i, sozcuk: "Avans", yalnizMuvekkil: true },
  { desen: /akdi vekalet/i, sozcuk: "Akdi Vekalet", yalnizMuvekkil: false },
  { desen: /karşı vekalet/i, sozcuk: "Karşı Vekalet", yalnizMuvekkil: false },
];

// Hesap kodu / adi degistirme. Kayitlar hesaba kimligiyle bagli oldugu icin butun dosyalar kendiliginden uyar;
// ayrica virman aciklamalarindaki numara ve makbuz gorevi anahtarlari yenilenir. Kod doluysa takas=true ile yer degistirilir.
async function hesapKodAdKaydet(id: string, no: number, ad: string, takas: boolean): Promise<HesapSonucu> {
  if (!ad) return { hata: "Hesap adı boş olamaz." };
  if (!Number.isInteger(no) || no < 100 || no > 399) return { hata: "Hesap kodu 100–399 aralığında olmalıdır (100'ler müvekkil, 200'ler karşı taraf, 300'ler adliye)." };
  const hesap = await prisma.cariHesap.findUnique({ where: { id } });
  if (!hesap) return { hata: "Hesap bulunamadı." };
  const korunan = TANINAN_ADLAR.find((t) => (!t.yalnizMuvekkil || hesap.grup === "MUVEKKIL") && t.desen.test(hesap.ad) && !t.desen.test(ad));
  if (korunan) return { hata: `Sistem bu hesabı adından tanıyor; adın içinde "${korunan.sozcuk}" kalmalı.` };
  const diger = no === hesap.no ? null : await prisma.cariHesap.findUnique({ where: { no } });
  if (diger && !takas) return { dolu: diger.ad };
  const tasinanlar = [{ h: hesap, no, ad }, ...(diger ? [{ h: diger, no: hesap.no, ad: diger.ad }] : [])];
  for (const t of tasinanlar) {
    if (seriGrubu(t.no) === t.h.grup) continue;
    const kayit = await prisma.cariHareketi.count({ where: { hesapId: t.h.id } });
    if (t.h.paraHesabiMi || t.h.masrafHesabiMi || kayit > 0) {
      return { hata: `"${t.h.ad}" hesabı yalnız kendi serisinde numara değiştirebilir (kaydı olan hesap başka gruba taşınmaz).` };
    }
  }

  await prisma.$transaction(async (tx) => {
    if (diger) {
      await tx.cariHesap.update({ where: { id: hesap.id }, data: { no: -1 } });
      await tx.cariHesap.update({ where: { id: diger.id }, data: { no: hesap.no, grup: seriGrubu(hesap.no) } });
    }
    await tx.cariHesap.update({ where: { id: hesap.id }, data: { ad, no, grup: seriGrubu(no) } });
  });

  // Virman satirlari karsi hesabin kodunu aciklama metnine yazar; kod/ad degisince eskimesin.
  for (const t of tasinanlar) {
    if (t.no === t.h.no && t.ad === t.h.ad) continue;
    const kendi = await prisma.cariHareketi.findMany({ where: { hesapId: t.h.id, virmanId: { not: null } }, select: { virmanId: true, yon: true } });
    if (kendi.length === 0) continue;
    const karsilar = await prisma.cariHareketi.findMany({
      where: { virmanId: { in: kendi.map((k) => k.virmanId!) }, hesapId: { not: t.h.id } },
      select: { id: true, virmanId: true, yon: true, aciklama: true },
    });
    for (const x of karsilar) {
      if (!x.aciklama || !kendi.some((k) => k.virmanId === x.virmanId && k.yon !== x.yon)) continue;
      const metni = virmanBasligiYenile(x.aciklama, t);
      if (metni !== x.aciklama) await prisma.cariHareketi.update({ where: { id: x.id }, data: { aciklama: metni } });
    }
  }

  // Makbuz (SMM) gorevlerinin anahtari hesap kodunu tasir; yenilenmezse ayni gorev ikinci kez acilir.
  const gorevler = await prisma.is.findMany({ where: { kaynak: { startsWith: "smm:" } }, select: { id: true, kaynak: true } });
  for (const g of gorevler) {
    const parca = (g.kaynak ?? "").split(":");
    const t = tasinanlar.find((x) => x.h.no !== x.no && String(x.h.no) === parca[2]);
    if (t) await prisma.is.update({ where: { id: g.id }, data: { kaynak: [parca[0], parca[1], t.no, parca[3]].join(":") } });
  }
  yenile();
  return {};
}

export async function hesapGuncelle(id: string, formData: FormData) {
  await yoneticiyiDogrula();
  const hesap = await prisma.cariHesap.findUnique({ where: { id }, select: { no: true } });
  const sonuc = await hesapKodAdKaydet(id, Number(metin(formData, "no") || hesap?.no), metin(formData, "ad"), false);
  if (sonuc.dolu) throw new Error("Bu kod başka bir hesapta kullanılıyor.");
  if (sonuc.hata) throw new Error(sonuc.hata);
}

// Yerinde duzenleme: hatayi sayfayi bozmadan pencereye dondurur.
async function hesapSonucuyla(is: () => Promise<HesapSonucu | void>): Promise<HesapSonucu> {
  try {
    await yoneticiyiDogrula();
    return (await is()) ?? {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem yapılamadı." };
  }
}

export async function hesapYerindeKaydet(id: string, no: number, ad: string, takas: boolean) {
  return hesapSonucuyla(() => hesapKodAdKaydet(id, no, ad.trim(), takas));
}

export async function hesapYerindeEkle(no: number, ad: string, hesapTuru: string, varlikTuru = "") {
  const formData = new FormData();
  formData.set("no", String(no));
  formData.set("ad", ad);
  formData.set("hesapTuru", hesapTuru);
  formData.set("varlikTuru", varlikTuru);
  return hesapSonucuyla(() => hesapEkle(formData));
}

export async function hesapYerindeAktiflik(id: string, aktifMi: boolean) {
  return hesapSonucuyla(() => hesapAktifligiDegistir(id, aktifMi));
}

export async function hesapAktifligiDegistir(id: string, aktifMi: boolean) {
  await yoneticiyiDogrula();
  const hesap = await prisma.cariHesap.findUnique({ where: { id } });
  if (hesap?.paraHesabiMi && !aktifMi) throw new Error("Para Trafiği hesabı pasife alınamaz.");
  await prisma.cariHesap.update({ where: { id }, data: { aktifMi } });
  yenile();
}

export async function hesapSil(id: string, sifre?: string) {
  await silmeYetkisiniDogrula(sifre);
  const hesap = await prisma.cariHesap.findUnique({ where: { id } });
  if (!hesap) return;
  if (hesap.paraHesabiMi) throw new Error("Para Trafiği hesabı silinemez.");
  const [hareketSayisi, masrafSayisi, tasnifSayisi, aktarimSayisi] = await Promise.all([
    prisma.cariHareketi.count({ where: { hesapId: id } }),
    hesap.eskiKod ? prisma.dosyaMasrafi.count({ where: { cariKod: { kod: hesap.eskiKod } } }) : 0,
    hesap.eskiKod ? prisma.paraTrafigiTasnif.count({ where: { cariKod: { kod: hesap.eskiKod } } }) : 0,
    hesap.eskiKod ? prisma.dosyaAvansAktarimi.count({ where: { cariKod: { kod: hesap.eskiKod } } }) : 0,
  ]);
  if (hareketSayisi + masrafSayisi + tasnifSayisi + aktarimSayisi > 0) {
    throw new Error("Bu hesapta kayıt var, silinemez. İsterseniz pasife alabilirsiniz.");
  }
  await prisma.cariHesap.delete({ where: { id } });
  yenile();
}

// Dosyayi muvekkil ekonomisinin DISINDA tut / tekrar dahil et. Kayitlar silinmez;
// dosya muvekkil toplamlarina, sayfa sekmelerine ve secim kutularina girmez.
export async function dosyaEkonomiDurumuDegistir(dosyaId: string, disi: boolean) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için oturum açmalısınız.");
  await prisma.davaDosyasi.update({ where: { id: dosyaId }, data: { ekonomiDisi: disi } });
  yenile();
}

// Dosya Ekonomisi > Not: dosya basina birden cok serbest yazi sekmesi (yalniz buro ici); sekme adini kullanici verir.
export async function dosyaNotuEkle(dosyaId: string): Promise<{ id: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için oturum açmalısınız.");
  const son = await prisma.dosyaEkonomiNotu.findFirst({ where: { dosyaId }, orderBy: { sira: "desc" }, select: { sira: true } });
  const yeni = await prisma.dosyaEkonomiNotu.create({ data: { dosyaId, sira: (son?.sira ?? -1) + 1 } });
  yenile();
  return { id: yeni.id };
}

export async function dosyaNotuGuncelle(notId: string, veri: { baslik?: string; icerik?: string }) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için oturum açmalısınız.");
  const data: { baslik?: string; icerik?: string } = {};
  if (veri.baslik !== undefined) data.baslik = veri.baslik.trim().slice(0, 60) || "Yeni not";
  if (veri.icerik !== undefined) data.icerik = veri.icerik.slice(0, 20000);
  await prisma.dosyaEkonomiNotu.update({ where: { id: notId }, data });
  yenile();
}

export async function dosyaNotuSil(notId: string) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için oturum açmalısınız.");
  await prisma.dosyaEkonomiNotu.delete({ where: { id: notId } });
  yenile();
}

// TOPLU TASNIF: para trafigindeki bir parayi tek seferde birden fazla dosya ve hesaba boler.
// Her satir: hedef hesap (virman) ya da "Muvekkile Odeme" (para buroyu terk eder) + dosya + tutar.
// ör. borcludan gelen 50.000 TL -> 36.000 masraf iadesi (Harcama), 14.000 vekalet ucreti
// (Akdi Vekalet); veya muvekkilden gelen 330.000 TL'nin dosyalara/hesaplara ayristirilmasi.
async function topluTasnif_(musteriId: string, kapsamDosyaId: string, formData: FormData) {
  const hedefler = formData.getAll("hedefHesapId").map(String);
  const dosyalar = formData.getAll("dosyaId").map(String);
  const tutarlar = formData.getAll("tutar").map((t) => Number(String(t).replace(",", ".")));
  const aciklamalar = formData.getAll("satirAciklama").map(String);
  const tarih = tarihAl(formData);
  const satirSayisi = hedefler.length;
  if (satirSayisi === 0 || dosyalar.length !== satirSayisi || tutarlar.length !== satirSayisi) {
    throw new Error("En az bir tasnif satırı girmelisiniz.");
  }
  if (tutarlar.some((t) => !Number.isFinite(t) || t <= 0)) throw new Error("Her satırın tutarı sıfırdan büyük olmalıdır.");
  const havuzdan = !kapsamDosyaId || metin(formData, "kaynak") === "havuz";

  await prisma.$transaction(async (tx) => {
    const para = await tx.cariHesap.findFirst({ where: { paraHesabiMi: true, grup: paraGrubuAl(formData) } });
    if (!para) throw new Error("Para Trafiği hesabı bulunamadı.");
    const toplam = Math.round(tutarlar.reduce((t, x) => t + x, 0) * 100) / 100;
    const mevcut = await paraBakiyesi(tx, musteriId, havuzdan ? undefined : kapsamDosyaId, paraGrubuAl(formData));
    if (toplam > mevcut + 0.001) {
      throw new Error(
        `Tasnif toplamı ${toplam.toLocaleString("tr-TR")} TL; ${havuzdan ? "müvekkil havuzunda" : "bu dosyanın para trafiğinde"} yalnızca ${mevcut.toLocaleString("tr-TR")} TL var.`,
      );
    }
    for (let i = 0; i < satirSayisi; i++) {
      const dosyaId = kapsamDosyaId || dosyalar[i];
      if (!dosyaId) throw new Error(`${i + 1}. satır için dosya seçilmelidir.`);
      const sayac = await tx.dosyaMuvekkili.count({ where: { dosyaId, musteriId } });
      if (sayac === 0) throw new Error(`${i + 1}. satırdaki dosya bu müvekkile ait değil.`);
      const tutar = Math.round(tutarlar[i] * 100) / 100;
      const not = aciklamalar[i]?.trim();

      if (hedefler[i] === MUVEKKILE_ODEME) {
        await tx.cariHareketi.create({
          data: {
            musteriId, dosyaId, hesapId: para.id, yon: "BORC", tarih, tutar, havuzKaynakli: havuzdan,
            aciklama: `MÜVEKKİLE ÖDENDİ${not ? ` — ${not}` : ""}`,
          },
        });
        continue;
      }
      const hedef = await tx.cariHesap.findUnique({ where: { id: hedefler[i] } });
      if (!hedef || hedef.paraHesabiMi) throw new Error(`${i + 1}. satırda geçerli bir hedef hesap seçin.`);
      const virmanId = randomUUID();
      await tx.cariHareketi.create({
        data: {
          musteriId, dosyaId, hesapId: para.id, yon: "BORC", tarih, tutar, virmanId, havuzKaynakli: havuzdan,
          aciklama: `${hedef.no}-${hedef.ad.toLocaleUpperCase("tr-TR")} VİRMAN${not ? ` — ${not}` : ""}`,
        },
      });
      await tx.cariHareketi.create({
        data: {
          musteriId, dosyaId, hesapId: hedef.id, yon: "ALACAK", tarih, tutar, virmanId,
          aciklama: `${para.no}-${para.ad.toLocaleUpperCase("tr-TR")} VİRMAN${not ? ` — ${not}` : ""}`,
        },
      });
    }
  });
  await smmKontrol(kapsamDosyaId ? [kapsamDosyaId] : dosyalar);
  yenile();
}

// Dosyalar arasi virman: A dosyasindaki bir hesaptaki (fazla odeme / duran tutar) parayi, ayni muvekkilin
// B dosyasindaki bir hesaba aktarir. Iki satir (ayni virmanId): kaynakta BORC, hedefte ALACAK.
// Kaynakta aktarilabilir tutar: Para Trafigi'nde dosyanin kendi bakiyesi, normal hesapta fazla odeme
// (= -bakiye), tutulan (adliye) hesapta orada duran tutar (= +bakiye).
// grupId verilirse (Grup Dosya ekonomisinden gelindiyse) iki dosya da o gruba ait olmak zorunda.
async function dosyalarArasiVirman_(musteriId: string, formData: FormData, grupId?: string | null) {
  const kaynakDosyaId = metin(formData, "kaynakDosyaId");
  const hedefDosyaId = metin(formData, "hedefDosyaId");
  const kaynakHesapId = metin(formData, "kaynakHesapId");
  const hedefHesapId = metin(formData, "hedefHesapId") || kaynakHesapId;
  if (!kaynakDosyaId || !hedefDosyaId || !kaynakHesapId) throw new Error("Kaynak dosya, hedef dosya ve hesap seçilmelidir.");
  if (kaynakDosyaId === hedefDosyaId) throw new Error("Kaynak ve hedef dosya aynı olamaz; aynı dosyada hesaplar arası mahsup kullanın.");
  await Promise.all([dosyaMuvekkilinMi(musteriId, kaynakDosyaId), dosyaMuvekkilinMi(musteriId, hedefDosyaId)]);
  if (grupId) {
    const gruptaMi = await prisma.davaDosyasi.count({
      where: { id: { in: [kaynakDosyaId, hedefDosyaId] }, uyusmazlikGrubuId: grupId },
    });
    if (gruptaMi !== 2) throw new Error("Grup dosya ekonomisinde yalnızca gruptaki dosyalar arasında mahsup yapılabilir.");
  }
  const tutar = tutarAl(formData);
  const tarih = tarihAl(formData);
  const aciklamaEk = metin(formData, "aciklama");

  await prisma.$transaction(async (tx) => {
    const [kaynakHesap, hedefHesap, dosyalar] = await Promise.all([
      tx.cariHesap.findUnique({ where: { id: kaynakHesapId } }),
      tx.cariHesap.findUnique({ where: { id: hedefHesapId } }),
      tx.davaDosyasi.findMany({
        where: { id: { in: [kaynakDosyaId, hedefDosyaId] } },
        select: { id: true, kayitNo: true, altSiraNo: true, buroNo: true, dosyaNo: true, anaDosya: { select: { kayitNo: true } } },
      }),
    ]);
    if (!kaynakHesap || !hedefHesap) throw new Error("Geçerli bir hesap seçin.");
    const etiket = (id: string) => {
      const d = dosyalar.find((x) => x.id === id);
      return d ? dosyaEtiketiYaz(d) : "dosya";
    };

    let mevcut: number;
    if (kaynakHesap.paraHesabiMi) {
      mevcut = Math.max(0, await paraBakiyesi(tx, musteriId, kaynakDosyaId, kaynakHesap.grup === "BORCLU" ? "BORCLU" : "MUVEKKIL"));
    } else {
      const ozet = await kapsamOzeti({ musteriId, dosyaId: kaynakDosyaId });
      mevcut = aktarilabilirTutar(ozet.hesaplar.find((h) => h.hesapId === kaynakHesap.id), kaynakHesap.tutulanHesapMi);
    }
    if (tutar > mevcut + 0.001) {
      throw new Error(
        `${etiket(kaynakDosyaId)} dosyasındaki ${kaynakHesap.no} - ${kaynakHesap.ad} hesabında aktarılabilir tutar ${mevcut.toLocaleString("tr-TR")} TL; daha fazlası aktarılamaz.`,
      );
    }

    const virmanId = randomUUID();
    const ek = aciklamaEk ? ` — ${aciklamaEk}` : "";
    await tx.cariHareketi.create({
      data: {
        musteriId, dosyaId: kaynakDosyaId, hesapId: kaynakHesap.id, yon: "BORC", tarih, tutar, virmanId,
        aciklama: `${etiket(hedefDosyaId)} DOSYASINA AKTARIM (${hedefHesap.no}-${hedefHesap.ad.toLocaleUpperCase("tr-TR")})${ek}`,
      },
    });
    await tx.cariHareketi.create({
      data: {
        musteriId, dosyaId: hedefDosyaId, hesapId: hedefHesap.id, yon: "ALACAK", tarih, tutar, virmanId,
        aciklama: `${etiket(kaynakDosyaId)} DOSYASINDAN AKTARIM (${kaynakHesap.no}-${kaynakHesap.ad.toLocaleUpperCase("tr-TR")})${ek}`,
      },
    });
  });
  await smmKontrol([hedefDosyaId]);
  yenile();
}

// ---- Islem gunlugu sarmalayicilari: her islem geri alinabilir / yeniden uygulanabilir ----
// 201 - Para Trafigi (Karsi Taraf): ayni islemler, karsi taraf para hesabi uzerinde.
function karsiTarafForm(formData: FormData) {
  formData.set("paraGrup", "BORCLU");
  formData.delete("paraKaynagi");
  return formData;
}
export async function karsiOdemeEkle(musteriId: string, formData: FormData) {
  return odemeEkle(musteriId, karsiTarafForm(formData));
}
// Pencereden (yerinde mahsup) cagrilir: hata mesaji canlida da okunur gelsin diye {hata} dondurur.
export async function virmanYapSonuclu(karsi: boolean, musteriId: string, kapsamDosyaId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await (karsi ? karsiVirmanYap : virmanYap)(musteriId, kapsamDosyaId, formData);
  });
}
export async function karsiOdemeEkleSonuclu(musteriId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await karsiOdemeEkle(musteriId, formData);
  });
}
export async function dosyalarArasiVirmanSonuclu(musteriId: string, grupId: string | null, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await dosyalarArasiVirman(musteriId, formData, grupId);
  });
}
export async function topluTasnifSonuclu(karsi: boolean, musteriId: string, kapsamDosyaId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await (karsi ? karsiTopluTasnif : topluTasnif)(musteriId, kapsamDosyaId, formData);
  });
}
// Hizli islem cubugunun tek adimli girisleri: hata sayfayi bozmadan geri doner.
export async function odemeEkleSonuclu(musteriId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await odemeEkle(musteriId, formData);
  });
}
export async function borcEkleSonuclu(musteriId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await borcEkle(musteriId, formData);
  });
}
// Akdi Vekalet borçlandırması: kaydedilen borcun kimliğini de döndürür (ardından "Anlaşma kaydı açılsın mı?" sorulur).
export async function borcEkleHareketliSonuc(musteriId: string, formData: FormData): Promise<{ hata?: string; hareketId?: string }> {
  try {
    return { hareketId: await borcEkle(musteriId, formData) };
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}
export async function masrafEkleSonuclu(musteriId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await masrafEkle(musteriId, formData);
  });
}
// Adliyede/veznede duran paranin harcanmasi: tek islemde harcama hesabina borc yazilir ve duran paradan mahsup edilir.
export async function harcamayaCevirSonuclu(
  musteriId: string,
  dosyaId: string,
  harcamaHesapId: string,
  adliyeHesapId: string,
  adliyeAdi: string,
  formData: FormData,
): Promise<{ hata?: string }> {
  const not = String(formData.get("aciklama") ?? "").trim();
  formData.set("hedefHesapId", harcamaHesapId);
  formData.set("kaynak", `hesap:${adliyeHesapId}`);
  formData.set("borcTutari", String(formData.get("tutar") ?? ""));
  formData.set("borcAciklama", not || `${adliyeAdi} - harcandı`);
  return hataDondur(async () => {
    await virmanYap(musteriId, dosyaId, formData);
  });
}
// Gelen parayi tek pencerede birden fazla hesaba dagitir (her satir ayri mahsup/virman kaydi olur).
export async function dagitimYap(
  karsi: boolean,
  musteriId: string,
  kapsamDosyaId: string,
  tahsilatId: string,
  tarih: string,
  satirlar: { hedefHesapId: string; tutar: number }[],
  dosyaId?: string,
): Promise<{ hata?: string }> {
  const gecerli = satirlar.filter((x) => x.tutar > 0.001);
  if (gecerli.length === 0) return { hata: "Dağıtılacak en az bir tutar girin." };
  let yapilan = 0;
  try {
    for (const x of gecerli) {
      const fd = new FormData();
      fd.set("hedefHesapId", x.hedefHesapId);
      fd.set("tutar", String(x.tutar));
      fd.set("tarih", tarih);
      fd.set("tahsilatId", tahsilatId);
      fd.set("kaynak", kapsamDosyaId ? "dosya" : "havuz");
      if (!kapsamDosyaId && dosyaId) fd.set("dosyaId", dosyaId);
      if (karsi) fd.set("paraGrup", "BORCLU");
      await virmanYap(musteriId, kapsamDosyaId, fd);
      yapilan++;
    }
  } catch (e) {
    const mesaj = e instanceof Error ? e.message : "İşlem başarısız oldu.";
    return { hata: yapilan > 0 ? `${yapilan} satır dağıtıldı, sonrası yapılamadı: ${mesaj}` : mesaj };
  }
  return {};
}
export async function karsiVirmanYap(musteriId: string, kapsamDosyaId: string, formData: FormData) {
  return virmanYap(musteriId, kapsamDosyaId, karsiTarafForm(formData));
}
export async function karsiTopluTasnif(musteriId: string, kapsamDosyaId: string, formData: FormData) {
  return topluTasnif(musteriId, kapsamDosyaId, karsiTarafForm(formData));
}

export async function odemeEkle(...a: Parameters<typeof odemeEkle_>): ReturnType<typeof odemeEkle_> {
  // Tahsilat (para girisi) yalniz finans yetkilisi/yonetici: ekip uyesi "Tahsilat Bildirimi" (Hizli Veri Girisi > Para Trafigi Kaydet) yapar.
  if (!(await ekonomiDuzenleyebilirMi())) {
    throw new Error("Tahsilat kaydını yalnızca finans yetkilisi girebilir. Lütfen Hızlı Veri Girişi › Para Trafiği Kaydet ekranından Tahsilat Bildirimi yapın; finans yetkilisi teyit edince kayıt oluşur.");
  }
  return cariGunlukle("Ödeme kaydı eklendi", [a[0]], () => odemeEkle_(...a));
}
export async function borcEkle(...a: Parameters<typeof borcEkle_>): ReturnType<typeof borcEkle_> {
  return cariGunlukle("Borç kaydı eklendi", [a[0]], () => borcEkle_(...a));
}
export async function borcAzalt(...a: Parameters<typeof borcAzalt_>): ReturnType<typeof borcAzalt_> {
  return cariGunlukle("Dosya borcu azaltıldı (kapak hesabı)", [a[0]], () => borcAzalt_(...a));
}
export async function borcAzaltSonuclu(musteriId: string, formData: FormData): Promise<{ hata?: string }> {
  return hataDondur(async () => {
    await borcAzalt(musteriId, formData);
  });
}
export async function masrafEkle(...a: Parameters<typeof masrafEkle_>): ReturnType<typeof masrafEkle_> {
  return cariGunlukle("Masraf kaydı eklendi", [a[0]], () => masrafEkle_(...a));
}
export async function virmanYap(...a: Parameters<typeof virmanYap_>): ReturnType<typeof virmanYap_> {
  return cariGunlukle("Mahsup yapıldı", [a[0]], () => virmanYap_(...a));
}
export async function hareketSil(...a: Parameters<typeof hareketSil_>): ReturnType<typeof hareketSil_> {
  return cariGunlukle("Defter satırı silindi", async () => (await prisma.cariHareketi.findMany({ where: { id: a[0] }, select: { musteriId: true } })).map((x) => x.musteriId), () => hareketSil_(...a));
}
export async function virmanSil(...a: Parameters<typeof virmanSil_>): ReturnType<typeof virmanSil_> {
  return cariGunlukle("Mahsup silindi", async () => (await prisma.cariHareketi.findMany({ where: { virmanId: a[0] }, select: { musteriId: true } })).map((x) => x.musteriId), () => virmanSil_(...a));
}
export async function hareketGuncelle(...a: Parameters<typeof hareketGuncelle_>): ReturnType<typeof hareketGuncelle_> {
  return cariGunlukle("Defter satırı düzenlendi", async () => (await prisma.cariHareketi.findMany({ where: { id: a[0] }, select: { musteriId: true } })).map((x) => x.musteriId), () => hareketGuncelle_(...a));
}
export async function satirGuncelle(...a: Parameters<typeof satirGuncelle_>): ReturnType<typeof satirGuncelle_> {
  return cariGunlukle("Defter satırı düzenlendi", async () => (await prisma.cariHareketi.findMany({ where: a[0] === "virman" ? { virmanId: a[1] } : { id: a[1] }, select: { musteriId: true } })).map((x) => x.musteriId), () => satirGuncelle_(...a));
}
export async function topluSil(...a: Parameters<typeof topluSil_>): ReturnType<typeof topluSil_> {
  return cariGunlukle("Seçili defter kayıtları silindi", async () => (await prisma.cariHareketi.findMany({ where: { OR: [{ id: { in: a[0].filter((o) => o.tip === "hareket").map((o) => o.id) } }, { virmanId: { in: a[0].filter((o) => o.tip === "virman").map((o) => o.id) } }] }, select: { musteriId: true } })).map((x) => x.musteriId), () => topluSil_(...a));
}
export async function topluTarihDegistir(...a: Parameters<typeof topluTarihDegistir_>): ReturnType<typeof topluTarihDegistir_> {
  return cariGunlukle("Defter kayıtlarının tarihi değiştirildi", async () => (await prisma.cariHareketi.findMany({ where: { OR: [{ id: { in: a[0].filter((o) => o.tip === "hareket").map((o) => o.id) } }, { virmanId: { in: a[0].filter((o) => o.tip === "virman").map((o) => o.id) } }] }, select: { musteriId: true } })).map((x) => x.musteriId), () => topluTarihDegistir_(...a));
}
export async function topluVirman(...a: Parameters<typeof topluVirman_>): ReturnType<typeof topluVirman_> {
  return cariGunlukle("Seçili ödemeler mahsuplandı", async () => (await prisma.cariHareketi.findMany({ where: { id: { in: a[0].filter((o) => o.tip === "hareket").map((o) => o.id) } }, select: { musteriId: true } })).map((x) => x.musteriId), () => topluVirman_(...a));
}
export async function topluTasnif(...a: Parameters<typeof topluTasnif_>): ReturnType<typeof topluTasnif_> {
  return cariGunlukle("Toplu tasnif yapıldı", [a[0]], () => topluTasnif_(...a));
}
export async function dosyalarArasiVirman(musteriId: string, formData: FormData, grupId?: string | null) {
  return cariGunlukle("Dosyalar arası mahsup yapıldı", [musteriId], () => dosyalarArasiVirman_(musteriId, formData, grupId));
}
