import ExcelJS from "exceljs";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { durusmaSatirlari } from "@/modules/durusma-listesi/lib/veri";
import { aralik, DILEKCE_GEREKSIZ, gunBasligi, gunGecerliMi, istanbulBugun, sekilAdi } from "@/modules/durusma-listesi/lib/ortak";

// Duruşma Listesi'ni alisilan Excel duzeninde (gun gun bloklar) indirir.
export async function GET(istek: Request) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return new Response("Yetkisiz", { status: 401 });
  const q = new URL(istek.url).searchParams;
  const gunParam = q.get("gun") ?? undefined;
  const gun = gunGecerliMi(gunParam) ? gunParam : istanbulBugun();
  const [ilk, son] = aralik(gun, q.get("g") === "gun" ? "gun" : "hafta");
  let satirlar = await durusmaSatirlari(ilk, son);
  if (q.get("benim") === "1") satirlar = satirlar.filter((s) => s.sorumluId === kullanici.kullaniciId || s.katilanId === kullanici.kullaniciId);
  const adlar = new Map((await prisma.kullanici.findMany({ select: { id: true, adSoyad: true } })).map((k) => [k.id, k.adSoyad]));

  const kitap = new ExcelJS.Workbook();
  const sayfa = kitap.addWorksheet("Duruşma Listesi", { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  sayfa.columns = [6, 8, 60, 18, 14, 18, 11, 28, 10, 30].map((width) => ({ width }));
  const basliklar = ["SIRA", "SAAT", "AÇIKLAMA", "SORUMLU", "KATILIM", "KATILACAK", "ŞEKİL", "DİLEKÇE", "SUNULDU", "NOT"];
  for (const g of [...new Set(satirlar.map((s) => s.gun))]) {
    sayfa.addRow([null, null, `TARİH: ${gunBasligi(g)}`]).font = { bold: true };
    sayfa.addRow(basliklar).font = { bold: true };
    satirlar
      .filter((s) => s.gun === g)
      .forEach((s, i) => {
        const r = sayfa.addRow([
          i + 1,
          s.saat ?? "",
          [s.baslik, s.taraflar].filter(Boolean).join(" "),
          adlar.get(s.sorumluId ?? "") ?? "",
          s.katilim === "KATILACAK" ? "Katılacak" : s.katilim === "KATILMAYACAK" ? "Katılmayacak" : "",
          s.katilanId ? (adlar.get(s.katilanId) ?? "") : (s.katilanDis ?? ""),
          sekilAdi(s.sekil),
          s.dilekce ?? "",
          s.dilekce && s.dilekce !== DILEKCE_GEREKSIZ ? (s.dilekceSunuldu ? "Evet" : "Hayır") : "",
          s.notlar ?? "",
        ]);
        r.alignment = { wrapText: true, vertical: "top" };
      });
    sayfa.addRow([]);
  }
  if (!satirlar.length) sayfa.addRow([null, null, "Bu aralıkta duruşma yok."]);

  return new Response(new Uint8Array(await kitap.xlsx.writeBuffer()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="durusma-listesi-${ilk}.xlsx"`,
    },
  });
}
