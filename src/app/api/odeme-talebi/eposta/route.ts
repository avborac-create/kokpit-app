import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";
import { resendIstemcisiGetir } from "@/core/email/resend-istemcisi";
import { paraIstendiIsaretle } from "@/modules/dava-dosyasi/lib/hesap-ozeti-actions";

export const runtime = "nodejs";

const kacis = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Hazırlanmış Müvekkil Hesap Özeti PDF'ini müvekkile e-postayla gönderir;
// başarılıysa talebi "istendi (E-posta)" olarak işaretler. Hata olursa kayıt DEĞİŞMEZ.
export async function POST(request: Request) {
  if (!(await mevcutKullanici())) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const fd = await request.formData();
  const kayitId = String(fd.get("kayitId") ?? "");
  const alici = String(fd.get("alici") ?? "").trim();
  const mesaj = String(fd.get("mesaj") ?? "").trim().slice(0, 3000);
  const pdf = fd.get("pdf");
  if (!(pdf instanceof File) || pdf.size === 0) return NextResponse.json({ hata: "Önce PDF'i oluşturun." }, { status: 400 });
  if (pdf.size > 4 * 1024 * 1024) return NextResponse.json({ hata: "PDF 4 MB'ı aşıyor; ekleri azaltın." }, { status: 413 });
  if (!EPOSTA.test(alici)) return NextResponse.json({ hata: "Geçerli bir e-posta adresi girin." }, { status: 400 });

  const kayit = await prisma.hesapOzetiKaydi.findUnique({ where: { id: kayitId }, select: { id: true, sonuc: true, musteri: { select: { adSoyadUnvan: true } } } });
  if (!kayit) return NextResponse.json({ hata: "Talep kaydı bulunamadı; PDF'i yeniden oluşturun." }, { status: 404 });

  const resend = resendIstemcisiGetir();
  if (!resend) return NextResponse.json({ hata: "E-posta servisi yapılandırılmamış (RESEND_API_KEY). PDF'i indirip kendi e-postanızdan gönderebilirsiniz." }, { status: 503 });
  const gonderen = process.env.MUVEKKIL_EPOSTA_GONDEREN || process.env.HACIZ_RAPORU_BILDIRIM_GONDEREN || "Eces Hukuk Bürosu <onboarding@resend.dev>";
  const yanit = process.env.MUVEKKIL_EPOSTA_YANIT || undefined;

  const govde = (mesaj || "Sayın müvekkilimiz, hesap özetiniz ekte yer almaktadır.").split("\n").map((s) => `<p style="margin:0 0 10px">${kacis(s)}</p>`).join("");
  try {
    const sonuc = await resend.emails.send({
      from: gonderen,
      to: [alici],
      ...(yanit ? { replyTo: yanit } : {}),
      subject: "Müvekkil Hesap Özeti — Eces Hukuk Bürosu",
      html: `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#111">${govde}<p style="color:#888;font-size:12px;margin-top:18px">Eces Hukuk Bürosu</p></div>`,
      attachments: [{ filename: pdf.name || "Muvekkil-Hesap-Ozeti.pdf", content: Buffer.from(await pdf.arrayBuffer()) }],
    });
    if (sonuc.error) return NextResponse.json({ hata: `E-posta gönderilemedi: ${sonuc.error.message}` }, { status: 502 });
  } catch {
    return NextResponse.json({ hata: "E-posta gönderilemedi. Daha sonra yeniden deneyin." }, { status: 502 });
  }

  const bugun = new Date().toISOString().slice(0, 10);
  await paraIstendiIsaretle(kayit.id, bugun, "EPOSTA");
  return NextResponse.json({ tamam: true, alici });
}
