"use client";

import { konuTuru } from "@/modules/dava-dosyasi/lib/davanin-konusu";
import { useActionState, useEffect, useRef, useState } from "react";
import { Alan, Etiket, Girdi, Secim } from "@/core/ui/form";
import { FormKarti } from "@/core/ui/form-karti";
import { Satir, SatirSatirListe } from "./satir-satir";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import type { DavaDosyasiSonucu } from "@/modules/dava-dosyasi/lib/actions";
import { MuvekkilSecici } from "./muvekkil-secici";
import { IcerikSiniflandirma } from "./icerik-siniflandirma";
import { KarsiTarafEkleyici, type KarsiTarafCipi } from "./karsi-taraf-ekleyici";
import { DosyaSinifiAlanlari } from "./dosya-sinifi-alanlari";
import { TalepSonucuListesi } from "./talep-sonucu-listesi";
import { degerEtiketleri } from "@/modules/dava-dosyasi/lib/dava-degeri";
import { DavaDosyasiSekmeleri } from "./dava-dosyasi-sekmeleri";
import { DosyaKimligiAlanlari } from "./dosya-kimligi-alanlari";

type Secenek = { id: string; etiket: string; ustId?: string | null };

type DosyaDegerleri = {
  buroNo: string | null;
  dosyaNo: string | null;
  birimAdi: string | null;
  davaKonusu?: string | null;
  hukukiIliskiTuruId: string | null;
  davaTuruId: string | null;
  turId?: string | null;
  yargiKoluId?: string | null;
  muvekkilSifati?: "ALACAKLI" | "BORCLU" | "DIGER";
  muvekkilSifatiDiger?: string | null;
  muvekkilSifatiId?: string | null;
  talepSonucu: string | null;
  talepKalemleri?: unknown;
  durusmaTarihi: Date | null;
  surum?: number;
  ekNumaralar?: { id: string; birimAdi: string | null; dosyaNo: string }[];
};

// Hangi alanin hangi kartta gorunecegini sabitler - admin panelinden
// (Ayarlar > Form Duzeni) degisen sadece bir kart ICINDEKI goreceli sira,
// kartin kendisi degil (bkz. eski dava-dosyasi-formu.tsx'teki ayni desen,
// simdi cok daha az alanla).
// Acilista yalniz muvekkil, karsi taraf, dosya sinifi, birim ve dosya no
// istenir; gerisi "Ek bilgiler" altinda opsiyoneldir (dosya detayindan da
// sonradan girilebilir).
const KARTLAR: { baslik: string; alanlar: string[]; ekBilgi?: boolean }[] = [
  { baslik: "İçerik Bilgileri", alanlar: ["davaTuruId", "hukukiIliskiTuruId", "talepSonucu"] },
  {
    baslik: "Ek Bilgiler (isteğe bağlı)",
    alanlar: ["buroNo"],
    ekBilgi: true,
  },
];

// Yeni dosyada satır satır görünüm kart başlığı çizmez; düzenlemede klasik kart.
function Kart({ baslik, duz, children }: { baslik: string; duz: boolean; children: React.ReactNode }) {
  return duz ? <FormKarti baslik={baslik}>{children}</FormKarti> : <div className="contents">{children}</div>;
}

