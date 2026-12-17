"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiYetkisiniDogrula } from "@/core/auth/finans-yetki";
import { cariGunlukle } from "@/core/gunluk/islem-gunlugu";
import { akdiVekaletDurumu, anlasmaListesi, kdvliTutar } from "@/modules/dava-dosyasi/lib/anlasma";

function yenile() {
  revalidatePath("/kokpit", "layout");
}

const metin = (formData: FormData, alan: string) => String(formData.get(alan) ?? "").trim();
const metinVeyaNull = (formData: FormData, alan: string) => metin(formData, alan) || null;

function sayiVeyaNull(formData: FormData, alan: string): number | null {
  const ham = metin(formData, alan).replace("%", "").replace(",", ".").trim();
  if (!ham) return null;
  const n = Number(ham);
  if (!Number.isFinite(n) || n < 0) throw new Error("Tutar geçerli bir sayı olmalıdır.");
  return n;
}

async function oturum() {
  const kullanici = await mevcutKullanici();
  if (!kullanici) throw new Error("Bu işlem için oturum açmalısınız.");
  return kullanici;
}

async function dosyaMuvekkilinMi(musteriId: string, dosyaId: string) {
  const sayac = await prisma.dosyaMuvekkili.count({ where: { dosyaId, musteriId } });
  if (sayac === 0) throw new Error("Dosya bu müvekkile ait değil.");
}

// Yuzdeli anlasmada matrah henuz bilinmiyorsa "matrahi gir" gorevi acik durur; matrah girilince
// ya da anlasma iptal edilince kendiliginden kapanir.
async function matrahGoreviniGuncelle(anlasmaId: string, kullaniciId: string) {
  const a = await prisma.muvekkilAnlasma.findUnique({ where: { id: anlasmaId } });
  if (!a) return;
  const kaynak = `anlasma-matrah:${a.id}`;
  const acik = await prisma.is.findFirst({ where: { kaynak, durum: { not: "TAMAMLANDI" } }, select: { id: true } });
  const eksik = a.iptalTarihi === null && a.yuzde !== null && a.matrah === null;
  if (eksik && !acik) {
    await prisma.is.create({
      data: {
        baslik: `Anlaşma matrahını girin: %${Number(a.yuzde)} ${a.konu ?? ""}`.trim(),
        aciklama:
          "Yüzdeye dayalı anlaşmada makine / sözleşme değeri henüz girilmedi. Değer girilince görev kendiliğinden kapanır." +
          (a.dosyaId ? `\nDosya: /kokpit/dava-dosyalari/${a.dosyaId}?sekme=ekonomi` : ""),
        tur: "PARCA",
        kaynak,
        sorumluId: kullaniciId,
        olusturanId: kullaniciId,
      },
    });
  } else if (!eksik && acik) {
    await prisma.is.update({ where: { id: acik.id }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() } });
  }
}

// anlasmaId bossa YENI anlasma ekler, doluysa o anlasmayi duzeltir.
export async function anlasmaKaydet(musteriId: string, dosyaId: string, anlasmaId: string, formData: FormData) {
  const kullanici = await oturum();
  const kapsamDosyaId = dosyaId || null;
  if (kapsamDosyaId) await dosyaMuvekkilinMi(musteriId, kapsamDosyaId);

  const kdv = metin(formData, "kdv");
  const tarihHam = metin(formData, "anlasmaTarihi");
  const yuzde = sayiVeyaNull(formData, "yuzde");
  const veri = {
    konu: metinVeyaNull(formData, "konu"),
    // Yuzde girilmisse bedel yuzdeden hesaplanir; sabit bedel tutulmaz.
    hizmetBedeli: yuzde === null ? sayiVeyaNull(formData, "hizmetBedeli") : null,
    yuzde,
    matrah: yuzde === null ? null : sayiVeyaNull(formData, "matrah"),
    kdvDahilMi: kdv === "dahil" ? true : kdv === "haric" ? false : null,
    kdvOrani: sayiVeyaNull(formData, "kdvOrani") ?? 20,
    odemeSekliId: metinVeyaNull(formData, "odemeSekliId"),
    odemeKanaliId: metinVeyaNull(formData, "odemeKanaliId"),
    odemePlani: metinVeyaNull(formData, "odemePlani"),
    basariPrimi: metinVeyaNull(formData, "basariPrimi"),
    masrafSorumlusuId: metinVeyaNull(formData, "masrafSorumlusuId"),
    anlasmaTarihi: tarihHam ? new Date(tarihHam) : null,
    belgeReferansi: metinVeyaNull(formData, "belgeReferansi"),
    notlar: metinVeyaNull(formData, "notlar"),
    kaydedenAdi: kullanici.adSoyad,
  };

  let id = anlasmaId;
  if (id) {
    const { count } = await prisma.muvekkilAnlasma.updateMany({ where: { id, musteriId, dosyaId: kapsamDosyaId }, data: veri });
    if (count === 0) throw new Error("Anlaşma bulunamadı.");
  } else {
    id = (await prisma.muvekkilAnlasma.create({ data: { musteriId, dosyaId: kapsamDosyaId, ...veri } })).id;
  }
  await matrahGoreviniGuncelle(id, kullanici.kullaniciId);
  // "Akdi Vekalet'i borclandir" isaretliyse ayni kayitla borc da yazilir (zaten yazilmissa ya da tutar belli degilse atlanir).
  if (kapsamDosyaId && formData.get("borclandir") === "on") {
    const liste = await anlasmaListesi(musteriId, kapsamDosyaId);
    const kaydedilen = liste.find((x) => x.id === id);
    const tutarVar = kaydedilen && (kdvliTutar(kaydedilen) ?? 0) > 0;
    if (tutarVar && !(await akdiVekaletDurumu(musteriId, kapsamDosyaId, liste)).durumlar.has(id)) await anlasmaAkdiVekaleteYaz(id);
  }
  yenile();
}

