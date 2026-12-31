"use server";

import ExcelJS from "exceljs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { pushGonder } from "@/core/bildirim/push";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { adliBirimEkle } from "@/modules/dava-dosyasi/lib/adli-birim";
import { ADLIYELER, BIRIM_TURLERI } from "@/modules/dava-dosyasi/lib/adli-birim-sabitleri";
import { baslikAnahtari, birimiAyir, dosyalaraTopla, trBuyuk, type HamSatir } from "./ayristir";
import { planOlustur, sirketMi } from "./planla";
import { type DosyaPlani, type KalemTuru, type OtopilotAyarlari, type OtopilotDosya } from "./tipler";

export type OnizlemeSonucu =
  | { hata: string }
  | { dosyaAdi: string; atlananSatir: number; planlar: DosyaPlani[]; taslakId?: string };

const EN_BUYUK_DOSYA = 5 * 1024 * 1024;

// 1. adım: Excel'i okur ve neyin yapılacağını gösterir. Hiçbir şey kaydetmez.
export async function otopilotOnizle(formData: FormData): Promise<OnizlemeSonucu> {
  if (!(await mevcutKullanici())) return { hata: "Oturum bulunamadı." };
  const dosya = formData.get("excel");
  if (!(dosya instanceof File) || dosya.size === 0) return { hata: "Bir Excel dosyası seçin." };
  if (dosya.size > EN_BUYUK_DOSYA) return { hata: "Dosya çok büyük (en çok 5 MB)." };
  if (!/\.xlsx$/i.test(dosya.name)) return { hata: "Bu dosya bir Excel (.xlsx) listesi değil." };

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await dosya.arrayBuffer() as ArrayBuffer);
  } catch {
    return { hata: "Excel dosyası açılamadı. Dosya bozuk olabilir." };
  }
  const ws = wb.worksheets[0];
  if (!ws) return { hata: "Excel dosyasında sayfa yok." };

  const anahtarlar: (string | null)[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, i) => {
    anahtarlar[i] = baslikAnahtari(typeof c.value === "object" && c.value && "text" in c.value ? (c.value as { text: string }).text : c.value);
  });
  const gerekli = ["dosyaNo", "birim", "tutar", "tarih", "taraf"];
  if (!gerekli.every((g) => anahtarlar.includes(g))) {
    const bulunan: string[] = [];
    ws.getRow(1).eachCell((c) => bulunan.push(String(c.text).slice(0, 40)));
    return { hata: `Bu Excel'i tanıyamadım; hiçbir şey kaydedilmedi. Tanıdığım liste: UYAP "Ödeme İşlemlerim". Dosyanızdaki sütunlar: ${bulunan.slice(0, 15).join(", ") || "yok"}.` };
  }
  const satirlar: HamSatir[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const o: HamSatir = {};
    row.eachCell({ includeEmpty: true }, (c, i) => {
      const k = anahtarlar[i];
      if (k) o[k] = c.value;
    });
    satirlar.push(o);
  });
  if (satirlar.length > 500) return { hata: "Tek seferde en çok 500 satır işlenir." };

  const { dosyalar, atlanan } = dosyalaraTopla(satirlar);
  if (dosyalar.length === 0) return { hata: "Okunabilir satır bulunamadı." };
  const planlar = await planOlustur(dosyalar);
  const taslakId = planlar.some(onayBekliyorMu) ? await taslakKaydet(dosya.name, dosyalar) : undefined;
  return { dosyaAdi: dosya.name, atlananSatir: atlanan, planlar, taslakId };
}

// Girilecek bir şeyi olan plan: yeni dava ya da kayıtlı davada eksik masraf kalemi.
function onayBekliyorMu(p: DosyaPlani) {
  return p.karar === "YENI" || (p.karar === "MEVCUT" && p.kalemler.some((k) => k.durum === "YENI"));
}

const onayGorevKaynagi = (id: string) => `otopilot-onay:${id}`;

async function onayGoreviniKapat(id: string) {
  await prisma.bekleyenGorev.updateMany({ where: { kaynak: onayGorevKaynagi(id), tamamlandiMi: false }, data: { tamamlandiMi: true, tamamlanmaTarihi: new Date() } });
}

