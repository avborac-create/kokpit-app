import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { prisma } from "@/core/db/prisma";
import { AdinaCalisSecici, AdinaCalisSeridi } from "@/core/auth/adina-calis-arayuz";
import { menuDuzeniniGetir } from "@/core/menu/queries";
import { beklenenIsSayisi } from "./isler/sorgu";
import { okunmamisMesajSayisi } from "./mesajlar/sorgu";
import { cmkOzetSayilariniHesapla } from "@/modules/cmk-dosyalari/lib/queries";
import { kullaniciModulIzinleri } from "@/core/auth/modul-izni";
import { silebilirMi } from "@/core/auth/yetki";
import { islenmemisOneriSayisi } from "@/core/oneri/queries";
import { hizliDosyalariGetir } from "@/core/hizli-dosya/queries";
import { kullaniciMenuSirasi } from "@/core/menu/siralama";
import { KenarCubugu } from "./kenar-cubugu";
import { UstBilgiRozeti } from "./ust-bilgi-rozeti";

// Kokpit layout'unun kullaniciRol/menuDuzeni/cmkDikkatSayisi ihtiyaci -
// mevcutKullanici() cookies() kullandigindan RUNTIME veri sayilir (bkz.
// Next.js layout.js dokumantasyonu "Interaction with loading.js"): bu
// veriyi DOGRUDAN layout.tsx icinde await edersek, loading.tsx'in
// sagladigi Suspense siniri o veriye HIC uygulanmaz - navigasyon, layout
// tamamen render olana kadar TAMAMEN bloke olur (sayfa icerigi {children}
// bile beklemek zorunda kalir, o hazir olsa bile). Bu yuzden bu veriye
// bagli kucuk parcalar kendi ayri, kucuk <Suspense> sinirlarina alinir
// (bkz. layout.tsx) - {children} onlari beklemeden akmaya devam eder.
export async function KenarCubuguVerisi() {
  const [kullanici, menuDuzeni, cmkOzet] = await Promise.all([
    mevcutKullanici(),
    menuDuzeniniGetir(),
    cmkOzetSayilariniHesapla(),
  ]);
  const oneriSayisi = kullanici && silebilirMi(kullanici.rol) ? await islenmemisOneriSayisi() : 0;
  const ekIzinler = kullanici && !silebilirMi(kullanici.rol) ? await kullaniciModulIzinleri(kullanici.kullaniciId) : [];
  const isSayisi = kullanici ? await beklenenIsSayisi(kullanici.kullaniciId) : 0;
  const hizliDosyalar = kullanici ? await hizliDosyalariGetir(kullanici.kullaniciId) : [];
  const mesajSayisi = kullanici ? await okunmamisMesajSayisi(kullanici.kullaniciId) : 0;

  return (
    <KenarCubugu
      kullaniciRol={kullanici?.rol}
      buroRolu={kullanici?.buroRolu}
      ekIzinler={ekIzinler}
      menuDuzeni={menuDuzeni.map((oge) => ({ anahtar: oge.anahtar, gizliMi: oge.gizliMi }))}
      cmkDikkatSayisi={cmkOzet.yaklasanDurusma + cmkOzet.gecikmisKontrol}
      isSayisi={isSayisi}
      oneriSayisi={oneriSayisi}
      mesajSayisi={mesajSayisi}
      hizliDosyalar={hizliDosyalar}
      menuSirasi={await kullaniciMenuSirasi(kullanici?.kullaniciId)}
    />
  );
}

// mevcutKullanici() React `cache()` ile sarmali oldugu icin ayni istek
// icinde KenarCubuguVerisi'nin cagrisiyla DEDUPE edilir - burada ikinci
// bir cookie okuma/DB gidis-donusu OLMAZ, sadece render agacinda ayri bir
// Suspense sinirina (header vs sidebar) ihtiyac oldugu icin ayri bir
// bilesen.
export async function UstBilgiVerisi() {
  const kullanici = await mevcutKullanici();
  const gercekYonetici = !!kullanici && !kullanici.gercekKullanici && kullanici.rol === "YONETICI";
  const secenekler = gercekYonetici
    ? (await prisma.kullanici.findMany({ where: { aktifMi: true, id: { not: kullanici.kullaniciId } }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } })).map((u) => ({ id: u.id, ad: u.adSoyad }))
    : [];
  return (
    <div className="flex items-center gap-3">
      <UstBilgiRozeti kullaniciAdSoyad={kullanici?.adSoyad} kullaniciRol={kullanici?.rol} buroRolu={kullanici?.buroRolu} />
      {gercekYonetici && <AdinaCalisSecici kullanicilar={secenekler} />}
      {kullanici?.gercekKullanici && <AdinaCalisSeridi hedefAd={kullanici.adSoyad} gercekAd={kullanici.gercekKullanici.adSoyad} />}
    </div>
  );
}