// Iptal (silmez) ve geri alma. Hesaba yazilmis borc varsa ona dokunulmaz.
export async function anlasmaIptalDurumu(anlasmaId: string, iptal: boolean) {
  const kullanici = await oturum();
  await ekonomiYetkisiniDogrula();
  await prisma.muvekkilAnlasma.update({ where: { id: anlasmaId }, data: { iptalTarihi: iptal ? new Date() : null, kaydedenAdi: kullanici.adSoyad } });
  await matrahGoreviniGuncelle(anlasmaId, kullanici.kullaniciId);
  yenile();
}

// Muvekkil genel anlasmasini bu dosyaya kopyalar (borc dosya uzerinden yazilir).
export async function anlasmaDosyayaKopyala(anlasmaId: string, dosyaId: string) {
  const kullanici = await oturum();
  const a = await prisma.muvekkilAnlasma.findUnique({ where: { id: anlasmaId } });
  if (!a || a.dosyaId !== null) throw new Error("Anlaşma bulunamadı.");
  await dosyaMuvekkilinMi(a.musteriId, dosyaId);
  const yeni = await prisma.muvekkilAnlasma.create({
    data: {
      musteriId: a.musteriId,
      dosyaId,
      konu: a.konu,
      hizmetBedeli: a.hizmetBedeli,
      yuzde: a.yuzde,
      matrah: a.matrah,
      kdvDahilMi: a.kdvDahilMi,
      kdvOrani: a.kdvOrani,
      odemeSekliId: a.odemeSekliId,
      odemeKanaliId: a.odemeKanaliId,
      odemePlani: a.odemePlani,
      basariPrimi: a.basariPrimi,
      masrafSorumlusuId: a.masrafSorumlusuId,
      anlasmaTarihi: a.anlasmaTarihi,
      belgeReferansi: a.belgeReferansi,
      notlar: a.notlar,
      kaydedenAdi: kullanici.adSoyad,
    },
  });
  await matrahGoreviniGuncelle(yeni.id, kullanici.kullaniciId);
  yenile();
}

async function dosyaAnlasmasi(anlasmaId: string) {
  const a = await prisma.muvekkilAnlasma.findUnique({ where: { id: anlasmaId } });
  if (!a?.dosyaId || a.iptalTarihi) throw new Error("Anlaşma bulunamadı.");
  await dosyaMuvekkilinMi(a.musteriId, a.dosyaId);
  return { ...a, dosyaId: a.dosyaId };
}