// Okunan liste onay bekleyen olarak saklanır (dava/masraf yazılmaz); yükleyene ve yöneticilere
// görev ve cihaz bildirimi gider. Aynı liste yeniden bırakılırsa ikinci kez bildirim gitmez.
async function taslakKaydet(dosyaAdi: string, dosyalar: OtopilotDosya[]): Promise<string | undefined> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return undefined;
  const iz = (d: OtopilotDosya[]) => d.map((x) => `${x.anahtar}:${x.kalemler.length}`).sort().join("|");
  const bekleyenler = await prisma.otopilotPartisi.findMany({ where: { durum: "ONAY_BEKLIYOR" }, select: { id: true, kayitlar: true } });
  const ayni = bekleyenler.find((b) => iz((b.kayitlar as unknown as { dosyalar: OtopilotDosya[] }).dosyalar) === iz(dosyalar));
  if (ayni) return ayni.id;

  const davaSayisi = dosyalar.filter((d) => d.davaMi).length;
  const ozet = `${davaSayisi} dava onay bekliyor`;
  const taslak = await prisma.otopilotPartisi.create({
    data: { kullaniciId: kullanici.kullaniciId, kullaniciAdi: kullanici.adSoyad, dosyaAdi, ozet, durum: "ONAY_BEKLIYOR", kayitlar: { dosyalar } },
  });
  const yoneticiler = await prisma.kullanici.findMany({ where: { rol: "YONETICI", aktifMi: true }, select: { id: true } });
  await prisma.bekleyenGorev.create({
    data: {
      baslik: `Otopilot: ${ozet}`,
      aciklama: "Otopilot ekranında tek düğmeyle onaylayabilirsiniz. Onaylanınca ya da vazgeçilince bu görev kapanır.",
      kaynak: onayGorevKaynagi(taslak.id),
      olusturanId: kullanici.kullaniciId,
      sorumluId: kullanici.kullaniciId,
    },
  });
  await pushGonder([...new Set([kullanici.kullaniciId, ...yoneticiler.map((y) => y.id)])], {
    baslik: "Otopilot onayınızı bekliyor",
    metin: `${davaSayisi} dava hazır; tek düğmeyle onaylayın.`,
    url: "/kokpit/otopilot",
    etiket: `otopilot-${taslak.id}`,
  });
  revalidatePath("/kokpit/otopilot");
  return taslak.id;
}

export async function otopilotTaslakAc(id: string): Promise<OnizlemeSonucu> {
  if (!(await mevcutKullanici())) return { hata: "Oturum bulunamadı." };
  const t = await prisma.otopilotPartisi.findUnique({ where: { id } });
  if (!t || t.durum !== "ONAY_BEKLIYOR") return { hata: "Bu liste artık onay beklemiyor." };
  const { dosyalar } = t.kayitlar as unknown as { dosyalar: OtopilotDosya[] };
  return { dosyaAdi: t.dosyaAdi ?? "Liste", atlananSatir: 0, planlar: await planOlustur(dosyalar), taslakId: t.id };
}

export async function otopilotTaslakVazgec(id: string): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Oturum bulunamadı." };
  await prisma.otopilotPartisi.updateMany({
    where: { id, durum: "ONAY_BEKLIYOR" },
    data: { durum: "VAZGECILDI", geriAlmaNotu: `${kullanici.adSoyad} vazgeçti.`, geriAlmaTarihi: new Date() },
  });
  await onayGoreviniKapat(id);
  revalidatePath("/kokpit/otopilot");
  return {};
}

export type BulunanDosya = { id: string; etiket: string; muvekkiller: string[] };

