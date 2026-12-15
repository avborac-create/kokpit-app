import { prisma } from "./_istemci.mjs";

const baslik = "Tasarım reformu: Windows 11 (Fluent) teması, kompakt yoğunluk";
if (!(await prisma.gelistirme.findFirst({ where: { baslik } }))) {
  await prisma.gelistirme.create({
    data: {
      baslik,
      modul: "Görünüm",
      akis: "YAPILIYOR",
      olgunluk: "PROTOTIP",
      aciklama: "Kullanıcı etkileşimli adaylardan C (Windows 11 / Fluent, kompakt, koyu) seçti. Yeni palet olarak eklenir; mevcut paletler korunur, Görünüm menüsünden geri dönülebilir. Menü simgeleri aynen kalır.",
      gecmis: [{ t: new Date().toISOString(), kim: "Claude", ozet: "Bu sohbetten kaydedildi" }],
    },
  });
  console.log("Eklendi");
}
await prisma.$disconnect();
