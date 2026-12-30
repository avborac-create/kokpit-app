"use server";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { ISARETLER, sutunBul, type Deger } from "./tablo-sutunlari";

// Tahsilat Tablosu'nda hücre yazma. Google Sheets'e ve cari hesaplara dokunmaz; her değişikliğin önceki hali saklanır.

// v yoksa düzeltme kalkar, kaynaktaki değer geri gelir. k = "_sil": satırı kaldırır (v yoksa geri getirir).
export type HucreYazisi = { id: string; k: string; v?: Deger; liste: "GENEL" | "SIGORTA"; donem: string | null };
export type GecmisKaydi = { k: string; once: Deger | null; sonra: Deger | null; kim: string; zaman: string };
type Alanlar = Record<string, Deger>;
const EN_COK = 5000;

async function yetkili() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı, yeniden giriş yapın.");
  if (!(await modulErisimiVarMi("finans")) || !(await ekonomiDuzenleyebilirMi())) throw new Error("Tabloyu yalnız finans yetkilisi ve yönetici değiştirebilir.");
  return k.adSoyad;
}

function degerDenetle(k: string, v: Deger): Deger {
  const s = sutunBul(k);
  if (!s || s.tip === "hesap") throw new Error("Bu sütuna yazılamaz.");
  if (typeof v === "number") {
    if (s.tip !== "sayi" || !Number.isFinite(v) || Math.abs(v) >= 1e12) throw new Error(`${s.ad} için geçersiz sayı.`);
    return Math.round(v * 100) / 100;
  }
  if (typeof v !== "string" || v.length > 4000) throw new Error(`${s.ad} için geçersiz değer.`);
  if (v === "") return v;
  if (k === "tutar") throw new Error("Tutar sayı olmalı.");
  if (k === "tarih" && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) throw new Error("Tarih geçersiz.");
  if ((k === "objekt" || k === "cari") && !ISARETLER.some(([x]) => x === v)) throw new Error(`${s.ad} için geçersiz işaret.`);
  return v;
}

async function kokpitKaydiVarMi(ids: string[]): Promise<Set<string>> {
  const al = (o: string) => ids.filter((i) => i.startsWith(o)).map((i) => i.slice(2));
  const sorgu = (o: string) => ({ where: { id: { in: al(o) } }, select: { id: true } });
  const [b, g, h, c] = await Promise.all([prisma.bankaSatiri.findMany(sorgu("b:")), prisma.gelenOdemeKaydi.findMany(sorgu("g:")), prisma.paraHavuzuGirisi.findMany(sorgu("h:")), prisma.cariHareketi.findMany(sorgu("c:"))]);
  return new Set([...b.map((x) => `b:${x.id}`), ...g.map((x) => `g:${x.id}`), ...h.map((x) => `h:${x.id}`), ...c.map((x) => `c:${x.id}`)]);
}