// Ekran görüntüsündeki (ya da kullanıcının yazdığı) esas numaralarına uyan dosyalar ve masraf türleri.
export async function otopilotDosyaBul(numaralar: string[]): Promise<{ dosyalar: BulunanDosya[]; turler: { id: string; etiket: string }[] } | { hata: string }> {
  if (!(await mevcutKullanici())) return { hata: "Oturum bulunamadı." };
  const temiz = [...new Set(numaralar.map((n) => n.replace(/\s/g, "")).filter((n) => /^\d{4}\/\d+$/.test(n)))].slice(0, 5);
  const turler = (await secenekleriGetir("masraf_turu")).map((t) => ({ id: t.id, etiket: t.etiket }));
  if (temiz.length === 0) return { dosyalar: [], turler };
  const bulunan = await prisma.davaDosyasi.findMany({
    where: { OR: temiz.flatMap((n) => [{ dosyaNo: n }, { dosyaNo: { startsWith: `${n} ` } }]) },
    select: { id: true, dosyaNo: true, birimAdi: true, muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } } },
    take: 10,
  });
  return {
    dosyalar: bulunan.map((d) => ({
      id: d.id,
      etiket: `${d.birimAdi ?? "Birim yok"} · ${d.dosyaNo ?? ""}`,
      muvekkiller: d.muvekkiller.map((m) => m.musteri.adSoyadUnvan),
    })),
    turler,
  };
}

export type UygulamaGirdisi = {
  dosyaAdi: string;
  dosyalar: OtopilotDosya[];
  // Onaylanan dosyalar (anahtar)
  secilenler: string[];
  ayarlar: OtopilotAyarlari;
  // Para çıkışı (masraf) ayrıca onaylanır; kapalıysa yalnız müvekkil ve dava kartı açılır.
  masrafYaz: boolean;
  // Onay bekleyen listeden geliniyorsa; girilecek bir şey kalmayınca liste ve görevi kapanır.
  taslakId?: string;
};

export type UygulamaSonucu = { hata: string } | { partiId: string | null; ozet: string; ayrintilar: string[] };

type Kayitlar = {
  musteriIdleri: string[];
  karsiTarafIdleri: string[];
  kumeIdleri: string[];
  dosyaIdleri: string[];
  masrafIdleri: string[];
  gorevIdleri: string[];
};

const KALEM_KODLARI: Record<KalemTuru, { cariKod: string; tur: string; aciklama: string }> = {
  HARC: { cariKod: "harc_hesabi", tur: "basvuru_harci", aciklama: "Dava harcı (UYAP)" },
  MASRAF: { cariKod: "masraf_hesabi", tur: "dava_masrafi", aciklama: "Gider avansı / dava masrafı (UYAP)" },
  DIGER: { cariKod: "masraf_hesabi", tur: "diger", aciklama: "UYAP ödemesi (tür belirtilmemiş)" },
};

