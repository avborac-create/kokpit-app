import { Alan, Etiket, Girdi, MetinAlani, Secim } from "@/core/ui/form";
import { HesapSecici } from "@/core/ui/hesap-secici";
import { aktifHesaplar } from "@/core/hesap/hesaplar";
import { DosyaSecici } from "@/core/ui/dosya-secici";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { HataliForm, type FormEylemi } from "@/modules/dava-dosyasi/components/ekonomi/hatali-form";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { MasrafYansitmaSecici } from "@/modules/dava-dosyasi/components/masraf-yansitma-secici";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { secenekListesiTumDegerlerle } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { SecenekDuzenleyiciPenceresi } from "@/core/secenek/secenek-duzenleyici-penceresi";
import { MasrafTuruTutarAlani } from "@/modules/dava-dosyasi/components/masraf-turu-tutar-alani";

export type MasrafDuzenlemeVerisi = {
  tarih: string;
  cariKodId: string;
  turId: string;
  tutar: number;
  aciklama: string;
  yansitmaHedefi?: "MUVEKKIL" | "BURO" | "BORCLU";
  karsiTarafId?: string | null;
  hesapId?: string | null;
};

export async function MasrafFormu({
  action,
  duzenlemeVerisi,
  turDuzenleyici,
  varsayilanCariKod,
  dosyaSecimi,
  karsiTaraflar = [],
  kompakt = false,
  idOnEki = "",
  sade = false,
}: {
  // Sade: yalniz tarih, tur, tutar, aciklama; cari kod otomatik, yansitma Muvekkil, hesap bos.
  sade?: boolean;
  // Dar yan panel: tek sutun. idOnEki: sayfada baska masraf formu da varsa kimlikler cakismasin.
  kompakt?: boolean;
  idOnEki?: string;
  action: FormEylemi;
  duzenlemeVerisi?: MasrafDuzenlemeVerisi;
  turDuzenleyici?: React.ReactNode;
  // Yeni masrafta on secili gelecek cari kodun `kod` degeri (ör. masraf_hesabi).
  varsayilanCariKod?: string;
  // Muvekkil ekraninda masrafin hangi dosyaya ait oldugu secilir; dosya ekraninda sabit.
  dosyaSecimi?: { sabitDosyaId?: string; dosyalar?: { id: string; etiket: string; ayrinti?: string }[] };
  // "Karsi Tarafa / Borcluya" secilince opsiyonel secilebilecek karsi taraflar.
  karsiTaraflar?: { id: string; ad: string }[];
}) {
  const kullanici = await mevcutKullanici();
  const yonetici = Boolean(kullanici && silebilirMi(kullanici.rol));
  const [hesaplar, cariKodlar, turler, turListesi] = await Promise.all([
    aktifHesaplar(),
    secenekleriGetir("cari_kod"),
    secenekleriGetir("masraf_turu"),
    yonetici && !turDuzenleyici ? secenekListesiTumDegerlerle("masraf_turu") : Promise.resolve(null),
  ]);
  // Yalniz yonetici: tur listesini bu formdan ayrilmadan duzenleme (ekle/ad duzelt/sirala/pasife al).
  const turDuzenleyiciSon =
    turDuzenleyici ??
    (turListesi ? <SecenekDuzenleyiciPenceresi listeId={turListesi.id} baslik="Masraf Türü" degerler={turListesi.degerler} /> : undefined);

  const bugun = new Date().toISOString().slice(0, 10);

  return (
    <HataliForm action={action} className={kompakt ? "flex w-full min-w-0 flex-col gap-1 [&>*]:min-w-0 [&_.col-span-1]:w-full" : "glass grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 md:grid-cols-4"}>
      {dosyaSecimi?.sabitDosyaId && <input type="hidden" name="dosyaId" value={dosyaSecimi.sabitDosyaId} />}
      {dosyaSecimi && !dosyaSecimi.sabitDosyaId && (
        <Alan>
          <Etiket htmlFor={`${idOnEki}dosyaId`}>Dosya</Etiket>
          <DosyaSecici id={`${idOnEki}dosyaId`} name="dosyaId" dosyalar={dosyaSecimi.dosyalar ?? []} required />
        </Alan>
      )}
      <Alan>
        <Etiket htmlFor={`${idOnEki}tarih`}>Tarih</Etiket>
        <Girdi id={`${idOnEki}tarih`} name="tarih" type="date" required defaultValue={duzenlemeVerisi?.tarih ?? bugun} />
      </Alan>
      {sade ? (
        <input type="hidden" name="cariKodId" value={cariKodlar.find((k) => k.kod === varsayilanCariKod)?.id ?? cariKodlar[0]?.id ?? ""} />
      ) : (
      <Alan>
        <Etiket htmlFor={`${idOnEki}cariKodId`}>Para Çıkışı Türü (Cari Kod)</Etiket>
        <Secim id={`${idOnEki}cariKodId`} name="cariKodId" required defaultValue={duzenlemeVerisi?.cariKodId ?? cariKodlar.find((k) => k.kod === varsayilanCariKod)?.id ?? ""}>
          <option value="" disabled>
            Seçiniz…
          </option>
          {cariKodlar.map((kod) => (
            <option key={kod.id} value={kod.id}>
              {kod.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
      )}
      <MasrafTuruTutarAlani
        turler={turler}
        defaultTurId={duzenlemeVerisi?.turId}
        defaultTutar={duzenlemeVerisi?.tutar}
        turDuzenleyici={turDuzenleyiciSon}
        idOnEki={idOnEki}
      />
      {!sade && (
        <>
          <MasrafYansitmaSecici
            idOnEki={idOnEki}
            varsayilanHedef={duzenlemeVerisi?.yansitmaHedefi ?? "MUVEKKIL"}
            karsiTaraflar={karsiTaraflar}
            varsayilanKarsiTarafId={duzenlemeVerisi?.karsiTarafId}
          />
          <Alan>
            <Etiket htmlFor={`${idOnEki}hesapId`}>Masraf hangi hesaptan çıktı?</Etiket>
            <HesapSecici id={`${idOnEki}hesapId`} hesaplar={hesaplar} defaultValue={duzenlemeVerisi?.hesapId} />
          </Alan>
        </>
      )}
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <Alan>
          <Etiket htmlFor={`${idOnEki}aciklama`}>Açıklama</Etiket>
          <MetinAlani id={`${idOnEki}aciklama`} name="aciklama" rows={sade ? 1 : 2} required defaultValue={duzenlemeVerisi?.aciklama ?? ""} />
        </Alan>
      </div>
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <GonderButonu>{duzenlemeVerisi ? "Para Çıkışını Güncelle" : sade ? "Masraf Ekle" : "Para Çıkışı Ekle"}</GonderButonu>
      </div>
    </HataliForm>
  );
}
