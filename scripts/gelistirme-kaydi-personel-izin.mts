// @ts-ignore
import { prisma } from "./_istemci.mts";
const baslik = "Personel doküman yönetimi: izin formları modülü";
const var_ = await prisma.gelistirme.findFirst({ where: { baslik } });
if (!var_) {
  await prisma.gelistirme.create({
    data: {
      baslik,
      aciklama: "Personel izin formlarının (talep, onay, bakiye, belge, büro logolu form) Kokpit'ten takibi. Evrensel İK sistemleri (BambooHR, Personio, Workday vb.) örnek alınır. İhtiyaç netleştirme soruları aşamasında; izin formu örneği kullanıcıdan bekleniyor.",
      modul: "Personel",
      akis: "PLANLANDI",
      olgunluk: "PROTOTIP",
      gecmis: [{ t: new Date().toISOString(), kim: "Claude", ozet: "Talep kaydedildi" }] as never,
    },
  });
  console.log("Kaydedildi");
} else console.log("Zaten var");
await prisma.$disconnect();
