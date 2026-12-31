import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";
import { OtopilotEkrani } from "./otopilot-ekrani";
import { PartiListesi } from "./parti-listesi";

export const dynamic = "force-dynamic";

// Otopilot: her tür otomatik veri girişinin kapısı; yüklenen dosyanın türü kendiliğinden tanınır.
export default async function OtopilotSayfasi() {
  if (!(await mevcutKullanici())) return null;
  const [partiler, taslaklar] = await Promise.all([
    prisma.otopilotPartisi.findMany({ where: { durum: { in: ["UYGULANDI", "GERI_ALINDI"] } }, orderBy: { olusturmaTarihi: "desc" }, take: 20 }),
    prisma.otopilotPartisi.findMany({ where: { durum: "ONAY_BEKLIYOR" }, orderBy: { olusturmaTarihi: "desc" }, take: 10 }),
  ]);
  return (
    <div className="max-w-6xl pt-3">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Otopilot</h1>
      <p className="mb-4 mt-1 text-sm text-white/60">
        Dosyayı bırakın; Otopilot ne olduğunu tanır, kayıtları hazırlar. Siz onaylamadan hiçbir şey kaydedilmez.
      </p>
      <OtopilotEkrani
        taslaklar={taslaklar.map((t) => ({ id: t.id, ozet: t.ozet, dosyaAdi: t.dosyaAdi, kullaniciAdi: t.kullaniciAdi, tarih: t.olusturmaTarihi.toISOString() }))}
      />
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
