import { Alan, Etiket, Girdi, MetinAlani, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { avukatlariListele } from "@/modules/musteri/lib/queries";
import { formAlanDuzeniniGetir } from "@/core/form-duzeni/queries";
import { MUSTERI_GIZLENEMEZ_ALANLAR } from "@/core/form-duzeni/musteri-alanlari";
import type { Kullanici, Musteri, MusteriTelefonu } from "@prisma/client";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { secenekListesiTumDegerlerle } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { TelefonSatirlari } from "@/modules/musteri/components/telefon-satirlari";
import { telefonErisimDurumu } from "@/modules/musteri/lib/telefon-erisimi";
import { KisaUnvanOnayi } from "@/core/unvan/kisa-unvan-onayi";
import { MersisAra } from "@/core/unvan/mersis-ara";
import { EksikBilgiOnayi } from "@/core/unvan/eksik-bilgi-onayi";
import { AdresAlani } from "@/core/adres/adres-alani";
import { KimlikNoGirdisi } from "@/modules/musteri/components/kimlik-no-girdisi";

const VARSAYILAN_SIFATLAR = ["Firma sahibi", "Firma ortağı", "Genel müdür", "Satış müdürü", "Muhasebe", "Çalışan personel", "Yetkili"];

type Props = {
  action: (formData: FormData) => void;
  musteri?: Musteri & { telefonlar?: MusteriTelefonu[] };
  gonderButonuMetni: string;
};

export async function MusteriFormu({ action, musteri, gonderButonuMetni }: Props) {
  const telefonlar = musteri?.telefonlar;
  const kullanici = await mevcutKullanici();
  // Mevcut musterinin numaralari yonetici onayina tabidir; erisim yoksa alan kilitli gosterilir.
  const telefonKilitli = musteri ? !(await telefonErisimDurumu(musteri.id)).gorebilir : false;
  const [sifatDegerleri, sifatListesi] = await Promise.all([
    secenekleriGetir("telefon_sifati"),
    kullanici && silebilirMi(kullanici.rol) ? secenekListesiTumDegerlerle("telefon_sifati") : Promise.resolve(null),
  ]);
  const sifatEtiketleri = sifatDegerleri.length > 0 ? sifatDegerleri.map((d) => d.etiket) : VARSAYILAN_SIFATLAR;
  const [tipler, durumlar, avukatlar, alanDuzeni] = await Promise.all([
    secenekleriGetir("musteri_tipi"),
    secenekleriGetir("musteri_durumu"),
    avukatlariListele() as Promise<Kullanici[]>,
    formAlanDuzeniniGetir("musteri"),
  ]);

  // Her alan icin: gorunurken tam etkilesimli JSX, gizliyken (admin
  // "Gizli" yaptiysa) mevcut degeri tasiyan bir <input type="hidden">
  // (bkz. dava-dosyasi-formu.tsx - ayni kritik veri butunlugu mekanizmasi:
  // aksi halde duzenleme modunda gizlenen bir alanin mevcut degeri
  // formData'da hic gelmez, sunucu tarafi bunu null'a cevirip siler).
  const alanRenderHaritasi: Record<string, (gizli: boolean) => React.ReactNode> = {
    adSoyadUnvan: () => (
      <>
      <Alan>
        <Etiket htmlFor="adSoyadUnvan">Ad Soyad / Unvan</Etiket>
        <Girdi id="adSoyadUnvan" name="adSoyadUnvan" required defaultValue={musteri?.adSoyadUnvan} />
        <div className="mt-2 flex flex-col gap-2">
          <MersisAra adAlaniId="adSoyadUnvan" />
          <KisaUnvanOnayi adAlaniId="adSoyadUnvan" tipAlaniId="tipId" tuzelTipIdleri={tipler.filter((t) => t.kod === "tuzel_kisi").map((t) => t.id)} />
        </div>
      </Alan>
      <Alan>
        <Etiket htmlFor="kimlikNo">T.C. Kimlik No (şirkette Vergi No)</Etiket>
        <KimlikNoGirdisi varsayilan={musteri?.kimlikNo ?? ""} tuzelTipIdleri={tipler.filter((t) => t.kod === "tuzel_kisi").map((t) => t.id)} />
      </Alan>
      </>
    ),
    tipId: () => (
      <Alan>
        <Etiket htmlFor="tipId">Tip</Etiket>
        <Secim id="tipId" name="tipId" required defaultValue={musteri?.tipId ?? ""}>
          <option value="" disabled>
            Seçiniz…
          </option>
          {tipler.map((tip) => (
            <option key={tip.id} value={tip.id}>
              {tip.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
    ),
    durumId: () => (
      <Alan>
        <Etiket htmlFor="durumId">Durum</Etiket>
        <Secim id="durumId" name="durumId" required defaultValue={musteri?.durumId ?? ""}>
          <option value="" disabled>
            Seçiniz…
          </option>
          {durumlar.map((durum) => (
            <option key={durum.id} value={durum.id}>
              {durum.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
    ),
    telefon: (gizli) =>
      telefonKilitli ? (
        <div className="mb-4 rounded-xl bg-white/[0.05] p-3 text-sm text-white/60">
          🔒 Telefon numaraları yönetici onayına tabidir. Görmek ve değiştirmek için müvekkil sayfasından &quot;Erişim iste&quot; deyin.
        </div>
      ) : gizli ? (
        <input type="hidden" name="telefon" value={musteri?.telefon ?? ""} />
      ) : (
        <>
          {/* Eski tek satirlik "Genel Telefon": yalniz dolu kayitlarda gorunur (veri kaybolmasin); bosaltilinca bir daha cikmaz. */}
          {musteri?.telefon ? (
            <Alan>
              <Etiket htmlFor="telefon">Eski Telefon Notu (rehbere taşıyıp boşaltın)</Etiket>
              <Girdi id="telefon" name="telefon" defaultValue={musteri.telefon} />
            </Alan>
          ) : null}
          <TelefonSatirlari
            baslangic={telefonlar ?? []}
            sifatlar={sifatEtiketleri}
            sifatListesi={sifatListesi}
          />
        </>
      ),
    eposta: (gizli) =>
      gizli ? (
        <input type="hidden" name="eposta" value={musteri?.eposta ?? ""} />
      ) : (
        <Alan>
          <Etiket htmlFor="eposta">E-posta</Etiket>
          <Girdi id="eposta" name="eposta" type="email" defaultValue={musteri?.eposta ?? ""} />
        </Alan>
      ),
    adres: (gizli) =>
      gizli ? (
        <>
          <input type="hidden" name="adres" value={musteri?.adres ?? ""} />
          <input type="hidden" name="il" value={musteri?.il ?? ""} />
          <input type="hidden" name="ilce" value={musteri?.ilce ?? ""} />
        </>
      ) : (
        <AdresAlani il={musteri?.il ?? ""} ilce={musteri?.ilce ?? ""} adres={musteri?.adres ?? ""} />
      ),
    sorumluAvukatId: (gizli) =>
      gizli ? (
        <input type="hidden" name="sorumluAvukatId" value={musteri?.sorumluAvukatId ?? ""} />
      ) : (
        <Alan>
          <Etiket htmlFor="sorumluAvukatId">Sorumlu Avukat</Etiket>
          <Secim id="sorumluAvukatId" name="sorumluAvukatId" defaultValue={musteri?.sorumluAvukatId ?? ""}>
            <option value="">Atanmadı</option>
            {avukatlar.map((avukat) => (
              <option key={avukat.id} value={avukat.id}>
                {avukat.adSoyad}
              </option>
            ))}
          </Secim>
        </Alan>
      ),
    notlar: (gizli) =>
      gizli ? (
        <input type="hidden" name="notlar" value={musteri?.notlar ?? ""} />
      ) : (
        <Alan>
          <Etiket htmlFor="notlar">Notlar</Etiket>
          <MetinAlani id="notlar" name="notlar" rows={4} defaultValue={musteri?.notlar ?? ""} />
        </Alan>
      ),
  };

  return (
    <form action={action} className="max-w-xl">
      {alanDuzeni.map((oge) => {
        const gizli = MUSTERI_GIZLENEMEZ_ALANLAR.includes(oge.alanAnahtari) ? false : oge.gizliMi;
        const render = alanRenderHaritasi[oge.alanAnahtari];
        return render ? <div key={oge.alanAnahtari}>{render(gizli)}</div> : null;
      })}

      <EksikBilgiOnayi />
      <GonderButonu>{gonderButonuMetni}</GonderButonu>
    </form>
  );
}
