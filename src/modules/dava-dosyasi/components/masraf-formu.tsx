import { TarihYaziAlani } from "@/core/ui/tarih-yazi-alani";
import { cariKodSecenekleri } from "@/modules/dava-dosyasi/lib/cari-kod-secenekleri";
import { TarihTeyitKutusu } from "@/modules/dava-dosyasi/components/ekonomi/tarih-teyit";
import { prisma } from "@/core/db/prisma";
import { Alan, Etiket, Girdi, MetinAlani, Secim } from "@/core/ui/form";
import { HesapSecici } from "@/core/ui/hesap-secici";
import { aktifHesaplar } from "@/core/hesap/hesaplar";
import { DosyaSecici } from "@/core/ui/dosya-secici";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { HataliForm, type FormEylemi } from "@/modules/dava-dosyasi/components/ekonomi/hatali-form";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { MasrafYansitmaSecici } from "@/modules/dava-dosyasi/components/masraf-yansitma-secici";
import { MasrafTuruTutarAlani } from "@/modules/dava-dosyasi/components/masraf-turu-tutar-alani";

const VARSAYILAN_MECRALAR = ["UYAP", "Haciz esnası", "Adliye vezne", "İcra dairesi", "PTT", "Banka"];

export type MasrafDuzenlemeVerisi = {
  tarih: string;
  tarihTeyit?: boolean;
  mecra?: string | null;
  personel?: string | null;
  cariKodId: string;
  turId: string;
  turElle?: string | null;
  tutar: number;
  aciklama: string;
  yansitmaHedefi?: "MUVEKKIL" | "BURO" | "BORCLU";
  karsiTarafId?: string | null;
  karsiTahsil?: string | null;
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
  satir = false,
  varsayilanPersonel = "",
}: {
  // Satir satir hizli giris: ana alanlar tek satirda, kalani acilir bolumde.
  satir?: boolean;
  varsayilanPersonel?: string;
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
  const [hesaplar, cariKodlar, turler] = await Promise.all([
    aktifHesaplar(),
    cariKodSecenekleri(duzenlemeVerisi?.cariKodId),
    secenekleriGetir("masraf_turu"),
  ]);

  const bugun = new Date().toISOString().slice(0, 10);
  const [kisiler, eskiMecralar] = await Promise.all([
    prisma.kullanici.findMany({ where: { aktifMi: true }, select: { adSoyad: true }, orderBy: { adSoyad: "asc" } }),
    prisma.dosyaMasrafi.findMany({ where: { mecra: { not: null } }, distinct: ["mecra"], select: { mecra: true }, take: 30 }),
  ]);
  const mecralar = [...new Set([...VARSAYILAN_MECRALAR, ...eskiMecralar.map((m) => m.mecra!)])];
  const mecraAlani = (
    <Alan>
      <Etiket htmlFor={`${idOnEki}mecra`}>Mecra</Etiket>
      <Girdi id={`${idOnEki}mecra`} name="mecra" list={`${idOnEki}mecralar`} placeholder="UYAP, haciz…" defaultValue={duzenlemeVerisi?.mecra ?? ""} />
      <datalist id={`${idOnEki}mecralar`}>{mecralar.map((m) => <option key={m} value={m} />)}</datalist>
    </Alan>
  );
  const personelAlani = (
    <Alan>
      <Etiket htmlFor={`${idOnEki}personel`}>Personel</Etiket>
      <Girdi id={`${idOnEki}personel`} name="personel" list={`${idOnEki}kisiler`} defaultValue={duzenlemeVerisi ? (duzenlemeVerisi.personel ?? "") : varsayilanPersonel} />
      <datalist id={`${idOnEki}kisiler`}>{kisiler.map((k) => <option key={k.adSoyad} value={k.adSoyad} />)}</datalist>
    </Alan>
  );
  const tarihAlani = (
    <Alan>
      <Etiket htmlFor={`${idOnEki}tarih`}>Tarih</Etiket>
      <TarihYaziAlani id={`${idOnEki}tarih`} name="tarih" defaultValue={duzenlemeVerisi?.tarih ?? bugun} />
    </Alan>
  );

  // Para normalde büro hesabından çıkar: hesap sorulmaz, varsayılan hesap yazılır. İstisna için kapalı satır;
  // kayıtta başka bir hesap seçiliyse açık gelir.
  const varsayilanHesapId = (hesaplar.find((h) => h.varsayilanMi) ?? hesaplar[0])?.id;
  const hesapAlani = (baslik: string) => (
    <details className="col-span-1 basis-full sm:col-span-2 md:col-span-4" open={Boolean(duzenlemeVerisi?.hesapId && duzenlemeVerisi.hesapId !== varsayilanHesapId)}>
      <summary className="cursor-pointer text-xs text-white/55">{baslik}</summary>
      <div className="mt-2 max-w-sm">
        <Alan>
          <Etiket htmlFor={`${idOnEki}hesapId`}>Paranın çıktığı hesap</Etiket>
          <HesapSecici id={`${idOnEki}hesapId`} hesaplar={hesaplar} defaultValue={duzenlemeVerisi?.hesapId} />
        </Alan>
      </div>
    </details>
  );

  if (satir) {
    const cariKod = cariKodlar.find((k) => k.kod === varsayilanCariKod) ?? cariKodlar[0];
    return (
      <HataliForm action={action} className="form-satir flex w-full flex-wrap items-end gap-2">
        {dosyaSecimi?.sabitDosyaId && <input type="hidden" name="dosyaId" value={dosyaSecimi.sabitDosyaId} />}
        <div className="w-44">{tarihAlani}</div>
        <MasrafTuruTutarAlani turler={turler} turDuzenleyici={turDuzenleyici} idOnEki={idOnEki} />
        <div className="w-40">{mecraAlani}</div>
        <div className="w-52">{personelAlani}</div>
        <div className="min-w-48 flex-1">
          <Alan>
            <Etiket htmlFor={`${idOnEki}aciklama`}>Açıklama</Etiket>
            <Girdi id={`${idOnEki}aciklama`} name="aciklama" required />
          </Alan>
        </div>
        <GonderButonu>Para Çıkışı Ekle</GonderButonu>
        <div className="basis-full">
          <MasrafYansitmaSecici idOnEki={idOnEki} zorunlu varsayilanHedef="MUVEKKIL" karsiTaraflar={karsiTaraflar} />
        </div>
        <label className="flex basis-full items-center gap-2 text-sm text-white/70">
          <input type="checkbox" name="dekontBekleniyor" value="1" /> Dekont sonra eklenecek (görev açılır)
        </label>
        <details className="basis-full">
          <summary className="cursor-pointer text-xs text-white/55">Cari kod: {cariKod?.etiket} (değiştir)</summary>
          <div className="mt-2 w-52">
            <Alan>
              <Etiket htmlFor={`${idOnEki}cariKodId`}>Cari kod</Etiket>
              <Secim id={`${idOnEki}cariKodId`} name="cariKodId" defaultValue={cariKod?.id}>
                {cariKodlar.map((k) => <option key={k.id} value={k.id}>{k.etiket}</option>)}
              </Secim>
            </Alan>
          </div>
        </details>
        {hesapAlani("Büro dışı biri cebinden ödediyse")}
        <div className="basis-full">
          <TarihTeyitKutusu />
        </div>
      </HataliForm>
    );
  }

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
        <TarihYaziAlani id={`${idOnEki}tarih`} name="tarih" defaultValue={duzenlemeVerisi?.tarih ?? bugun} />
        <div className="mt-1">
          <TarihTeyitKutusu duzenleme={Boolean(duzenlemeVerisi)} varsayilan={duzenlemeVerisi?.tarihTeyit} />
        </div>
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
        defaultTurElle={duzenlemeVerisi?.turElle}
        defaultTutar={duzenlemeVerisi?.tutar}
        turDuzenleyici={turDuzenleyici}
        idOnEki={idOnEki}
      />
      {!sade && (
        <>
          <MasrafYansitmaSecici
            idOnEki={idOnEki}
            varsayilanHedef={duzenlemeVerisi?.yansitmaHedefi ?? "MUVEKKIL"}
            karsiTaraflar={karsiTaraflar}
            varsayilanKarsiTarafId={duzenlemeVerisi?.karsiTarafId}
            varsayilanKarsiTahsil={duzenlemeVerisi ? (duzenlemeVerisi.karsiTahsil ?? null) : undefined}
          />
          {hesapAlani("Büro dışı biri cebinden ödediyse")}
        </>
      )}
      {!sade && mecraAlani}
      {!sade && personelAlani}
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <Alan>
          <Etiket htmlFor={`${idOnEki}aciklama`}>Açıklama</Etiket>
          <MetinAlani id={`${idOnEki}aciklama`} name="aciklama" rows={sade ? 1 : 2} required={duzenlemeVerisi?.turElle !== "Açıklama yok"} defaultValue={duzenlemeVerisi?.aciklama ?? ""} />
        </Alan>
      </div>
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <GonderButonu>{duzenlemeVerisi ? "Para Çıkışını Güncelle" : sade ? "Masraf Ekle" : "Para Çıkışı Ekle"}</GonderButonu>
      </div>
    </HataliForm>
  );
}