// 2. adım: onaylanan satırları yazar. Sunucu planı yeniden hesaplar; istemciye güvenmez.
export async function otopilotUygula(girdi: UygulamaGirdisi): Promise<UygulamaSonucu> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Oturum bulunamadı." };
  const davaKonusu = girdi.ayarlar.davaKonusu.trim();
  if (!davaKonusu) return { hata: "Dava konusu boş olamaz." };
  const secilen = new Set(girdi.secilenler);
  const planlar = (await planOlustur(girdi.dosyalar)).filter((p) => secilen.has(p.dosya.anahtar));
  if (planlar.length === 0) return { hata: "Onaylanmış satır yok." };

  const [turler, yargiKollari, sifatlar, durumlar, musteriTipleri, musteriDurumlari, cariKodlari, masrafTurleri] = await Promise.all([
    secenekleriGetir("dosya_turu"),
    secenekleriGetir("yargi_kolu"),
    secenekleriGetir("muvekkil_sifati"),
    secenekleriGetir("dava_dosyasi_durumu"),
    secenekleriGetir("musteri_tipi"),
    secenekleriGetir("musteri_durumu"),
    secenekleriGetir("cari_kod"),
    secenekleriGetir("masraf_turu"),
  ]);
  const kodla = (liste: { id: string; kod: string }[], kod: string) => liste.find((x) => x.kod === kod)?.id ?? null;
  const davaTuruId = kodla(turler, "dava_dosyasi");
  const yargiKoluId = kodla(yargiKollari, "idari");
  const sifatId = kodla(sifatlar, "davaci");
  const durumId = kodla(durumlar, "acik");
  const aktifId = kodla(musteriDurumlari, "aktif");
  if (!davaTuruId || !durumId || !aktifId) return { hata: "Gerekli seçenek listeleri (dosya türü, durum, müşteri durumu) bulunamadı." };

  const kayitlar: Kayitlar = { musteriIdleri: [], karsiTarafIdleri: [], kumeIdleri: [], dosyaIdleri: [], masrafIdleri: [], gorevIdleri: [] };
  const ayrintilar: string[] = [];
  let yeniDosya = 0;
  let yeniMasraf = 0;
  let toplamTutar = 0;
  let atlanan = 0;

  for (const p of planlar) {
    const etiket = `${p.dosya.birim} ${p.dosya.dosyaNo}`;
    try {
      if (p.karar === "DAVA_DEGIL") { atlanan++; continue; }

      let dosyaId = p.mevcutDosyaId ?? null;
      if (!dosyaId) {
        if (p.karar === "EKSIK") throw new EksikHata("Davacı belirlenemedi");
        // Müvekkil
        let musteriId = p.muvekkil?.musteriId ?? null;
        const ad = p.muvekkil?.ad ?? p.dosya.davaci[0];
        if (!musteriId) {
          const tipId = kodla(musteriTipleri, sirketMi(ad) ? "tuzel_kisi" : "gercek_kisi");
          if (!tipId) throw new Error("Müşteri tipi listesi bulunamadı.");
          const m = await prisma.musteri.create({ data: { adSoyadUnvan: ad, tipId, durumId: aktifId } });
          musteriId = m.id;
          kayitlar.musteriIdleri.push(m.id);
        }
        const musteri = await prisma.musteri.findUniqueOrThrow({ where: { id: musteriId }, select: { adSoyadUnvan: true } });

        // Birim (katalogda yoksa eklenir)
        const b = birimiAyir(p.dosya.birim, BIRIM_TURLERI.map((t) => t.ad), ADLIYELER);
        if (!b) throw new EksikHata("Mahkeme adı tanınmadı");
        const birimSonucu = await adliBirimEkle(b.adliye, b.tur, b.sira ? String(b.sira) : "");
        if ("hata" in birimSonucu) throw new EksikHata(birimSonucu.hata);

        // Karşı taraf
        const karsiTarafIdleri: string[] = [];
        if (p.karsiTaraf) {
          const adaylar = await prisma.karsiTaraf.findMany({ where: { musteriId }, select: { id: true, ad: true } });
          const var_ = adaylar.find((k) => trBuyuk(k.ad) === trBuyuk(p.karsiTaraf!));
          if (var_) karsiTarafIdleri.push(var_.id);
          else {
            const k = await prisma.karsiTaraf.create({ data: { musteriId, ad: p.karsiTaraf } });
            kayitlar.karsiTarafIdleri.push(k.id);
            karsiTarafIdleri.push(k.id);
          }
        }

        // Dosya Kümesi: dosya formundaki otomatik davranışla aynı (müvekkil adıyla küme)
        let kume = await prisma.uyusmazlikGrubu.findFirst({ where: { musteriId, ad: { equals: musteri.adSoyadUnvan, mode: "insensitive" } } });
        if (!kume) {
          kume = await prisma.uyusmazlikGrubu.create({ data: { musteriId, ad: musteri.adSoyadUnvan } });
          kayitlar.kumeIdleri.push(kume.id);
        }

        const acilis = p.dosya.kalemler.map((k) => k.tarih).sort()[0];
        const dosya = await prisma.davaDosyasi.create({
          data: {
            dosyaNo: `${p.dosya.dosyaNo} Esas`,
            birimAdi: birimSonucu.ad,
            davaKonusu,
            konu: davaKonusu,
            turId: davaTuruId,
            yargiKoluId,
            muvekkilSifati: "DIGER",
            muvekkilSifatiId: sifatId,
            uyusmazlikGrubuId: kume.id,
            durumId,
            acilisTarihi: new Date(acilis),
            aciklama: "Otopilot ile UYAP listesinden açıldı.",
            muvekkiller: { create: [{ musteriId }] },
            karsiTaraflar: { create: karsiTarafIdleri.map((karsiTarafId) => ({ karsiTarafId })) },
          },
        });
        dosyaId = dosya.id;
        kayitlar.dosyaIdleri.push(dosya.id);
        yeniDosya++;
      }

      // Masraflar (zaten işlenmiş olanlar atlanır)
      for (const k of p.kalemler) {
        if (!girdi.masrafYaz || k.durum === "ZATEN_ISLENMIS") continue;
        const kod = KALEM_KODLARI[k.tur];
        const cariKodId = kodla(cariKodlari, kod.cariKod);
        const turId = kodla(masrafTurleri, kod.tur);
        if (!cariKodId || !turId) throw new Error("Cari kod / masraf türü listesi bulunamadı.");
        const m = await prisma.dosyaMasrafi.create({
          data: {
            dosyaId,
            cariKodId,
            turId,
            tarih: new Date(k.tarih),
            aciklama: `${kod.aciklama} · Otopilot`,
            tutar: k.tutar.toFixed(2),
            yansitmaHedefi: "MUVEKKIL",
          },
        });
        kayitlar.masrafIdleri.push(m.id);
        yeniMasraf++;
        toplamTutar += k.tutar;
      }

      // Bu dosya için önceden açılmış Otopilot görevi varsa kendiliğinden kapanır
      await prisma.bekleyenGorev.updateMany({
        where: { kaynak: `otopilot:${p.dosya.anahtar}`, tamamlandiMi: false },
        data: { tamamlandiMi: true, tamamlanmaTarihi: new Date() },
      });
      ayrintilar.push(`✓ ${etiket}`);
    } catch (e) {
      const neden = e instanceof EksikHata ? e.message : "Beklenmeyen hata";
      if (!(e instanceof EksikHata)) console.error("[otopilot]", etiket, e);
      ayrintilar.push(`⚠ ${etiket}: ${neden}. Göreve çevrildi.`);
      const kaynak = `otopilot:${p.dosya.anahtar}`;
      const var_ = await prisma.bekleyenGorev.findFirst({ where: { kaynak, tamamlandiMi: false }, select: { id: true } });
      if (!var_) {
        const g = await prisma.bekleyenGorev.create({
          data: {
            baslik: `Otopilot: ${etiket} elle tamamlanmalı`,
            aciklama: `${neden}. Dosyayı Otopilot'tan yeniden yükleyin ya da elle girin; tamamlanınca bu görev kendiliğinden kapanır.`,
            kaynak,
            olusturanId: kullanici.kullaniciId,
            sorumluId: kullanici.kullaniciId,
          },
        });
        kayitlar.gorevIdleri.push(g.id);
      }
    }
  }

  const ozet = `${yeniDosya} yeni dava, ${yeniMasraf} masraf kalemi (${toplamTutar.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺)${atlanan ? `, ${atlanan} dava dışı satır atlandı` : ""}`;
  const dokunuldu = kayitlar.dosyaIdleri.length + kayitlar.masrafIdleri.length + kayitlar.musteriIdleri.length + kayitlar.gorevIdleri.length;
  let partiId: string | null = null;
  if (dokunuldu > 0) {
    const parti = await prisma.otopilotPartisi.create({
      data: { kullaniciId: kullanici.kullaniciId, kullaniciAdi: kullanici.adSoyad, dosyaAdi: girdi.dosyaAdi, ozet, kayitlar },
    });
    partiId = parti.id;
  }
  if (girdi.taslakId && !(await planOlustur(girdi.dosyalar)).some(onayBekliyorMu)) {
    await prisma.otopilotPartisi.deleteMany({ where: { id: girdi.taslakId, durum: "ONAY_BEKLIYOR" } });
    await onayGoreviniKapat(girdi.taslakId);
  }
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath("/kokpit/musteriler");
  revalidatePath("/kokpit/otopilot");
  return { partiId, ozet, ayrintilar };
}

