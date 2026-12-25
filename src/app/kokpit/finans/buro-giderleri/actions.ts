"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { GRUPLAR } from "@/modules/buro-gider/sabitler";
import excel2026 from "@/modules/buro-gider/veri/gider-2026.json";

type Sonuc = { hata?: string; mesaj?: string };

async function yetkili() {
  const k = await mevcutKullanici();
  if (!k || !silebilirMi(k.rol)) throw new Error("Bu işlem için yetkiniz yok.");
  return k;
}
const yenile = () => revalidatePath("/kokpit/finans/buro-giderleri");
const hataMesaji = (e: unknown) => ({ hata: e instanceof Error ? e.message : "İşlem yapılamadı." });

function tutarAl(v: unknown): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const t = Math.round(Number(s.replace(",", ".")) * 100) / 100;
  if (!Number.isFinite(t) || t < 0) throw new Error("Tutar geçerli bir sayı olmalıdır.");
  return t;
}

// Bir kalemin bir aydaki tutarını girer/düzeltir. Tutar boşsa kayıt "BEKLIYOR" (görev) olur.
export async function giderKaydet(kalemId: string, yil: number, ay: number, formData: FormData): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const tutar = tutarAl(formData.get("tutar"));
    const aciklama = String(formData.get("aciklama") ?? "").trim() || null;
    const durum = tutar === null ? "BEKLIYOR" : "GIRILDI";
    const eski = await prisma.buroGiderKaydi.findUnique({ where: { kalemId_yil_ay: { kalemId, yil, ay } } });
    const kayit = await prisma.buroGiderKaydi.upsert({
      where: { kalemId_yil_ay: { kalemId, yil, ay } },
      create: { kalemId, yil, ay, tutar, durum, aciklama, olusturanAdi: k.adSoyad, guncelleyenAdi: k.adSoyad },
      update: { tutar, durum, aciklama, guncelleyenAdi: k.adSoyad },
    });
    await prisma.buroGiderIzi.create({
      data: {
        kayitId: kayit.id,
        islem: eski ? (tutar === null ? "BEKLEMEYE_AL" : "DUZELT") : "OLUSTUR",
        eskiTutar: eski?.tutar ?? null,
        yeniTutar: tutar,
        eskiDurum: eski?.durum ?? null,
        yeniDurum: durum,
        kimAdi: k.adSoyad,
      },
    });
    yenile();
    return {};
  } catch (e) {
    return hataMesaji(e);
  }
}

// Silmek yerine iptal: kayıt durur, toplamlara girmez, geri alınabilir.
export async function giderIptalGeriAl(kayitId: string, iptal: boolean): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const eski = await prisma.buroGiderKaydi.findUnique({ where: { id: kayitId } });
    if (!eski) throw new Error("Kayıt bulunamadı.");
    const yeniDurum = iptal ? "IPTAL" : eski.tutar === null ? "BEKLIYOR" : "GIRILDI";
    await prisma.buroGiderKaydi.update({ where: { id: kayitId }, data: { durum: yeniDurum, guncelleyenAdi: k.adSoyad } });
    await prisma.buroGiderIzi.create({
      data: { kayitId, islem: iptal ? "IPTAL" : "GERI_AL", eskiTutar: eski.tutar, yeniTutar: eski.tutar, eskiDurum: eski.durum, yeniDurum, kimAdi: k.adSoyad },
    });
    yenile();
    return {};
  } catch (e) {
    return hataMesaji(e);
  }
}

export async function kalemEkle(formData: FormData): Promise<Sonuc> {
  try {
    await yetkili();
    const ad = String(formData.get("ad") ?? "").trim();
    const grup = String(formData.get("grup") ?? "");
    const kanal = String(formData.get("kanal") ?? "").trim() || null;
    if (!ad) throw new Error("Kalem adı zorunludur.");
    if (!GRUPLAR.some((g) => g.k === grup)) throw new Error("Grup seçiniz.");
    const son = await prisma.buroGiderKalemi.aggregate({ where: { grup }, _max: { sira: true } });
    await prisma.buroGiderKalemi.upsert({
      where: { grup_ad: { grup, ad } },
      create: { grup, ad, kanal, sira: (son._max.sira ?? 0) + 1 },
      update: { aktif: true, kanal },
    });
    yenile();
    return {};
  } catch (e) {
    return hataMesaji(e);
  }
}