export async function hucreleriYaz(yazilar: HucreYazisi[]): Promise<{ hata?: string; zaman: number; kayip: string[] }> {
  try {
    const kim = await yetkili();
    if (!Array.isArray(yazilar) || yazilar.length === 0) return { zaman: Date.now(), kayip: [] };
    if (yazilar.length > EN_COK) throw new Error(`Bir seferde en çok ${EN_COK} hücre yazılabilir.`);
    const gruplar = new Map<string, HucreYazisi[]>();
    for (const y of yazilar) {
      if (typeof y.id !== "string" || !/^([sbghc]:[\w-]{1,60}|y:[0-9a-f-]{36})$/.test(y.id)) throw new Error("Satır tanınmadı.");
      if (y.k === "_sil" && !/^[sy]:/.test(y.id)) throw new Error("Kokpit'e girilen kayıt Gelen Paralar ekranından silinir.");
      gruplar.set(y.id, [...(gruplar.get(y.id) ?? []), y.k === "_sil" || y.v === undefined ? y : { ...y, v: degerDenetle(y.k, y.v) }]);
    }
    const ids = [...gruplar.keys()];
    const [sheet, kokpit] = await Promise.all([
      prisma.tahsilatTabloSatiri.findMany({ where: { id: { in: ids.filter((i) => i.startsWith("s:")).map((i) => i.slice(2)) } }, omit: { alanlar: true }, include: { kaynak: { select: { sheetId: true, tur: true } } } }),
      kokpitKaydiVarMi(ids),
    ]);
    const satir = new Map(sheet.map((s) => [`s:${s.id}`, s]));
    const kayip = ids.filter((i) => !i.startsWith("y:") && !satir.has(i) && !kokpit.has(i));
    const zaman = new Date().toISOString();
    await prisma.$transaction(
      async (tx) => {
        // Aynı satıra iki kişi aynı anda yazarsa biri ötekinin hücresini silmesin.
        await tx.$queryRaw`SELECT "id" FROM "tahsilat_satir_duzeltmeleri" WHERE "kayitId" = ANY(${ids}) ORDER BY "id" FOR UPDATE`;
        const mevcut = new Map((await tx.tahsilatSatirDuzeltmesi.findMany({ where: { kayitId: { in: ids } } })).map((d) => [d.kayitId, d]));
        const yeniler: Prisma.TahsilatSatirDuzeltmesiCreateManyInput[] = [];
        for (const [id, liste] of gruplar) {
          if (kayip.includes(id)) continue;
          const m = mevcut.get(id);
          const alanlar: Alanlar = { ...((m?.alanlar as Alanlar) ?? {}) };
          const gecmis = [...((m?.gecmis as unknown as GecmisKaydi[]) ?? [])];
          let kaldirilma = m?.kaldirilma ?? null;
          for (const y of liste) {
            if (y.k === "_sil") {
              gecmis.push({ k: "_sil", once: kaldirilma ? 1 : null, sonra: y.v ? 1 : null, kim, zaman });
              kaldirilma = y.v ? new Date() : null;
              continue;
            }
            const once = y.k in alanlar ? alanlar[y.k] : null;
            if (y.v === undefined) delete alanlar[y.k];
            else alanlar[y.k] = y.v;
            gecmis.push({ k: y.k, once, sonra: y.v ?? null, kim, zaman });
          }
          const veri = { alanlar, gecmis: gecmis.slice(-1000) as unknown as Prisma.InputJsonValue, kaldirilma };
          if (m) {
            await tx.tahsilatSatirDuzeltmesi.update({ where: { id: m.id }, data: veri });
            continue;
          }
          const s = satir.get(id);
          const kimlik = s && { muvekkil: s.muvekkil, karsiTaraf: s.karsiTaraf, odeyen: s.odeyen, dosyaNo: s.dosyaNo, tutar: s.tutar === null ? null : Number(s.tutar), tarih: s.tarih?.toISOString().slice(0, 10) ?? null };
          yeniler.push({
            ...veri,
            kayitId: id,
            liste: s ? (s.kaynak.tur === "SIGORTA" ? "SIGORTA" : "GENEL") : liste[0].liste === "SIGORTA" ? "SIGORTA" : "GENEL",
            donem: s ? s.donem : /^\d{4}-\d{2}$/.test(liste[0].donem ?? "") ? liste[0].donem : null,
            sheetId: s?.kaynak.sheetId,
            sayfa: s?.sayfa,
            kimlik,
            olusturanAdi: kim,
          });
        }
        if (yeniler.length) await tx.tahsilatSatirDuzeltmesi.createMany({ data: yeniler });
      },
      { timeout: 45_000, maxWait: 10_000 },
    );
    return { zaman: Date.now(), kayip };
  } catch (e) {
    return { hata: e instanceof Error && e.message.length < 200 ? e.message : "Kaydedilemedi.", zaman: Date.now(), kayip: [] };
  }
}

export async function hucreGecmisi(id: string, bagli: string | null, k: string): Promise<GecmisKaydi[]> {
  if (!(await mevcutKullanici()) || !(await modulErisimiVarMi("finans"))) return [];
  const d = await prisma.tahsilatSatirDuzeltmesi.findMany({ where: { kayitId: { in: [id, bagli].filter((x): x is string => !!x) } }, select: { gecmis: true } });
  return d
    .flatMap((x) => x.gecmis as unknown as GecmisKaydi[])
    .filter((x) => x.k === k || x.k === "_sil")
    .sort((a, b) => b.zaman.localeCompare(a.zaman))
    .slice(0, 30);
}

// Sheet'te satırı bulunamayan düzeltme: seçilen satıra taşınır (hedef) ya da bırakılır (hedef yok). İz silinmez.
export async function eslesmeyeniCoz(id: string, hedef: string | null): Promise<{ hata?: string }> {
  try {
    const kim = await yetkili();
    const d = await prisma.tahsilatSatirDuzeltmesi.findUnique({ where: { id } });
    if (!d) throw new Error("Düzeltme bulunamadı.");
    if (hedef) {
      const r = await hucreleriYaz(Object.entries(d.alanlar as Alanlar).map(([k, v]) => ({ id: hedef, k, v, liste: d.liste as "GENEL", donem: d.donem })));
      if (r.hata || r.kayip.length) throw new Error(r.hata ?? "Seçili satır bulunamadı, sayfayı yenileyin.");
    }
    const zaman = new Date().toISOString();
    const iz: GecmisKaydi[] = Object.entries(d.alanlar as Alanlar).map(([k, v]) => ({ k, once: v, sonra: null, kim, zaman }));
    await prisma.tahsilatSatirDuzeltmesi.update({ where: { id }, data: { alanlar: {}, gecmis: [...(d.gecmis as unknown as GecmisKaydi[]), ...iz] as unknown as Prisma.InputJsonValue } });
    return {};
  } catch (e) {
    return { hata: e instanceof Error ? e.message : "İşlem yapılamadı." };
  }
}