// DavaDosyasiFormu (sunucu bileseni) veriyi ceker, gerceklestirmeyi
// (useActionState, hata sonrasi deger geri yukleme, admin siralamasi)
// burada, istemci tarafinda yapariz - async veri cekimi ile interaktif
// form state'i ayni bilesende bir arada olamadigi icin bu ayrim sart.
export function DavaDosyasiFormIcerik({
  action,
  gonderButonuMetni,
  musteriler,
  seciliIdler,
  hukukDallari,
  hukukiIliskiTurleri,
  muvekkilSifatlari,
  davaTurleri,
  dosyaTurleri,
  yargiKollari,
  dosya,
  dosyaId,
  anaDosyaBilgisi,
  kumeBilgisi,
  baslangicKarsiTaraflar,
  alanSirasi,
  etiketler,
  yoneticiMi,
  birimler,
}: {
  yoneticiMi: boolean;
  birimler: string[];
  action: (oncekiDurum: DavaDosyasiSonucu, formData: FormData) => Promise<DavaDosyasiSonucu>;
  gonderButonuMetni: string;
  dosyaId?: string;
  anaDosyaBilgisi?: { id: string; etiket: string; altOlabilir: boolean; ustOlabilir: boolean };
  // Dosya Kümesine yeni üye olarak açılıyorsa kümenin bilgisi (eski ana/alt bağlantısı kurulmaz).
  kumeBilgisi?: { id: string; ad: string };
  musteriler: { id: string; adSoyadUnvan: string }[];
  seciliIdler: string[];
  hukukDallari: { id: string; etiket: string }[];
  hukukiIliskiTurleri: Secenek[];
  muvekkilSifatlari: { id: string; etiket: string; kod: string }[];
  davaTurleri: Secenek[];
  dosyaTurleri: (Secenek & { kod: string })[];
  yargiKollari: (Secenek & { kod: string })[];
  dosya?: DosyaDegerleri;
  baslangicKarsiTaraflar: { id: string; ad: string; tc?: string | null }[];
  alanSirasi: string[];
  // "Paneli düzenle" ile degistirilmis baslik/etiketler (dosya detayindaki
  // kartlarla ayni anahtarlar, boylece bir yerde degisen ad formda da degisir).
  etiketler: Record<string, string>;
}) {
  const bilgi = (alan: string, varsayilan: string) =>
    etiketler[`dosya-detay.dosya-bilgileri.alan.${alan}`] ?? varsayilan;
  const talep = (alan: string, varsayilan: string) =>
    etiketler[`dosya-detay.talep-durusma.alan.${alan}`] ?? varsayilan;
  const [durum, formAction] = useActionState(action, undefined);

  // TASLAK KORUMASI: Form her degisiklikte tarayicinin oturum belleginde (sessionStorage) yedeklenir.
  // Sayfa herhangi bir nedenle yeniden yuklenir ya da form yeniden kurulursa (ornegin yeni surum
  // yayinlandiginda, liste duzenlerken) yazilanlar, ayrilmadan hemen sonraki ilk 8 saniyede geri yuklenir.
  // Normal bir gezinmeden sonra acilan form bos baslar. Gonderimde taslak silinir.
  const formRef = useRef<HTMLFormElement>(null);
  const [taslak, setTaslak] = useState<[string, string][] | null>(null);
  const taslakAnahtari = `kokpit_form_taslagi:${dosyaId ?? (anaDosyaBilgisi ? `yeni-alt-${anaDosyaBilgisi.id}` : kumeBilgisi ? `yeni-kume-${kumeBilgisi.id}` : "yeni")}`;
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const isaret = taslakAnahtari + ":ayrilma";
    try {
      const ayrilma = Number(sessionStorage.getItem(isaret) ?? 0);
      const ham = sessionStorage.getItem(taslakAnahtari);
      if (ham && ayrilma && Date.now() - ayrilma < 8000) {
        const geriYuklenen = JSON.parse(ham) as [string, string][];
        queueMicrotask(() => setTaslak(geriYuklenen));
      }
      sessionStorage.removeItem(isaret);
    } catch {}
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const kaydet = () => {
      clearTimeout(zamanlayici);
      zamanlayici = setTimeout(() => {
        try {
          const girdiler: [string, string][] = [];
          for (const [k, v] of new FormData(form).entries()) {
            if (typeof v === "string" && k !== "surum" && k !== "gorunenAlanlar") girdiler.push([k, v]);
          }
          sessionStorage.setItem(taslakAnahtari, JSON.stringify(girdiler));
        } catch {}
      }, 300);
    };
    const isaretle = () => {
      try {
        sessionStorage.setItem(isaret, String(Date.now()));
      } catch {}
    };
    form.addEventListener("input", kaydet);
    form.addEventListener("change", kaydet);
    // Secici bilesenlerin gizli alanlari React tarafindan degistirilir; onlar da yakalanir.
    const gozlemci = new MutationObserver(kaydet);
    gozlemci.observe(form, { childList: true, subtree: true, attributes: true, attributeFilter: ["value"] });
    window.addEventListener("pagehide", isaretle);
    return () => {
      clearTimeout(zamanlayici);
      form.removeEventListener("input", kaydet);
      form.removeEventListener("change", kaydet);
      gozlemci.disconnect();
      window.removeEventListener("pagehide", isaretle);
      isaretle();
    };
  }, [taslakAnahtari]);
  const taslakDegerleri = taslak ? Object.fromEntries(taslak) : undefined;
  const taslakCipler = (() => {
    try {
      return taslakDegerleri?.karsiTarafTaslagi ? (JSON.parse(taslakDegerleri.karsiTarafTaslagi) as KarsiTarafCipi[]) : undefined;
    } catch {
      return undefined;
    }
  })();

  // React, action tamamlaninca (hata donse de - throw etmedigi surece)
  // uncontrolled alanlari otomatik sifirlar. Bunu asmak icin: hata sonrasi
  // "son gonderilen degerler" defaultValue olarak kullanilir VE alanlarin
  // sarildigi div'e, her yeni `durum` icin degisen bir key verilir -
  // boylece React onlari sifirlamak yerine YENIDEN MOUNT eder, dogru
  // defaultValue ile. KarsiTarafEkleyici bu sorundan ETKILENMEZ (kendi
  // React state'i var, controlled hidden input kullanir) - kasitli olarak
  // bu keyli sarmalayicinin DISINDA birakildi.
  const g = durum?.gonderilenAlanlar ?? taslakDegerleri;
  const anahtar = durum ? JSON.stringify(durum) : taslak ? "taslak" : "ilk";
  const taslaktanDegerler = (ad: string) => (taslak ?? []).filter(([k]) => k === ad).map(([, v]) => v);
  const seciliIdlerGuncel = durum?.gonderilenMusteriIdleri ?? (taslak ? taslaktanDegerler("musteriIds") : seciliIdler);
  const icraSecili = dosyaTurleri.find((t) => t.id === (g?.turId ?? dosya?.turId))?.kod === "icra_dosyasi";
  const talepMaddeleriGuncel = durum?.gonderilenTalepMaddeleri ?? (taslak ? taslaktanDegerler("talepMaddeleri") : dosya?.talepSonucu?.split("\n") ?? []);

  const talepKalemleriGuncel = (() => {
    const ham = g?.talepKalemleriJson;
    if (ham) {
      try {
        return JSON.parse(ham) as unknown;
      } catch {}
    }
    return dosya?.talepKalemleri;
  })();

  // Hukuk dali + dava turu + dava konusu tek blok olarak, ilk gorunen alanin
  // yerinde cizilir (ortak dal secimini paylastiklari icin).
  const siniflandirma = () => (
    <IcerikSiniflandirma
      hukukDallari={hukukDallari}
      davaTurleri={davaTurleri}
      hukukiIliskiTurleri={hukukiIliskiTurleri}
      varsayilanDavaTuruId={g?.davaTuruId ?? dosya?.davaTuruId ?? ""}
      varsayilanKonuId={g?.hukukiIliskiTuruId ?? dosya?.hukukiIliskiTuruId ?? ""}
      varsayilanYeniTurEtiketi={g?.yeniDavaTuruEtiketi}
      varsayilanYeniKonuEtiketi={g?.yeniHukukiIliskiTuruEtiketi}
      turGoster={alanSirasi.includes("davaTuruId")}
      konuGoster={alanSirasi.includes("hukukiIliskiTuruId")}
      etiketler={{
        tur: bilgi("davaTuruId", "Dava Türü (Nasıl yürüyecek?)"),
        konu: bilgi("hukukiIliskiTuruId", "Dava Konusu (Ne hakkında?)"),
      }}
      yoneticiMi={yoneticiMi}
    />
  );

  const alanRenderHaritasi: Record<string, () => React.ReactNode> = {
    hukukiIliskiTuruId: siniflandirma,
    davaTuruId: siniflandirma,
    birimAdi: () => (
      <Alan>
        <Etiket htmlFor="birimAdi">{bilgi("birimAdi", "Birim Adı (Mahkeme/İcra Dairesi)")}</Etiket>
        <Girdi
          id="birimAdi"
          name="birimAdi"
          placeholder="İstanbul 19. İcra Dairesi vb."
          defaultValue={g?.birimAdi ?? dosya?.birimAdi ?? ""}
        />
      </Alan>
    ),
    davaKonusu: () => (
      <Alan>
        <Etiket htmlFor="davaKonusu">{bilgi("davaKonusu", konuSecimi.ad)}</Etiket>
        <Girdi
          id="davaKonusu"
          name="davaKonusu"
          required
          maxLength={120}
          list="dava-konusu-onerileri"
          placeholder="Seçin ya da kısaca yazın"
          defaultValue={g?.davaKonusu ?? dosya?.davaKonusu ?? ""}
        />
        <datalist id="dava-konusu-onerileri">
          {konuSecimi.oneriler.map((o) => <option key={o} value={o} />)}
        </datalist>
      </Alan>
    ),
    buroNo: () => (
      <Alan>
        <Etiket htmlFor="buroNo">{bilgi("buroNo", "Objekt Büro No (BN)")}</Etiket>
        <Girdi
          id="buroNo"
          name="buroNo"
          placeholder="Büronun iç dosya numarası (ör. 8714)"
          defaultValue={g?.buroNo ?? dosya?.buroNo ?? ""}
        />
      </Alan>
    ),
    dosyaNo: () => (
      <Alan>
        <Etiket htmlFor="dosyaNo">{bilgi("dosyaNo", "Dosya Numarası")}</Etiket>
        <Girdi
          id="dosyaNo"
          name="dosyaNo"
          placeholder="Esas no vb."
          defaultValue={g?.dosyaNo ?? dosya?.dosyaNo ?? ""}
        />
      </Alan>
    ),
    talepSonucu: () => <TalepSonucuListesi icraMi={icraSecili} baslangicMaddeler={talepMaddeleriGuncel} baslangicKalemler={talepKalemleriGuncel} etiket={degerEtiketleri(icraSecili).form} />,
  };

  // Yeni dosya acilisinda tek kart ve en az alan: muvekkil, karsi taraf,
  // tur/sifat, birim, dosya no. Digerleri dosya detayindan girilir.
  const yeniMi = !dosyaId;

  const sinifVarMi = alanSirasi.includes("dosyaSinifi");
  const [sinifTurId, setSinifTurId] = useState(dosya?.turId ?? g?.turId ?? dosyaTurleri.find((t) => t.kod === "dava_dosyasi")?.id ?? "");
  const [sinifKolId, setSinifKolId] = useState(g?.yargiKoluId ?? dosya?.yargiKoluId ?? "");
  const sinifSecim = { turId: sinifTurId, setTurId: setSinifTurId, kolId: sinifKolId, setKolId: setSinifKolId };
  const turKodu = dosyaTurleri.find((t) => t.id === sinifTurId)?.kod;
  const konuSecimi = konuTuru(
    turKodu === "icra_dosyasi" ? "İcra" : turKodu === "cmk_dosyasi" ? "CMK" : (yargiKollari.find((k) => k.id === sinifKolId)?.etiket ?? ""),
  );
  const sinifOzellikleri = {
    turler: dosyaTurleri,
    yargiKollari,
    varsayilanTurId: g?.turId ?? dosya?.turId ?? dosyaTurleri.find((t) => t.kod === "dava_dosyasi")?.id ?? "",
    varsayilanYargiKoluId: g?.yargiKoluId ?? dosya?.yargiKoluId ?? "",
    sifatlar: muvekkilSifatlari,
    varsayilanSifatId:
      g?.muvekkilSifatiId ??
      dosya?.muvekkilSifatiId ??
      muvekkilSifatlari.find((x) => x.kod === "alacakli")?.id ??
      "",
    varsayilanYeniSifatEtiketi: g?.yeniMuvekkilSifatiEtiketi,
    yoneticiMi,
  };

  const yeniAlanlar = alanSirasi
    .filter((a) => KARTLAR[0].alanlar.includes(a))
    // tur + konu tek blok: ikincisini atla
    .filter((a, i, liste) => a !== "davaTuruId" || !liste.includes("hukukiIliskiTuruId") || liste.indexOf("hukukiIliskiTuruId") > i)
    .filter((a, i, liste) => a !== "hukukiIliskiTuruId" || !liste.includes("davaTuruId") || liste.indexOf("davaTuruId") > i);
  const ekAlanlar = alanSirasi.filter((a) => KARTLAR[1].alanlar.includes(a));
  const ekDoluMu = Boolean(dosya?.buroNo);

  return (
    <form
      ref={formRef}
      action={formAction}
      autoComplete="off"
      // React, kayıt denemesinden sonra formu sıfırlar; hata dönerse seçim kutuları ilk seçeneğe
      // (Tür: Arabuluculuk) kayıyor ve ikinci "Kaydet" bunu veriye yazabiliyordu. Sıfırlamayı engelle.
      onReset={(e) => e.preventDefault()}
      onSubmit={() => {
        try {
          sessionStorage.removeItem(taslakAnahtari);
        } catch {}
      }}
    >
      {kumeBilgisi && (
        <fieldset className="mb-4 rounded-xl border border-amber-400/50 bg-amber-400/10 px-3 py-2.5 text-sm text-white">
          <input type="hidden" name="kumeId" value={kumeBilgisi.id} />
          <legend className="rounded bg-amber-400 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-black">Dosya Kümesi</legend>
          <p>
            Bu dosya <b>{kumeBilgisi.ad}</b> kümesinin <b>üyesi</b> olarak açılıyor. Müvekkil ve karşı taraf kümedeki dosyadan geldi, değiştirebilirsiniz. Lideri sonra kümeden değiştirebilirsiniz.
          </p>
        </fieldset>
      )}
      {anaDosyaBilgisi && (
        <fieldset className="mb-4 rounded-xl border-2 border-[#e7222e] bg-[#e7222e]/15 px-3 py-2.5 text-sm text-white">
          <input type="hidden" name="bagliDosyaId" value={anaDosyaBilgisi.id} />
          <legend className="rounded bg-[#e7222e] px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">⚠ Bağlı dosya açıyorsunuz</legend>
          <p className="mb-2">
            Bu dosya <b>{anaDosyaBilgisi.etiket}</b> dosyasına bağlı olarak açılıyor. Müvekkil ve karşı taraf o dosyadan geldi, değiştirebilirsiniz. Yeni dosya, o dosyanın:
          </p>
          <div className="flex flex-col gap-1.5">
            {anaDosyaBilgisi.altOlabilir && (
              <label className="flex items-start gap-2">
                <input type="radio" name="baglantiRolu" value="ALT" className="mt-1" />
                <span><b>Alt dosyası</b> olsun (Kokpit numarası KN-x/1, /2… şeklinde verilir)</span>
              </label>
            )}
            {anaDosyaBilgisi.ustOlabilir && (
              <label className="flex items-start gap-2">
                <input type="radio" name="baglantiRolu" value="ANA" className="mt-1" />
                <span><b>Üst (ana) dosyası</b> olsun (mevcut dosya bunun altına girer, numarası KN-yeni/1 görünür)</span>
              </label>
            )}
            <label className="flex items-start gap-2">
              <input type="radio" name="baglantiRolu" value="BILMIYORUM" defaultChecked className="mt-1" />
              <span><b>Henüz bilmiyorum</b>, yalnız bağlı olsun (alt / üst sonra belirlenir)</span>
            </label>
          </div>
        </fieldset>
      )}
      {taslak && !durum && (
        <p className="mb-4 rounded-xl border border-[#32d74b]/30 bg-[#32d74b]/10 px-3 py-2 text-sm text-[#9be8a8]">
          Sayfa yenilendi; yazdıklarınız korundu ve geri yüklendi.
        </p>
      )}
      {/* Iyimser kilitleme: sunucu, form acildigindaki surumle karsilastirir
          (bkz. davaDosyasiGuncelle). Controlled hidden input oldugu icin
          React'in form sifirlamasindan etkilenmez. */}
      {dosya?.surum !== undefined && (
        <input type="hidden" name="surum" value={durum?.guncelSurum ?? dosya.surum} readOnly />
      )}
      {!yeniMi && <DavaDosyasiSekmeleri dosyaId={dosyaId} aktif="genel" />}
      {/* Sekme çubuğu tam genişlikte kalır (Harcamalar sekmesi şeritten taşmasın); yalnız kartlar dar sütunda. */}
      <div className="max-w-2xl">
      {alanSirasi.map((a) => (
        <input key={a} type="hidden" name="gorunenAlanlar" value={a} />
      ))}
      {/* Yeni dosyada kartlar yerine satır satır ilerleme; düzenlemede klasik kartlar. */}
      <SatirSatirListe etkin={yeniMi}>
      <Kart baslik="1 · Taraf Bilgileri" duz={!yeniMi}>
        <Satir anahtar="muvekkil" baslik="Müvekkil">
          <div key={anahtar}>
            <MuvekkilSecici musteriler={musteriler} seciliIdler={seciliIdlerGuncel} />
          </div>
        </Satir>
        {sinifVarMi && (
          <Satir anahtar="sifat" baslik="Müvekkil sıfatı">
            <div key={`${anahtar}-s`}>
              <DosyaSinifiAlanlari {...sinifOzellikleri} secim={sinifSecim} bolum="sifat" />
            </div>
          </Satir>
        )}
        <Satir anahtar="karsi" baslik="Karşı taraf">
          <KarsiTarafEkleyici key={taslak ? "taslak" : "ilk"} baslangicKarsiTaraflar={baslangicKarsiTaraflar} taslakCipler={taslakCipler} />
        </Satir>
      </Kart>
      <Kart baslik="2 · Dosya Bilgileri" duz={!yeniMi}>
        {sinifVarMi && (
          <Satir anahtar="tur" baslik="Tür">
            <div key={`${anahtar}-t`}>
              <DosyaSinifiAlanlari {...sinifOzellikleri} secim={sinifSecim} bolum="tur" />
            </div>
          </Satir>
        )}
        <Satir anahtar="kimlik" baslik="Birim ve dosya no">
          <div key={`${anahtar}-k`}>
            <DosyaKimligiAlanlari
              varsayilanBirim={g?.birimAdi ?? dosya?.birimAdi ?? ""}
              birimler={birimler}
              varsayilanDosyaNo={g?.dosyaNo ?? dosya?.dosyaNo ?? ""}
              varsayilanEkNumaralar={g?.ekNumaralarJson ?? JSON.stringify((dosya?.ekNumaralar ?? []).map((n) => ({ id: n.id, birimAdi: n.birimAdi, dosyaNo: n.dosyaNo })))}
              birimGoster={alanSirasi.includes("birimAdi")}
              dosyaNoGoster={alanSirasi.includes("dosyaNo")}
              etiketler={{
                birim: bilgi("birimAdi", "Birim"),
                dosyaNo: bilgi("dosyaNo", "Dosya Numarası"),
              }}
            />
          </div>
        </Satir>
      </Kart>
      <Kart baslik="3 · İçerik Bilgileri" duz={!yeniMi}>
        {/* Sunucu bu alanı zorunlu tutuyor; alan sırası ayarından bağımsız olarak hep çizilir. */}
        <Satir anahtar="davaKonusu" baslik={bilgi("davaKonusu", konuSecimi.ad)}>
          <div key={`${anahtar}-davaKonusu`}>{alanRenderHaritasi.davaKonusu()}</div>
        </Satir>
        {yeniAlanlar.map((a) => (
          <Satir key={a} anahtar={a} baslik={a === "talepSonucu" ? degerEtiketleri(icraSecili).baslik : "Dava türü ve konusu"}>
            <div key={`${anahtar}-${a}`}>{alanRenderHaritasi[a]?.()}</div>
          </Satir>
        ))}
        {!yeniMi && ekAlanlar.length > 0 && (
          <details open={ekDoluMu || Boolean(durum?.hata)} className="mt-2">
            <summary className="cursor-pointer text-sm font-medium text-white/80">Ek Bilgiler (isteğe bağlı)</summary>
            <div key={`${anahtar}-e`} className="mt-4">
              {ekAlanlar.map((a) => (
                <div key={a}>{alanRenderHaritasi[a]?.()}</div>
              ))}
            </div>
          </details>
        )}
      </Kart>
      </SatirSatirListe>
      {durum?.hata && <p className="mb-4 text-sm text-[#ff7a70]">{durum.hata}</p>}
      <GonderButonu>{gonderButonuMetni}</GonderButonu>
      </div>
    </form>
  );
}
