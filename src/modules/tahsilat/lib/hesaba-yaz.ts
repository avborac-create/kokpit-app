import type { GelenOdemeKaydi } from "@prisma/client";
import type { prisma } from "@/core/db/prisma";

// Gelen ödemenin hesaba yazılması ve geri çekilmesi. Hem Para Trafiği'ndeki teyit hem Tahsilat Yönetimi
// aynı fonksiyonları kullanır; para kaydı tek yoldan oluşur.

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export async function odemeyiHesabaYaz(tx: Tx, o: GelenOdemeKaydi, s: { kullaniciId: string; musteriIdSecimi?: string; not?: string }) {
  let cariHareketId: string | null = null;
  let havuzGirisiId: string | null = null;
  const aciklama = `GELEN ÖDEME (teyitli)${o.odeyenAdi ? ` — ${o.odeyenAdi}` : ""}${o.aciklama ? ` — ${o.aciklama}` : ""}`;
  // Aynı anda iki kişi teyit ederse yalnız ilki geçer.
  const kilit = await tx.gelenOdemeKaydi.updateMany({ where: { id: o.id, durum: { not: "TEYIT_EDILDI" } }, data: { durum: "TEYIT_EDILDI" } });
  if (kilit.count === 0) throw new Error("Bu ödeme zaten teyit edilmiş.");
  if (o.dosyaId) {
    const musteriId = o.musteriId ?? (s.musteriIdSecimi || null);
    if (!musteriId) throw new Error("Bu dosyanın birden fazla müvekkili var; teyitte müvekkili seçin.");
    if ((await tx.dosyaMuvekkili.count({ where: { dosyaId: o.dosyaId, musteriId } })) === 0) throw new Error("Seçilen müvekkil bu dosyaya ait değil.");
    const para = await tx.cariHesap.findFirst({ where: { paraHesabiMi: true, grup: "MUVEKKIL" } });
    if (!para) throw new Error("Para Trafiği hesabı bulunamadı.");
    const h = await tx.cariHareketi.create({
      data: { musteriId, dosyaId: o.dosyaId, hesapId: para.id, yon: "ALACAK", tarih: o.tarih, tutar: o.tutar, aciklama },
    });
    cariHareketId = h.id;
  } else {
    const g = await tx.paraHavuzuGirisi.create({
      data: { tarih: o.tarih, tutar: o.tutar, kaynak: o.odeyenAdi, aciklama: o.aciklama, hesapId: o.hesapId, olusturanId: s.kullaniciId },
    });
    havuzGirisiId = g.id;
  }
  await tx.gelenOdemeKaydi.update({
    where: { id: o.id },
    data: {
      teyitEdenId: s.kullaniciId,
      teyitZamani: new Date(),
      incelemeyeAlanId: null,
      incelemeZamani: null,
      cariHareketId,
      havuzGirisiId,
      ...(s.not ? { teyitNotu: [o.teyitNotu, s.not].filter(Boolean).join("\n") } : {}),
      ...(s.musteriIdSecimi && !o.musteriId ? { musteriId: s.musteriIdSecimi } : {}),
    },
  });
  // Bu ödeme bir banka satırına bağlıysa satır da işlenmiş sayılır.
  await tx.bankaSatiri.updateMany({ where: { gelenOdemeId: o.id }, data: { durum: "ISLENDI", dosyaId: o.dosyaId } });
}

export async function odemeyiHesaptanGeriCek(tx: Tx, o: GelenOdemeKaydi, kullaniciId: string, iz: string) {
  if (o.havuzGirisiId) {
    const dagitilan = await tx.paraHavuzuDagitimi.count({ where: { girisId: o.havuzGirisiId } });
    if (dagitilan > 0) throw new Error("Bu para Para Havuzu'ndan dağıtılmış; önce dağıtımı geri alın.");
  }
  await tx.gelenOdemeKaydi.update({
    where: { id: o.id },
    data: { durum: "TEYIT_BEKLIYOR", teyitEdenId: null, teyitZamani: null, cariHareketId: null, havuzGirisiId: null, teyitNotu: [o.teyitNotu, iz].filter(Boolean).join("\n") },
  });
  if (o.cariHareketId) await tx.cariHareketi.delete({ where: { id: o.cariHareketId } });
  if (o.havuzGirisiId) await tx.paraHavuzuGirisi.delete({ where: { id: o.havuzGirisiId } });
  await tx.gelenOdemeDuzeltmeTalebi.updateMany({
    where: { kayitId: o.id, durum: "BEKLIYOR" },
    data: { durum: "REDDEDILDI", kararVerenId: kullaniciId, kararZamani: new Date(), kararNotu: "Teyit geri çekildi" },
  });
  // Bağlı banka satırı yeniden karar bekler; para açıkta kalmış gibi görünmesi gerekir.
  await tx.bankaSatiri.updateMany({ where: { gelenOdemeId: o.id }, data: { durum: "TASLAK" } });
}
