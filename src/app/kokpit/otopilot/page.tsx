import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";
import { OtopilotEkrani } from "./otopilot-ekrani";
import { PartiListesi } from "./parti-listesi";

export const dynamic = "force-dynamic";

// Otopilot: her tür otomatik veri girişinin kapısı; yüklenen dosyanın türü kendiliğinden tanınır.
export default async function OtopilotSayfasi() {
  if (!(await mevcutKullanici())) return null;
  const partiler = await prisma.otopilotPartisi.findMany({ orderBy: { olusturmaTarihi: "desc" }, take: 20 });
  return (
    <div className="max-w-6xl pt-3">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Otopilot</h1>
      <p className="mb-4 mt-1 text-sm text-white/60">
        Dosyayı bırakın; Otopilot ne olduğunu tanır, kayıtları hazırlar. Siz onaylamadan hiçbir şey kaydedilmez.
      </p>
      <OtopilotEkrani />
      <PartiListesi
        partiler={partiler.map((p) => ({
          id: p.id,
          ozet: p.ozet,
          dosyaAdi: p.dosyaAdi,
          kullaniciAdi: p.kullaniciAdi,
          durum: p.durum,
          not: p.geriAlmaNotu,
          tarih: p.olusturmaTarihi.toISOString(),
        }))}
      />
    </div>
  );
}