// Anlasma bedelini (KDV'li) dosyanin Akdi Vekalet hesabina BORC olarak yazar; anlasma basina bir kez.
export async function anlasmaAkdiVekaleteYaz(anlasmaId: string) {
  await oturum();
  const a = await dosyaAnlasmasi(anlasmaId);
  const liste = await anlasmaListesi(a.musteriId, a.dosyaId);
  const veri = liste.find((x) => x.id === anlasmaId);
  const tutar = veri ? kdvliTutar(veri) : null;
  if (!veri || tutar === null || tutar <= 0) throw new Error("Önce bedeli (ya da yüzde ile değeri) girin.");
  const hesap = await prisma.cariHesap.findFirst({ where: { eskiKod: "akdi_vekalet_hesabi" } });
  if (!hesap) throw new Error("Akdi Vekalet hesabı bulunamadı.");
  if ((await akdiVekaletDurumu(a.musteriId, a.dosyaId, liste)).durumlar.has(anlasmaId)) {
    throw new Error("Bu anlaşmanın bedeli zaten hesaba yazılmış.");
  }
  const konu = veri.konu ?? "hizmet bedeli";
  const yuzdeNotu = veri.yuzde !== null ? ` %${veri.yuzde}` : "";
  const kdvNotu = veri.kdvDahilMi === false ? ` (KDV %${veri.kdvOrani} dahil)` : veri.kdvDahilMi ? " (KDV dahil)" : "";
  await cariGunlukle("Anlaşma bedeli hesaba yazıldı", [a.musteriId], async () => {
    const hareket = await prisma.cariHareketi.create({
      data: {
        musteriId: a.musteriId,
        dosyaId: a.dosyaId,
        hesapId: hesap.id,
        yon: "BORC",
        tarih: veri.anlasmaTarihi ?? new Date(),
        tutar,
        aciklama: `AKDİ VEKALET — ${konu}${yuzdeNotu} (anlaşma)${kdvNotu}`,
      },
    });
    await prisma.muvekkilAnlasma.update({ where: { id: anlasmaId }, data: { borcHareketiId: hareket.id } });
  });
  yenile();
}

// Hesapta ELLE yazilmis bir borcu anlasmaya baglar (ikinci kez yazilmasin) ya da bagi kaldirir.
export async function anlasmaBorcBagla(anlasmaId: string, hareketId: string) {
  await oturum();
  const a = await dosyaAnlasmasi(anlasmaId);
  if (hareketId) {
    const h = await prisma.cariHareketi.count({ where: { id: hareketId, musteriId: a.musteriId, dosyaId: a.dosyaId, yon: "BORC" } });
    const baskasinda = await prisma.muvekkilAnlasma.count({ where: { borcHareketiId: hareketId, id: { not: anlasmaId } } });
    if (!h || baskasinda) throw new Error("Bu borç kaydı bağlanamaz.");
  }
  await prisma.muvekkilAnlasma.update({ where: { id: anlasmaId }, data: { borcHareketiId: hareketId || null } });
  yenile();
}

// Akdi Vekalet'e yazılan bir borcu Anlaşmalar paneline kayıt olarak açar ("Anlaşma kaydı açılsın mı?" → Evet).
// Tutar, tarih ve dosya borç kaydından alınır; anlaşma o borca bağlanır (aynı bedel ikinci kez borçlandırılmaz).
// Geri dönüş: anlaşma Anlaşmalar panelinden düzeltilebilir ya da iptal edilebilir (silinmez); kaydeden adı tutulur.
export async function borcuAnlasmayaDonustur(hareketId: string): Promise<{ hata?: string }> {
  try {
    const kullanici = await oturum();
    const h = await prisma.cariHareketi.findUnique({ where: { id: hareketId }, include: { hesap: { select: { eskiKod: true } } } });
    if (!h || h.yon !== "BORC" || !h.dosyaId || h.hesap.eskiKod !== "akdi_vekalet_hesabi") throw new Error("Borç kaydı bulunamadı.");
    await dosyaMuvekkilinMi(h.musteriId, h.dosyaId);
    if (await prisma.muvekkilAnlasma.count({ where: { borcHareketiId: h.id } })) throw new Error("Bu borç için anlaşma kaydı zaten açılmış.");
    const konu = (h.aciklama ?? "").replace(/^AKDİ VEKALET\s*—\s*/i, "").trim() || null;
    const anlasma = await prisma.muvekkilAnlasma.create({
      data: {
        musteriId: h.musteriId,
        dosyaId: h.dosyaId,
        konu,
        hizmetBedeli: h.tutar,
        kdvDahilMi: true,
        anlasmaTarihi: h.tarih,
        borcHareketiId: h.id,
        notlar: "Akdi Vekalet borçlandırmasından otomatik açıldı.",
        kaydedenAdi: kullanici.adSoyad,
      },
    });
    await matrahGoreviniGuncelle(anlasma.id, kullanici.kullaniciId);
    yenile();
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem başarısız oldu." };
  }
}
