import ExcelJS from "exceljs";
import type { TahsilatKaynagi } from "@prisma/client";
import { prisma } from "@/core/db/prisma";
import { exceldenTablo } from "./excel";
import { kimlikAl, kimlikAnahtari, satirlariEslestir, type Kimlik } from "./satir-eslestir";
import { sayfayiOku, type SheetSayfasi } from "./sheet-oku";

// Google Sheets -> Tahsilat Tablosu, tek yönlü. Sheet'e yazılmaz, cari hesaplara dokunulmaz.
// Her ay sayfası bir bütün olarak karşılaştırılır; değişen sayfanın satırları yenilenir. Böylece Sheet'te
// düzeltilen satır burada da düzelir ve aynı satır iki kez girmez.

export type SayfaDurumu = { imza: string; satir: number; uyari?: string };
export type SayfaDurumlari = Record<string, SayfaDurumu>;

const EN_BUYUK = 25 * 1024 * 1024;
const KILIT_MS = 3 * 60 * 1000;

export function sheetKimligi(baglanti: string): string | null {
  return /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{20,100})(?:[/?#]|$)/.exec(baglanti.trim())?.[1] ?? null;
}

async function indir(sheetId: string): Promise<ArrayBuffer> {
  let r: Response;
  try {
    r = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`, { cache: "no-store", signal: AbortSignal.timeout(40_000) });
  } catch {
    throw new Error("Google Sheets'e ulaşılamadı. Biraz sonra yeniden deneyin.");
  }
  const tampon = r.ok ? await r.arrayBuffer() : null;
  // İzin yoksa Google dosya yerine giriş sayfası gönderir.
  if (!tampon || Buffer.from(tampon, 0, Math.min(2, tampon.byteLength)).toString() !== "PK") {
    throw new Error("Sheet açılamadı. Google Sheets'te Paylaş › Genel erişim “Bağlantıya sahip olan herkes: Görüntüleyen” olmalı.");
  }
  if (tampon.byteLength > EN_BUYUK) throw new Error("Sheet çok büyük, okunamadı.");
  return tampon;
}

export function kitabiOku(wb: ExcelJS.Workbook, tur: string): { sayfalar: SheetSayfasi[]; atlanan: string[] } {
  const sayfalar: SheetSayfasi[] = [];
  const atlanan: string[] = [];
  for (const ws of wb.worksheets) {
    const s = sayfayiOku(ws.name, exceldenTablo(ws));
    // Büro listesinde yalnız ay sayfaları tahsilat kaydıdır; özet ve şablon sayfaları aynı satırları yineler.
    if (s && (tur === "SIGORTA" || s.donem)) sayfalar.push(s);
    else atlanan.push(ws.name);
  }
  return { sayfalar, atlanan };
}

// Satırı değişen, sayfası yeniden adlandırılan ya da listesi yeniden bağlanan düzeltmeler, özgün değerleri aynı olan
// tek satır bulunursa ona bağlanır. Bulunamazsa düzeltme silinmez; ekranda "eşleşmeyen" olarak bekler.
async function yetimleriBagla(k: TahsilatKaynagi) {
  const duz = await prisma.tahsilatSatirDuzeltmesi.findMany({ where: { sheetId: k.sheetId }, select: { id: true, kayitId: true, sayfa: true, kimlik: true } });
  if (duz.length === 0) return;
  const satirlar = await prisma.tahsilatTabloSatiri.findMany({ where: { kaynakId: k.id }, omit: { alanlar: true } });
  const var_ = new Set(satirlar.map((s) => `s:${s.id}`));
  const yetim = duz.filter((d) => !var_.has(d.kayitId) && d.kimlik);
  if (yetim.length === 0) return;
  const dolu = new Set(duz.map((d) => d.kayitId));
  const harita = new Map<string, { id: string; sayfa: string }[]>();
  for (const s of satirlar) {
    if (dolu.has(`s:${s.id}`)) continue;
    const a = kimlikAnahtari({ ...s, tutar: s.tutar === null ? null : Number(s.tutar), tarih: s.tarih?.toISOString().slice(0, 10) ?? null });
    harita.set(a, [...(harita.get(a) ?? []), s]);
  }
  for (const y of yetim) {
    const a = kimlikAnahtari(kimlikAl(y.kimlik as unknown as Kimlik));
    const adaylar = harita.get(a) ?? [];
    const ayniSayfa = adaylar.filter((s) => s.sayfa === y.sayfa);
    const es = ayniSayfa.length === 1 ? ayniSayfa[0] : adaylar.length === 1 ? adaylar[0] : null;
    if (!es) continue;
    harita.set(a, adaylar.filter((s) => s !== es));
    await prisma.tahsilatSatirDuzeltmesi.update({ where: { id: y.id }, data: { kayitId: `s:${es.id}`, sayfa: es.sayfa } });
  }
}

export type EsitlemeSonucu = { degisen: number; satir: number; uyarilar: string[]; atlanan: string[] };

export async function kaynagiEsitle(k: TahsilatKaynagi, zorla = false): Promise<EsitlemeSonucu> {
  const kilit = await prisma.tahsilatKaynagi.updateMany({
    where: { id: k.id, OR: [{ kilit: null }, { kilit: { lt: new Date(Date.now() - KILIT_MS) } }] },
    data: { kilit: new Date() },
  });
  if (kilit.count === 0) throw new Error("Bu liste şu anda zaten eşitleniyor.");
  try {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await indir(k.sheetId));
    const { sayfalar, atlanan } = kitabiOku(wb, k.tur);
    if (sayfalar.length === 0) throw new Error("Bu Sheet'te müvekkil, dosya no ve tutar sütunları olan bir sayfa bulunamadı.");
    const guncel = await prisma.tahsilatKaynagi.findUniqueOrThrow({ where: { id: k.id } });
    const onceki = guncel.sayfalar as unknown as SayfaDurumlari;
    const yeni: SayfaDurumlari = {};
    let degisen = 0;
    for (const s of sayfalar) {
      const o = onceki[s.ad];
      if (o?.imza === s.imza) {
        yeni[s.ad] = { imza: s.imza, satir: s.satirlar.length };
        continue;
      }
      // Sayfa yanlışlıkla silinmiş/boşaltılmış olabilir: eldeki kayıt korunur, kullanıcı onaylarsa güncellenir.
      if (!zorla && o && o.satir >= 10 && s.satirlar.length < o.satir / 2) {
        yeni[s.ad] = { ...o, uyari: `Sheet'te ${o.satir} satırdan ${s.satirlar.length} satıra düştü` };
        continue;
      }
      // Eşleşen satır kimliğini korur; Kokpit'te o satıra yazılan düzeltmeler böylece yerinde kalır.
      const eski = (await prisma.tahsilatTabloSatiri.findMany({ where: { kaynakId: k.id, sayfa: s.ad }, omit: { alanlar: true } })).map((x) => ({ ...x, tutar: x.tutar === null ? null : Number(x.tutar), tarih: x.tarih?.toISOString().slice(0, 10) ?? null }));
      const es = satirlariEslestir(eski, s.satirlar);
      await prisma.$transaction([
        prisma.tahsilatTabloSatiri.deleteMany({ where: { kaynakId: k.id, sayfa: s.ad } }),
        prisma.tahsilatTabloSatiri.createMany({
          data: s.satirlar.map(({ tarih, ...x }, i) => ({ ...x, id: es.has(i) ? eski[es.get(i)!].id : undefined, kaynakId: k.id, sayfa: s.ad, tarih: tarih ? new Date(tarih) : null })),
        }),
      ]);
      degisen++;
      yeni[s.ad] = { imza: s.imza, satir: s.satirlar.length };
      // Yarıda kesilirse aktarılan sayfa bir daha yazılmasın, silme denetimi de doğru sayıyı görsün.
      await prisma.tahsilatKaynagi.update({ where: { id: k.id }, data: { sayfalar: { ...onceki, ...yeni } } });
    }
    for (const [ad, o] of Object.entries(onceki)) {
      if (yeni[ad]) continue;
      if (zorla) await prisma.tahsilatTabloSatiri.deleteMany({ where: { kaynakId: k.id, sayfa: ad } });
      else yeni[ad] = { ...o, uyari: "Sayfa Sheet'te artık yok ya da adı değişmiş" };
    }
    await yetimleriBagla(k);
    await prisma.tahsilatKaynagi.update({ where: { id: k.id }, data: { sayfalar: yeni, sonEsitleme: new Date(), sonHata: null } });
    return { degisen, satir: sayfalar.reduce((t, s) => t + s.satirlar.length, 0), uyarilar: Object.entries(yeni).flatMap(([ad, s]) => (s.uyari ? [`${ad}: ${s.uyari}`] : [])), atlanan };
  } catch (e) {
    await prisma.tahsilatKaynagi.update({ where: { id: k.id }, data: { sonHata: e instanceof Error ? e.message.slice(0, 300) : "Eşitlenemedi." } });
    throw e;
  } finally {
    await prisma.tahsilatKaynagi.update({ where: { id: k.id }, data: { kilit: null } });
  }
}
