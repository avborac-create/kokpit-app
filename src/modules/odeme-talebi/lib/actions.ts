"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { talepNo, tlYaz, toplamHesapla, YOL_SECENEKLERI, type TalepGirdisi } from "./ortak";

// Müvekkil Ödeme Talebi işlemleri. Cari kayıtlara YAZMAZ. Hiçbir şey silinmez: düzeltme eski toplamı izde
// bırakır, iptal işaretlenir (geri açılır), "geldi" yetkili tarafından geri alınabilir. Her adımın izi tutulur.

async function girisli() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Bu işlem için oturum açmalısınız.");
  return k;
}

const tarihOk = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t);
const gun = (t: string) => new Date(`${t}T12:00:00`);
const iz = (talepId: string, kim: string, ozet: string) => prisma.odemeTalebiIzi.create({ data: { talepId, kim, ozet } });

function yenile(musteriId: string, id?: string) {
  revalidatePath(`/kokpit/musteriler/${musteriId}`);
  revalidatePath("/kokpit/finans/odeme-iste");
  if (id) revalidatePath(`/kokpit/odeme-talebi/${id}`);
}

function dogrula(g: TalepGirdisi) {
  if (!tarihOk(g.talepTarihi)) throw new Error("Geçerli bir talep tarihi girin.");
  const kalemler = g.kalemler.filter((k) => k.dosyaTuru.trim() || k.masrafCesidi.trim() || k.tutar);
  if (kalemler.length === 0) throw new Error("En az bir kalem girin.");
  for (const k of kalemler) {
    if (!k.dosyaTuru.trim() || !k.masrafCesidi.trim()) throw new Error("Her kalemde dosya türü ve masraf çeşidi yazılmalı.");
    if (!Number.isFinite(k.tutar) || k.tutar <= 0) throw new Error("Her kalemin tutarı sıfırdan büyük olmalı.");
  }
  return kalemler;
}

const kalemVerisi = (kalemler: ReturnType<typeof dogrula>) =>
  kalemler.map((k, sira) => ({ sira, dosyaTuru: k.dosyaTuru.trim(), masrafCesidi: k.masrafCesidi.trim(), dosyaNo: k.dosyaNo.trim() || null, iadeVar: k.iadeVar, tutar: k.tutar }));

export async function talepOlustur(g: TalepGirdisi): Promise<string> {
  const k = await girisli();
  const kalemler = dogrula(g);
  const musteri = await prisma.musteri.findUnique({ where: { id: g.musteriId }, select: { id: true } });
  if (!musteri) throw new Error("Müvekkil bulunamadı.");
  const t = await prisma.odemeTalebi.create({
    data: {
      musteriId: g.musteriId,
      talepTarihi: gun(g.talepTarihi),
      karsiTaraf: g.karsiTaraf.trim() || null,
      konu: g.konu.trim() || null,
      hesapMetni: g.hesapMetni.trim() || null,
      istenenKisi: g.istenenKisi?.trim() || null,
      isteyenId: g.isteyenId || k.kullaniciId,
      olusturanId: k.kullaniciId,
      kalemler: { create: kalemVerisi(kalemler) },
    },
  });
  await iz(t.id, k.adSoyad, `Talep oluşturuldu (${tlYaz(toplamHesapla(kalemler))} ₺)`);
  yenile(g.musteriId);
  return t.id;
}

