import Link from "next/link";
import { LISTE_SIMGESI } from "@/core/hizli-dosya/liste-simgesi";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { hizliDosyalariGetir } from "@/core/hizli-dosya/queries";
import { CantaCikarDugmesi } from "./cikar-dugmesi";
import { KatlanabilirGrup } from "./katlanabilir-grup";

// Cantam: kisiye ozel; Hizli Dosyalar (gecici) ve Sik Kullanilan Dosyalar (kalici).
// Telefonda ilk sekmedir (bkz. alt-sekmeler-verisi.tsx); masaustunde sol menudeki Canta ile ayni liste.
export default async function CantamSayfasi() {
  const kullanici = await mevcutKullanici();
  const dosyalar = kullanici ? await hizliDosyalariGetir(kullanici.kullaniciId) : [];
  const gruplar = [
    { liste: "HIZLI" as const, baslik: "Hızlı Dosyalar", bos: "Geçici olarak elinizin altında tutmak istediğiniz dosyaları dosya kartındaki ☆ ile buraya ekleyin." },
    { liste: "SIK" as const, baslik: "Sık Kullanılan Dosyalar", bos: "Sürekli baktığınız dosyaları dosya kartındaki ☆ ile buraya ekleyin." },
  ];
  return (
    <div className="pt-3">
      <h1 className="mb-4 text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">Çantam</h1>
      {gruplar.map((g) => {
        const liste = dosyalar.filter((d) => d.liste === g.liste);
        return (
          <KatlanabilirGrup key={g.liste} anahtar={g.liste} baslik={`${LISTE_SIMGESI[g.liste].simge} ${g.baslik}`} adet={liste.length}>
            {liste.length === 0 ? (
              <p className="py-3 text-sm text-white/45">{g.bos}</p>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {liste.map((d) => (
                  <li key={d.id} className="flex items-center gap-1">
                    <Link href={`/kokpit/dava-dosyalari/${d.id}`} className="flex min-h-16 min-w-0 flex-1 flex-col justify-center py-2 active:bg-white/[0.05]">
                      <span className="truncate text-base text-white">{d.ad}</span>
                      <span className="truncate text-sm text-white/50">{d.no}</span>
                    </Link>
                    <CantaCikarDugmesi dosyaId={d.id} liste={d.liste} ad={d.no} />
                  </li>
                ))}
              </ul>
            )}
          </KatlanabilirGrup>
        );
      })}
    </div>
  );
}