class EksikHata extends Error {}

// Tüm partiyi geri alır. Sonradan başkasının işlem yaptığı dosya/müvekkil silinmez, notta bildirilir.
export async function otopilotGeriAl(partiId: string): Promise<{ hata?: string; mesaj?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Oturum bulunamadı." };
  const parti = await prisma.otopilotPartisi.findUnique({ where: { id: partiId } });
  if (!parti) return { hata: "Parti bulunamadı." };
  if (parti.durum === "GERI_ALINDI") return { hata: "Bu parti zaten geri alınmış." };
  if (parti.durum !== "UYGULANDI") return { hata: "Bu liste uygulanmamış; geri alınacak kayıt yok." };
  if (parti.kullaniciId !== kullanici.kullaniciId && !(await ekonomiDuzenleyebilirMi())) {
    return { hata: "Partiyi yalnız yükleyen kişi ya da finans yetkilisi geri alabilir." };
  }
  const k = parti.kayitlar as unknown as Kayitlar;
  const notlar: string[] = [];

  // Masraflar (batch'in kendi masrafları)
  await prisma.dosyaMasrafi.deleteMany({ where: { id: { in: k.masrafIdleri } } });

  // Dosyalar: batch dışı masraf/evrak/görev vb. eklenmişse silinmez
  let silinenDosya = 0;
  for (const id of k.dosyaIdleri) {
    const d = await prisma.davaDosyasi.findUnique({
      where: { id },
      select: { _count: { select: { masraflar: true } } },
    });
    if (!d) continue;
    if (d._count.masraflar > 0) {
      notlar.push("Bir dosyaya sonradan masraf eklendiği için silinmedi.");
      continue;
    }
    await prisma.davaDosyasi.delete({ where: { id } });
    silinenDosya++;
  }

  // Kümeler, karşı taraflar, müvekkiller: yalnız artık kullanılmıyorsa
  for (const id of k.kumeIdleri) {
    const n = await prisma.davaDosyasi.count({ where: { uyusmazlikGrubuId: id } });
    if (n === 0) await prisma.uyusmazlikGrubu.delete({ where: { id } }).catch(() => undefined);
  }
  for (const id of k.karsiTarafIdleri) {
    const n = await prisma.dosyaKarsiTarafi.count({ where: { karsiTarafId: id } });
    if (n === 0) await prisma.karsiTaraf.delete({ where: { id } }).catch(() => undefined);
  }
  for (const id of k.musteriIdleri) {
    const m = await prisma.musteri.findUnique({
      where: { id },
      select: { _count: { select: { dosyalar: true, paraTrafigi: true, finansHareketleri: true, cariHareketleri: true, anlasmalar: true, odemeTalepleri: true, cmkDosyalari: true, karsiTaraflar: true, uyusmazlikGruplari: true } } },
    });
    if (!m) continue;
    if (Object.values(m._count).some((n) => n > 0)) {
      notlar.push("Bir müvekkile sonradan kayıt eklendiği için müvekkil kaydı silinmedi.");
      continue;
    }
    await prisma.musteri.delete({ where: { id } }).catch(() => undefined);
  }
  await prisma.bekleyenGorev.deleteMany({ where: { id: { in: k.gorevIdleri }, tamamlandiMi: false } });

  const nota = notlar.length ? [...new Set(notlar)].join(" ") : null;
  await prisma.otopilotPartisi.update({ where: { id: partiId }, data: { durum: "GERI_ALINDI", geriAlmaTarihi: new Date(), geriAlmaNotu: nota } });
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath("/kokpit/musteriler");
  revalidatePath("/kokpit/otopilot");
  return { mesaj: `Parti geri alındı (${silinenDosya} dava silindi).${nota ? ` ${nota}` : ""}` };
}


