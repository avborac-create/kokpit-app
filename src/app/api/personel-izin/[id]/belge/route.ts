import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";

export const runtime = "nodejs";

// Yuklenen imzali izin belgesini acar. Yalniz kaydin sahibi ve yonetici.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await mevcutKullanici();
  if (!k) return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  const { id } = await params;
  const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { kullaniciId: true, belgeAd: true, belgeTur: true, belgeIcerik: true } });
  if (!t?.belgeIcerik || (t.kullaniciId !== k.kullaniciId && k.rol !== "YONETICI")) return NextResponse.json({ hata: "Bulunamadı" }, { status: 404 });
  return new NextResponse(new Uint8Array(t.belgeIcerik), { headers: { "Content-Type": t.belgeTur ?? "application/octet-stream", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(t.belgeAd ?? "belge")}` } });
}
