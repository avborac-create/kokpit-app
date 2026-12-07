"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ilkIsGununeUzat } from "@/core/tarih/is-gunu";

const YOLLAR = ["UYAP", "PTT", "KEP", "NOTER", "ELDEN", "DIGER"];
const DURUM_ADI: Record<string, string> = { BEKLIYOR: "Bekliyor", TEBLIG_EDILDI: "Tebliğ edildi", IADE: "Bila tebliğ", GECERSIZ: "Geçersiz" };

type Iz = { t: string; kim: string; ozet: string };
const izEkle = (eski: unknown, kim: string, ozet: string): Iz[] => [...(Array.isArray(eski) ? (eski as Iz[]) : []), { t: new Date().toISOString(), kim, ozet }].slice(-50);

function metin(f: FormData, ad: string): string | null {
  const d = String(f.get(ad) ?? "").trim();
  return d === "" ? null : d;
}

function gunTarihi(d: string | null): Date | null {
  if (!d) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error("Geçersiz tarih.");
  return new Date(`${d}T00:00:00.000Z`);
}
const tarih = (f: FormData, ad: string) => gunTarihi(metin(f, ad));
const yaz = (d: Date | null) => (d ? d.toISOString().slice(0, 10).split("-").reverse().join(".") : "boş");

async function gorevAcikMi(id: string | null) {
  if (!id) return false;
  return !!(await prisma.is.findFirst({ where: { id, durum: { not: "TAMAMLANDI" } }, select: { id: true } }));
}

function yenile(dosyaId: string) {
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/isler");
}

// Tebligat kaydi ekler ya da (tebligatId verilirse) gunceller. Ekranda gizli olan alanlar gonderilmez ve bosalir.
export async function tebligatKaydet(dosyaId: string, tebligatId: string | null, f: FormData): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  try {
    const baslik = metin(f, "baslik");
    if (!baslik) return { hata: "Tebliğ edilen evrakın adı yazılmalıdır." };
    const mevcut = tebligatId ? await prisma.dosyaTebligati.findFirst({ where: { id: tebligatId, dosyaId } }) : null;
    if (tebligatId && !mevcut) return { hata: "Kayıt bulunamadı." };

    const yolHam = metin(f, "yol");
    const durumHam = metin(f, "durum") ?? "BEKLIYOR";
    const durum = DURUM_ADI[durumHam] ? durumHam : "BEKLIYOR";
    const sureHam = metin(f, "sureGun");
    const sureGun = sureHam ? Number.parseInt(sureHam, 10) : null;
    if (sureGun !== null && (!Number.isFinite(sureGun) || sureGun < 0)) return { hata: "Süre gün olarak girilmelidir." };
    const tebligTarihi = tarih(f, "tebligTarihi");
    let sonTarih = tarih(f, "sonTarih");
    // Son tarih bos ama teblig tarihi + sure varsa otomatik hesaplanir.
    if (!sonTarih && tebligTarihi && sureGun !== null) {
      sonTarih = ilkIsGununeUzat(new Date(tebligTarihi.getTime() + sureGun * 86400000));
    }
    const evrakDondu = f.get("evrakDondu") === "on";
    const veri = {
      yon: metin(f, "yon") === "GIDEN" ? "GIDEN" : "GELEN",
      baslik: baslik.slice(0, 300),
      muhatap: metin(f, "muhatap"),
      yol: yolHam && YOLLAR.includes(yolHam) ? yolHam : null,
      barkod: metin(f, "barkod")?.replace(/\s+/g, "") ?? null,
      gonderimTarihi: tarih(f, "gonderimTarihi"),
      tebligTarihi,
      bilaTarihi: durum === "IADE" ? tarih(f, "bilaTarihi") : null,
      bilaSebebi: durum === "IADE" ? metin(f, "bilaSebebi") : null,
      durum,
      sureGun,
      sonTarih,
      evrakDondu,
      donusTarihi: evrakDondu ? tarih(f, "donusTarihi") : null,
      not: metin(f, "not"),
    };

    // Sure gorevi: acik gorev varsa son gune gore guncellenir, yoksa istenirse acilir.
    let gorevId = mevcut?.gorevId ?? null;
    if (sonTarih) {
      if (await gorevAcikMi(gorevId)) {
        await prisma.is.update({ where: { id: gorevId! }, data: { vade: sonTarih, guncellemeTarihi: new Date() } });
      } else if (f.get("gorevAc") === "on") {
        const is = await prisma.is.create({
          data: { baslik: `Tebligat süresi: ${baslik}`.slice(0, 200), aciklama: veri.not, sorumluId: kullanici.kullaniciId, olusturanId: kullanici.kullaniciId, dosyaId, vade: sonTarih, zamanBaskisi: "SON_GUN" },
        });
        gorevId = is.id;
      }
    }

    // Donus evraki gorevi: evrak donunce kendiliginden kapanir.
    let donusGorevId = mevcut?.donusGorevId ?? null;
    if (evrakDondu) {
      if (await gorevAcikMi(donusGorevId)) {
        await prisma.is.update({ where: { id: donusGorevId! }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() } });
      }
    } else if (f.get("donusGorevAc") === "on" && !(await gorevAcikMi(donusGorevId))) {
      const is = await prisma.is.create({
        data: { baslik: `Dönüş evrakını takip et: ${baslik}`.slice(0, 200), sorumluId: kullanici.kullaniciId, olusturanId: kullanici.kullaniciId, dosyaId },
      });
      donusGorevId = is.id;
    }

    if (mevcut) {
      const farklar: string[] = [];
      if (mevcut.durum !== durum) farklar.push(`Durum: ${DURUM_ADI[mevcut.durum] ?? mevcut.durum} → ${DURUM_ADI[durum]}`);
      if (yaz(mevcut.tebligTarihi) !== yaz(veri.tebligTarihi)) farklar.push(`Tebliğ tarihi: ${yaz(mevcut.tebligTarihi)} → ${yaz(veri.tebligTarihi)}`);
      if (yaz(mevcut.sonTarih) !== yaz(sonTarih)) farklar.push(`Son gün: ${yaz(mevcut.sonTarih)} → ${yaz(sonTarih)}`);
      if (mevcut.evrakDondu !== evrakDondu) farklar.push(`Dönüş evrakı: ${evrakDondu ? "döndü" : "bekliyor"}`);
      await prisma.dosyaTebligati.update({
        where: { id: mevcut.id },
        data: { ...veri, gorevId, donusGorevId, gecmis: izEkle(mevcut.gecmis, kullanici.adSoyad, farklar.join("; ") || "Düzenlendi") },
      });
    } else {
      await prisma.dosyaTebligati.create({ data: { dosyaId, ...veri, gorevId, donusGorevId, gecmis: izEkle([], kullanici.adSoyad, "Eklendi") } });
    }
    yenile(dosyaId);
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "Kaydedilemedi." };
  }
}

