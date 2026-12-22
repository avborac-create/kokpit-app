import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { prisma } from "@/core/db/prisma";
import { bolumBloklari, dosyaAdiTemizle, type CiktiDokumani } from "@/modules/durusma-dokumani/lib/cikti";
import { dokumanDocxUret } from "@/modules/durusma-dokumani/lib/cikti-docx";
import { dokumanPdfUret } from "@/modules/durusma-dokumani/lib/cikti-pdf";

export const runtime = "nodejs";

const tarihBicimi = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

// Duruşma dokümanını PDF ya da Word olarak indirir. ?bicim=pdf|docx&bolumler=id1,id2 (boşsa özel olmayan tüm başlıklar).
// Başkasının özel başlığı hiçbir koşulda çıkmaz; kullanıcının kendi özel başlığı yalnız açıkça seçilirse çıkar.
export async function GET(istek: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await mevcutKullanici();
  if (!k || !(await modulErisimiVarMi("avukat"))) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { id } = await params;
  const url = new URL(istek.url);
  const bicim = url.searchParams.get("bicim") === "docx" ? "docx" : "pdf";
  const secilen = (url.searchParams.get("bolumler") ?? "").split(",").map((x) => x.trim()).filter(Boolean);

  const d = await prisma.durusmaDokumani.findUnique({ where: { id }, select: { id: true, baslik: true, durusmaTarihi: true } });
  if (!d) return NextResponse.json({ hata: "Doküman bulunamadı" }, { status: 404 });

  const bolumler = await prisma.durusmaDokumaniBolumu.findMany({
    where: { dokumanId: id, silinmeTarihi: null, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: k.kullaniciId }] },
    orderBy: [{ sira: "asc" }, { createdAt: "asc" }],
  });
  const dahil = bolumler.filter((b) => (secilen.length ? secilen.includes(b.id) : b.ozelKullaniciId === null));
  if (dahil.length === 0) return NextResponse.json({ hata: "Çıktıya alınacak başlık seçilmedi" }, { status: 400 });

  const kisi = await prisma.kullanici.findUnique({ where: { id: k.kullaniciId }, select: { adSoyad: true } });
  const belge: CiktiDokumani = {
    baslik: d.baslik,
    tarih: d.durusmaTarihi ? tarihBicimi.format(d.durusmaTarihi) : null,
    hazirlayan: kisi?.adSoyad ?? "—",
    bolumler: dahil.map((b) => ({ ad: b.ad, ozel: b.ozelKullaniciId !== null, bloklar: bolumBloklari(b.tur, b.html, b.veri) })),
  };

  const ad = dosyaAdiTemizle(d.baslik);
  if (bicim === "docx") {
    const dosya = await dokumanDocxUret(belge);
    return new NextResponse(new Uint8Array(dosya), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${ad}.docx`)}`,
      },
    });
  }
  const pdf = await dokumanPdfUret(belge);
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(`${ad}.pdf`)}` },
  });
}
