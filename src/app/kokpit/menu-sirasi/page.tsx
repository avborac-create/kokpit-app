import { redirect } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { kullaniciMenuSirasi, tamSira } from "@/core/menu/siralama";
import { MenuSirasiDuzenleyici } from "./menu-sirasi-duzenleyici";

export default async function MenuSirasiSayfasi() {
  const kullanici = await mevcutKullanici();
  if (!kullanici) redirect("/giris");
  const kayitli = await kullaniciMenuSirasi(kullanici.kullaniciId);
  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-white">Menü Sırası</h1>
      <p className="mb-6 max-w-2xl text-sm text-white/50">
        Sol menüdeki ana başlıkların sırasını size göre düzenleyin. Bu sıra yalnızca sizin menünüzü etkiler; Ana Sayfa
        her zaman en üsttedir. Yanlış yaptıysanız &quot;Varsayılan sıraya dön&quot; ile eski haline getirebilirsiniz.
      </p>
      <MenuSirasiDuzenleyici baslangic={tamSira(kayitli)} kayitliMi={kayitli.length > 0} />
    </div>
  );
}