// Gönderilmiş ya da gelmiş talep de düzeltilebilir; eski toplam izde kalır.
export async function talepDuzelt(id: string, g: TalepGirdisi): Promise<void> {
  const k = await girisli();
  const kalemler = dogrula(g);
  const eski = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true, kalemler: { select: { tutar: true } } } });
  if (!eski) throw new Error("Talep bulunamadı.");
  if (eski.durum === "IPTAL") throw new Error("İptal edilmiş talep düzeltilemez; önce geri açın.");
  if (eski.durum === "GELDI" && !(await ekonomiDuzenleyebilirMi())) throw new Error("Para gelmiş bir talebi yalnız yönetici ya da finans yetkilisi düzeltebilir.");
  const eskiToplam = toplamHesapla(eski.kalemler.map((x) => ({ tutar: Number(x.tutar) })));
  await prisma.$transaction([
    prisma.odemeTalebiKalemi.deleteMany({ where: { talepId: id } }),
    prisma.odemeTalebi.update({
      where: { id },
      data: {
        talepTarihi: gun(g.talepTarihi),
        karsiTaraf: g.karsiTaraf.trim() || null,
        konu: g.konu.trim() || null,
        hesapMetni: g.hesapMetni.trim() || null,
        istenenKisi: g.istenenKisi?.trim() || null,
        isteyenId: g.isteyenId || null,
        kalemler: { create: kalemVerisi(kalemler) },
      },
    }),
  ]);
  await iz(id, k.adSoyad, `Talep düzeltildi (toplam ${tlYaz(eskiToplam)} ₺ → ${tlYaz(toplamHesapla(kalemler))} ₺)`);
  yenile(eski.musteriId, id);
}

async function hatirlatmayiKapat(id: string) {
  await prisma.is.updateMany({ where: { kaynak: `odemetalebi:${id}`, durum: { not: "TAMAMLANDI" } }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date() } });
}

// Hatırlatma görevi: kaynak "odemetalebi:<id>"; sorumlusu talebi isteyen kişi. Tarih boşsa görev açılmaz/kapanır.
async function hatirlatmaGoreviniAyarla(id: string, tarih: string | null, kimlikId: string) {
  await hatirlatmayiKapat(id);
  if (!tarih) return;
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { no: true, talepTarihi: true, isteyenId: true, gonderimYolu: true, musteri: { select: { adSoyadUnvan: true } }, kalemler: { select: { tutar: true } } } });
  if (!t) return;
  await prisma.is.create({
    data: {
      tur: "PARCA",
      baslik: `Ödeme talebi takibi: ${t.musteri.adSoyadUnvan} — ${tlYaz(toplamHesapla(t.kalemler.map((x) => ({ tutar: Number(x.tutar) }))))} ₺`,
      aciklama: `${talepNo(t.no, t.talepTarihi)} müvekkile gönderildi${t.gonderimYolu ? ` (${t.gonderimYolu})` : ""}; ödeme gelmediyse müvekkille görüşün. Para gelince ya da talep iptal edilince bu görev kendiliğinden kapanır.`,
      kaynak: `odemetalebi:${id}`,
      vade: gun(tarih),
      sorumluId: t.isteyenId ?? kimlikId,
      olusturanId: kimlikId,
    },
  });
}

export async function gonderildiIsaretle(id: string, tarih: string, yol: string, hatirlatmaTarihi: string | null): Promise<void> {
  const k = await girisli();
  if (!tarihOk(tarih)) throw new Error("Gönderim tarihini seçin.");
  if (!(YOL_SECENEKLERI as readonly string[]).includes(yol)) throw new Error("Hangi yoldan gönderildiğini seçin.");
  if (hatirlatmaTarihi && !tarihOk(hatirlatmaTarihi)) throw new Error("Geçerli bir hatırlatma tarihi seçin.");
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true } });
  if (!t) throw new Error("Talep bulunamadı.");
  if (t.durum === "IPTAL" || t.durum === "GELDI") throw new Error("Bu talep artık gönderildi olarak işaretlenemez.");
  await prisma.odemeTalebi.update({ where: { id }, data: { durum: "GONDERILDI", gonderimTarihi: gun(tarih), gonderimYolu: yol, hatirlatmaTarihi: hatirlatmaTarihi ? gun(hatirlatmaTarihi) : null } });
  await hatirlatmaGoreviniAyarla(id, hatirlatmaTarihi, k.kullaniciId);
  await iz(id, k.adSoyad, `Müvekkile gönderildi (${yol}, ${tarih.split("-").reverse().join(".")})${hatirlatmaTarihi ? `; hatırlatma ${hatirlatmaTarihi.split("-").reverse().join(".")}` : ""}`);
  yenile(t.musteriId, id);
}