// Tarayıcı TIFF açamadığı için sayfalar sunucuda resme çevrilir; hiçbir şey kaydedilmez.
export async function tiffSayfalari(formData: FormData): Promise<{ sayfalar: string[]; toplam: number } | { hata: string }> {
  if (!(await mevcutKullanici())) return { hata: "Oturum bulunamadı." };
  const dosya = formData.get("dosya");
  if (!(dosya instanceof File) || dosya.size > 4 * 1024 * 1024) return { hata: "TIFF dosyası okunamadı (en çok 4 MB)." };
  try {
    const sharp = (await import("sharp")).default;
    const veri = Buffer.from(await dosya.arrayBuffer());
    const toplam = (await sharp(veri).metadata()).pages ?? 1;
    const sayfalar: string[] = [];
    let boyut = 0;
    for (let i = 0; i < Math.min(toplam, 5); i++) {
      const jpg = await sharp(veri, { page: i }).rotate().resize({ width: 1800, withoutEnlargement: true }).grayscale().jpeg({ quality: 75 }).toBuffer();
      boyut += jpg.length * 1.4;
      if (boyut > 3.5 * 1024 * 1024) break;
      sayfalar.push(`data:image/jpeg;base64,${jpg.toString("base64")}`);
    }
    return { sayfalar, toplam };
  } catch {
    return { hata: "TIFF dosyası açılamadı." };
  }
}
