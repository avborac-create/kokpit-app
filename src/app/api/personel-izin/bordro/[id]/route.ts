import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";

export const runtime = "nodejs";

// Bordro dosyasini acar. Kimlik no ve ucret icerdigi icin yalniz yonetici.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await mevcutKullanici();
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  if (k.rol !== "YONETICI") return NextResponse.json({ hata: "Bulunamadı" }, { status: 404 });
  const { id } = await params;
  const b = await prisma.bordro.findUnique({ where: { id }, select: { dosyaAd: true, dosyaTur: true, icerik: true } });
  if (!b) return NextResponse.json({ hata: "Bulunamadı" }, { status: 404 });
  return new NextResponse(new Uint8Array(b.icerik), {
    headers: { "Content-Type": b.dosyaTur, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(b.dosyaAd)}`, "Cache-Control": "private, no-store" },
  });
}