// Hatırlatma gününü değiştirir ya da kaldırır (boş tarih); görev buna göre güncellenir.
export async function hatirlatmayiDegistir(id: string, tarih: string | null): Promise<void> {
  const k = await girisli();
  if (tarih && !tarihOk(tarih)) throw new Error("Geçerli bir hatırlatma tarihi seçin.");
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true } });
  if (!t) throw new Error("Talep bulunamadı.");
  if (t.durum !== "GONDERILDI") throw new Error("Hatırlatma yalnız gönderilmiş ve henüz gelmemiş talepte ayarlanır.");
  await prisma.odemeTalebi.update({ where: { id }, data: { hatirlatmaTarihi: tarih ? gun(tarih) : null } });
  await hatirlatmaGoreviniAyarla(id, tarih, k.kullaniciId);
  await iz(id, k.adSoyad, tarih ? `Hatırlatma ${tarih.split("-").reverse().join(".")} olarak ayarlandı` : "Hatırlatma kaldırıldı");
  yenile(t.musteriId, id);
}

export async function geldiIsaretle(id: string, tarih: string, banka: string): Promise<void> {
  const k = await girisli();
  if (!tarihOk(tarih)) throw new Error("Geldiği tarihi seçin.");
  const bankaTemiz = banka.trim().slice(0, 120);
  if (!bankaTemiz) throw new Error("Paranın geldiği bankayı yazın.");
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true } });
  if (!t) throw new Error("Talep bulunamadı.");
  if (t.durum === "IPTAL") throw new Error("İptal edilmiş talep için para geldi işaretlenemez; önce geri açın.");
  await prisma.odemeTalebi.update({ where: { id }, data: { durum: "GELDI", geldiTarihi: gun(tarih), geldiBanka: bankaTemiz } });
  await hatirlatmayiKapat(id);
  await iz(id, k.adSoyad, `Para geldi işaretlendi (${tarih.split("-").reverse().join(".")}, ${bankaTemiz})`);
  yenile(t.musteriId, id);
}

// Yanlış "geldi" işaretini geri alır (yetkili); talep tekrar "gönderildi" durumuna döner.
export async function geldiGeriAl(id: string): Promise<void> {
  const k = await girisli();
  if (!(await ekonomiDuzenleyebilirMi())) throw new Error("Bunu yalnız yönetici ya da finans yetkilisi yapabilir.");
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true, gonderimTarihi: true } });
  if (!t || t.durum !== "GELDI") throw new Error("Talep 'geldi' durumunda değil.");
  await prisma.odemeTalebi.update({ where: { id }, data: { durum: t.gonderimTarihi ? "GONDERILDI" : "TASLAK", geldiTarihi: null, geldiBanka: null } });
  await iz(id, k.adSoyad, "'Geldi' işareti geri alındı");
  yenile(t.musteriId, id);
}

export async function iptalEt(id: string, neden: string): Promise<void> {
  const k = await girisli();
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true } });
  if (!t) throw new Error("Talep bulunamadı.");
  if (t.durum === "GELDI" && !(await ekonomiDuzenleyebilirMi())) throw new Error("Para gelmiş talebi yalnız yönetici ya da finans yetkilisi iptal edebilir.");
  await prisma.odemeTalebi.update({ where: { id }, data: { durum: "IPTAL", iptalNedeni: neden.trim().slice(0, 300) || null } });
  await hatirlatmayiKapat(id);
  await iz(id, k.adSoyad, `İptal edildi${neden.trim() ? `: ${neden.trim().slice(0, 300)}` : ""}`);
  yenile(t.musteriId, id);
}

export async function geriAc(id: string): Promise<void> {
  const k = await girisli();
  const t = await prisma.odemeTalebi.findUnique({ where: { id }, select: { musteriId: true, durum: true, gonderimTarihi: true, geldiTarihi: true } });
  if (!t || t.durum !== "IPTAL") throw new Error("Talep iptal durumunda değil.");
  await prisma.odemeTalebi.update({ where: { id }, data: { durum: t.geldiTarihi ? "GELDI" : t.gonderimTarihi ? "GONDERILDI" : "TASLAK", iptalNedeni: null } });
  await iz(id, k.adSoyad, "İptal geri alındı (talep yeniden açıldı)");
  yenile(t.musteriId, id);
}