// Silme geri alinabilir: kayit gizlenir, "Silinenler" listesinden geri getirilir.
export async function tebligatSilmeDurumu(dosyaId: string, tebligatId: string, sil: boolean): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  const mevcut = await prisma.dosyaTebligati.findFirst({ where: { id: tebligatId, dosyaId } });
  if (!mevcut) return { hata: "Kayıt bulunamadı." };
  await prisma.dosyaTebligati.update({
    where: { id: mevcut.id },
    data: { silinmeTarihi: sil ? new Date() : null, gecmis: izEkle(mevcut.gecmis, kullanici.adSoyad, sil ? "Silindi" : "Geri alındı") },
  });
  yenile(dosyaId);
  return {};
}

// PTT sorgu panelinden: yalniz sonuc ve tarihi islenir (son tarih bossa sureden hesaplanir).
export async function tebligatDurumGuncelle(dosyaId: string, tebligatId: string, durum: string, gun: string): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  if (!DURUM_ADI[durum]) return { hata: "Geçersiz durum." };
  if (gun && !/^\d{4}-\d{2}-\d{2}$/.test(gun)) return { hata: "Geçersiz tarih." };
  const mevcut = await prisma.dosyaTebligati.findFirst({ where: { id: tebligatId, dosyaId } });
  if (!mevcut) return { hata: "Kayıt bulunamadı." };
  const secilen = gunTarihi(gun || null);
  const bila = durum === "IADE";
  const teblig = bila || durum === "BEKLIYOR" ? null : secilen;
  const sonTarih = bila ? null : (mevcut.sonTarih ?? (teblig && mevcut.sureGun !== null ? ilkIsGununeUzat(new Date(teblig.getTime() + mevcut.sureGun * 86400000)) : null));
  await prisma.dosyaTebligati.update({
    where: { id: tebligatId },
    data: { durum, tebligTarihi: teblig, bilaTarihi: bila ? secilen : null, sonTarih, gecmis: izEkle(mevcut.gecmis, kullanici.adSoyad, `PTT sorgusu: ${DURUM_ADI[durum]}`) },
  });
  yenile(dosyaId);
  return {};
}