// Kalem adı/kanalı yerinde düzeltilir; kayıtlı tutarlara dokunulmaz.
export async function kalemDuzenle(id: string, formData: FormData): Promise<Sonuc> {
  try {
    await yetkili();
    const ad = String(formData.get("ad") ?? "").trim();
    const kanal = String(formData.get("kanal") ?? "").trim() || null;
    if (!ad) throw new Error("Kalem adı zorunludur.");
    await prisma.buroGiderKalemi.update({ where: { id }, data: { ad, kanal } });
    yenile();
    return {};
  } catch (e) {
    return hataMesaji(e);
  }
}

export async function kalemAktifYap(id: string, aktif: boolean): Promise<Sonuc> {
  try {
    await yetkili();
    await prisma.buroGiderKalemi.update({ where: { id }, data: { aktif } });
    yenile();
    return {};
  } catch (e) {
    return hataMesaji(e);
  }
}

// Seçilen aya, kaydı olmayan kalemler için geçen ayın tutarını getirir (kullanıcı sonra düzeltebilir).
export async function gecenAyiGetir(yil: number, ay: number): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const oy = ay === 1 ? 12 : ay - 1;
    const oyil = ay === 1 ? yil - 1 : yil;
    const [onceki, buAy] = await Promise.all([
      prisma.buroGiderKaydi.findMany({ where: { yil: oyil, ay: oy, durum: "GIRILDI", kalem: { aktif: true } } }),
      prisma.buroGiderKaydi.findMany({ where: { yil, ay }, select: { kalemId: true } }),
    ]);
    const var_ = new Set(buAy.map((b) => b.kalemId));
    let sayi = 0;
    for (const o of onceki) {
      if (var_.has(o.kalemId) || !o.tutar) continue;
      const kayit = await prisma.buroGiderKaydi.create({
        data: { kalemId: o.kalemId, yil, ay, tutar: o.tutar, kaynak: "GECEN_AY", aciklama: "Geçen aydan getirildi", olusturanAdi: k.adSoyad, guncelleyenAdi: k.adSoyad },
      });
      await prisma.buroGiderIzi.create({ data: { kayitId: kayit.id, islem: "OLUSTUR", yeniTutar: o.tutar, yeniDurum: "GIRILDI", kimAdi: k.adSoyad } });
      sayi++;
    }
    yenile();
    return { mesaj: `${sayi} kalem geçen aydan getirildi.` };
  } catch (e) {
    return hataMesaji(e);
  }
}

// Finans yetkilisinin 2026 Excel'i: yalnız eksik kayıtları ekler, var olana dokunmaz (tekrar basılabilir).
export async function excel2026Aktar(): Promise<Sonuc> {
  try {
    const k = await yetkili();
    const satirlar = excel2026 as { yil: number; ay: number; grup: string; ad: string; tutar: number; kanal: string; not_: string }[];
    const kalemId = new Map<string, string>();
    const sira = new Map<string, number>();
    let eklenen = 0;
    for (const s of satirlar) {
      const a = `${s.grup}|${s.ad}`;
      let id = kalemId.get(a);
      if (!id) {
        const n = (sira.get(s.grup) ?? 0) + 1;
        sira.set(s.grup, n);
        const kalem = await prisma.buroGiderKalemi.upsert({
          where: { grup_ad: { grup: s.grup, ad: s.ad } },
          create: { grup: s.grup, ad: s.ad, kanal: s.kanal || null, sira: n },
          update: {},
        });
        id = kalem.id;
        kalemId.set(a, id);
      }
      const var_ = await prisma.buroGiderKaydi.findUnique({ where: { kalemId_yil_ay: { kalemId: id, yil: s.yil, ay: s.ay } }, select: { id: true } });
      if (var_) continue;
      const kayit = await prisma.buroGiderKaydi.create({
        data: { kalemId: id, yil: s.yil, ay: s.ay, tutar: s.tutar, kaynak: "EXCEL", aciklama: s.not_ || null, olusturanAdi: k.adSoyad, guncelleyenAdi: k.adSoyad },
      });
      await prisma.buroGiderIzi.create({ data: { kayitId: kayit.id, islem: "OLUSTUR", yeniTutar: s.tutar, yeniDurum: "GIRILDI", kimAdi: `${k.adSoyad} (Excel aktarımı)` } });
      eklenen++;
    }
    yenile();
    return { mesaj: `Excel'den ${eklenen} kayıt eklendi (var olanlara dokunulmadı).` };
  } catch (e) {
    return hataMesaji(e);
  }
}
