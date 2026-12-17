import type { ReactNode } from "react";
import { Document, Page, Text, View, Image, StyleSheet, Font, renderToBuffer } from "@react-pdf/renderer";
import { LIBERATION_SANS_REGULAR, LIBERATION_SANS_BOLD } from "@/modules/haciz-raporu/lib/yazi-tipleri/liberation-sans";
import { BURO_LOGOSU } from "@/modules/dava-dosyasi/lib/varliklar/buro-logosu";
import { BELGE_TURU, BURO_ADI, ISVEREN_ADI, IZIN_TURLERI, GUN, gunMetni, isGunuSay, ogle, trTarih } from "./hesap";

Font.register({
  family: "Liberation Sans",
  fonts: [
    { src: LIBERATION_SANS_REGULAR, fontWeight: "normal" },
    { src: LIBERATION_SANS_BOLD, fontWeight: "bold" },
  ],
});
// Sozcuk ortasindan tireyle bolme yapilmasin.
Font.registerHyphenationCallback((sozcuk) => [sozcuk]);

// Siyah-beyaz yazicida da okunur: tek koyu renk, ince cizgi, acik gri etiket zemini.
const R = { yazi: "#111418", ikincil: "#5B626B", cizgi: "#B9BEC5", zemin: "#F2F3F5", koyu: "#1F2933" };

const s = StyleSheet.create({
  sayfa: { paddingTop: 28, paddingBottom: 40, paddingHorizontal: 40, fontSize: 10.5, fontFamily: "Liberation Sans", color: R.yazi },

  ust: { flexDirection: "row", borderWidth: 1, borderColor: R.koyu, height: 84 },
  logoHucre: { width: 92, alignItems: "center", justifyContent: "center", borderRightWidth: 1, borderRightColor: R.koyu },
  logo: { width: 70, height: 70 },
  baslikHucre: { flex: 1, alignItems: "center", justifyContent: "center" },
  buro: { fontSize: 19, fontWeight: "bold", letterSpacing: 1.5 },
  baslik: { fontSize: 12.5, marginTop: 6, letterSpacing: 2.5 },
  bilgiHucre: { width: 132, borderLeftWidth: 1, borderLeftColor: R.koyu },
  bilgiSatir: { flex: 1, justifyContent: "center", paddingHorizontal: 8, borderTopWidth: 0.5, borderTopColor: R.cizgi },
  bilgiEtiket: { fontSize: 7.5, color: R.ikincil },
  bilgiDeger: { fontSize: 10, fontWeight: "bold", marginTop: 1 },

  bolum: { marginTop: 9 },
  bolumBaslik: { flexDirection: "row", backgroundColor: R.koyu, color: "#FFFFFF", paddingVertical: 5, paddingHorizontal: 8, fontSize: 9.5, fontWeight: "bold", letterSpacing: 0.6 },
  cerceve: { borderWidth: 0.75, borderTopWidth: 0, borderColor: R.cizgi },

  satir: { flexDirection: "row" },
  hucre: { paddingVertical: 7, paddingHorizontal: 9, borderRightWidth: 0.75, borderRightColor: R.cizgi },
  hucreSon: { borderRightWidth: 0 },
  etiket: { fontSize: 8, color: R.ikincil },
  deger: { fontSize: 12, marginTop: 4 },
  degerKalin: { fontWeight: "bold" },

  turler: { flexDirection: "row", flexWrap: "wrap", padding: 6 },
  tur: { flexDirection: "row", alignItems: "center", width: "25%", paddingVertical: 5, paddingHorizontal: 4 },
  turSecili: { backgroundColor: R.zemin },
  onay: { width: 12, height: 12, borderWidth: 1, borderColor: R.koyu, marginRight: 6, alignItems: "center", justifyContent: "center" },
  onayDolgu: { width: 7.5, height: 7.5, backgroundColor: R.koyu },
  turMetin: { fontSize: 10 },

  adres: { minHeight: 46, paddingVertical: 8, paddingHorizontal: 9, fontSize: 11, lineHeight: 1.4 },

  bakiyeSatir: { flexDirection: "row", borderTopWidth: 0.75, borderTopColor: R.cizgi },
  bakiyeEtiket: { flex: 1, paddingVertical: 6, paddingHorizontal: 9, fontSize: 10 },
  bakiyeDeger: { width: 92, paddingVertical: 6, paddingHorizontal: 9, fontSize: 11, textAlign: "right", borderLeftWidth: 0.75, borderLeftColor: R.cizgi },

  imza: { width: "50%", padding: 9, minHeight: 148 },
  imzaBaslik: { fontSize: 9.5, fontWeight: "bold", lineHeight: 1.35 },
  imzaMetin: { fontSize: 9, color: R.ikincil, marginTop: 7, lineHeight: 1.4, minHeight: 28 },
  kararlar: { flexDirection: "row", marginTop: 7, minHeight: 28, alignItems: "center" },
  karar: { flexDirection: "row", alignItems: "center", marginRight: 18 },
  alanSatir: { flexDirection: "row", alignItems: "flex-end", marginTop: 9 },
  alanEtiket: { width: 62, fontSize: 9, color: R.ikincil },
  alanCizgi: { flex: 1, borderBottomWidth: 0.75, borderBottomColor: R.cizgi, fontSize: 10.5, paddingBottom: 2, minHeight: 15 },
  imzaBosluk: { height: 16 },

  altBilgi: { position: "absolute", bottom: 18, left: 40, right: 40, fontSize: 7.5, color: R.ikincil, textAlign: "center", lineHeight: 1.4 },
});

export type IzinFormVerisi = {
  formNo: string;
  olusturma: string; // yyyy-mm-dd
  personel: string;
  unvan: string | null;
  tur: string;
  baslangic: string;
  bitis: string;
  gunSayisi: number;
  yarimGun: boolean;
  adresTelefon: string | null;
  durumAdi: string;
  kararVeren: string | null;
  kararTarihi: string | null;
  kararNotu: string | null;
  // Buronun formundaki uc satir: devreden, hak edilen, toplam kalan (kullanilanlar dusulmus).
  // null: ise giris tarihi girilmemis; yanlis sayi yazmak yerine elle doldurulacak bosluk birakilir.
  bakiye: { devreden: number; hakEdilen: number; kalan: number } | null;
};

const GUN_ADLARI = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const gunAdi = (g: string) => GUN_ADLARI[new Date(ogle(g)).getUTCDay()];

// Izin bitisinden sonraki ilk is gunu. Yarim gun izinde personel ayni gun doner.
function iseBaslama(bitis: string): string {
  for (let i = 1; i <= 30; i++) {
    const g = new Date(ogle(bitis) + i * GUN).toISOString().slice(0, 10);
    if (isGunuSay(g, g) > 0) return g;
  }
  return bitis;
}

function Bolum({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <View style={s.bolum} wrap={false}>
      <Text style={s.bolumBaslik}>{baslik}</Text>
      <View style={s.cerceve}>{children}</View>
    </View>
  );
}

function Hucre({ etiket, deger, alt, en, son, kalin }: { etiket: string; deger: string; alt?: string; en: string; son?: boolean; kalin?: boolean }) {
  return (
    <View style={[s.hucre, { width: en }, son ? s.hucreSon : {}]}>
      <Text style={s.etiket}>{etiket}</Text>
      <Text style={kalin ? [s.deger, s.degerKalin] : s.deger}>{deger}</Text>
      {alt ? <Text style={[s.etiket, { marginTop: 2 }]}>{alt}</Text> : null}
    </View>
  );
}

function Onay({ secili }: { secili: boolean }) {
  return <View style={s.onay}>{secili ? <View style={s.onayDolgu} /> : null}</View>;
}

function Alan({ etiket, deger }: { etiket: string; deger?: string }) {
  return (
    <View style={s.alanSatir}>
      <Text style={s.alanEtiket}>{etiket}</Text>
      <Text style={s.alanCizgi}>{deger ?? ""}</Text>
    </View>
  );
}

function Form({ v }: { v: IzinFormVerisi }) {
  const belge = v.tur === BELGE_TURU;
  const donus = v.yarimGun ? v.bitis : iseBaslama(v.bitis);
  const onaylandi = v.durumAdi === "Onaylandı";
  const reddedildi = v.durumAdi === "Reddedildi";
  const kararVerildi = onaylandi || reddedildi;
  // Izin bittikten sonra duzenlenen form talep degil, kullanilan iznin yazili teyididir.
  const gecmisIzin = v.bitis < v.olusturma;
  const bakiyeler = [
    { e: "Önceki Yıllardan Devreden Yıllık İzin Günü", d: v.bakiye?.devreden, kalin: false },
    { e: "Çalışma süresi itibarıyla personelin hak ettiği yıllık izin süresi", d: v.bakiye?.hakEdilen, kalin: false },
    { e: "Toplam Kalan Yıllık İzin Günü", d: v.bakiye?.kalan, kalin: true },
  ];

  return (
    <Document title={`${belge ? "İzin Belgesi" : "İzin Talep Formu"} - ${v.personel}`}>
      <Page size="A4" style={s.sayfa}>
        <View style={s.ust}>
          <View style={s.logoHucre}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={BURO_LOGOSU} style={s.logo} />
          </View>
          <View style={s.baslikHucre}>
            <Text style={s.buro}>{BURO_ADI}</Text>
            <Text style={s.baslik}>{belge ? "İZİN BELGESİ" : "İZİN TALEP FORMU"}</Text>
          </View>
          <View style={s.bilgiHucre}>
            <View style={[s.bilgiSatir, { borderTopWidth: 0 }]}>
              <Text style={s.bilgiEtiket}>Form no</Text>
              <Text style={s.bilgiDeger}>{v.formNo}</Text>
            </View>
            <View style={s.bilgiSatir}>
              <Text style={s.bilgiEtiket}>Düzenlenme tarihi</Text>
              <Text style={s.bilgiDeger}>{trTarih(v.olusturma)}</Text>
            </View>
            <View style={s.bilgiSatir}>
              <Text style={s.bilgiEtiket}>Durum</Text>
              <Text style={s.bilgiDeger}>{v.durumAdi}</Text>
            </View>
          </View>
        </View>

        <Bolum baslik="PERSONEL BİLGİLERİ">
          <View style={s.satir}>
            <Hucre etiket="Adı – Soyadı" deger={v.personel} en="62%" kalin />
            <Hucre etiket="Unvan" deger={v.unvan ?? "—"} en="38%" son />
          </View>
        </Bolum>

        <Bolum baslik="İZİN TİPİ">
          <View style={s.turler}>
            {IZIN_TURLERI.filter((t) => belge || t.k !== BELGE_TURU).map((t) => {
              const secili = t.k === v.tur;
              return (
                <View key={t.k} style={secili ? [s.tur, s.turSecili] : s.tur}>
                  <Onay secili={secili} />
                  <Text style={secili ? [s.turMetin, s.degerKalin] : s.turMetin}>{t.ad}</Text>
                </View>
              );
            })}
          </View>
        </Bolum>

        <Bolum baslik="İZİN TARİHİ">
          <View style={s.satir}>
            <Hucre etiket="İzin başlangıcı" deger={trTarih(v.baslangic)} alt={gunAdi(v.baslangic)} en="27%" />
            <Hucre etiket="İzin bitişi" deger={trTarih(v.bitis)} alt={gunAdi(v.bitis)} en="27%" />
            <Hucre etiket="İşe başlama" deger={trTarih(donus)} alt={v.yarimGun ? "Aynı gün (yarım gün izin)" : gunAdi(donus)} en="27%" />
            <Hucre etiket="Süre" deger={`${gunMetni(v.gunSayisi)} iş günü`} en="19%" son kalin />
          </View>
        </Bolum>

        <Bolum baslik="İZİNDE OLDUĞU ADRES VE TELEFONU">
          <Text style={s.adres}>{v.adresTelefon ?? ""}</Text>
        </Bolum>

        {belge ? (
          <Bolum baslik="BELGE AMAÇLIDIR">
            <Text style={s.adres}>
              Bu belge, personelin yıllık izin hakkından bağımsız olarak düzenlenmiştir; yalnızca yukarıda belirtilen tarihler ({trTarih(v.baslangic)} – {trTarih(v.bitis)}) arasında izinde olduğunu belgelemek içindir. Yıllık izin hakkından ve izin bakiyesinden düşülmez.
            </Text>
          </Bolum>
        ) : (
        <Bolum baslik="YILLIK İZİN DURUMU">
          {bakiyeler.map((b, i) => (
            <View key={b.e} style={[s.bakiyeSatir, i === 0 ? { borderTopWidth: 0 } : {}, b.kalin ? { backgroundColor: R.zemin } : {}]}>
              <Text style={b.kalin ? [s.bakiyeEtiket, s.degerKalin] : s.bakiyeEtiket}>{b.e}</Text>
              <Text style={b.kalin ? [s.bakiyeDeger, s.degerKalin] : s.bakiyeDeger}>{b.d === undefined ? "........" : gunMetni(b.d)} gün</Text>
            </View>
          ))}
        </Bolum>
        )}

        <Bolum baslik="İMZALAR">
          <View style={s.satir}>
            <View style={[s.imza, { borderRightWidth: 0.75, borderRightColor: R.cizgi }]}>
              <Text style={s.imzaBaslik}>İZİN TALEP EDEN PERSONEL{"\n"}(İSİM – İMZA VE TARİH)</Text>
              <Text style={s.imzaMetin}>
                {gecmisIzin ? "Yukarıda belirtilen tarihlerde izin kullandığımı beyan ederim." : "Yukarıda belirtilen tarihlerde izin kullanmayı talep ediyorum."}
              </Text>
              <Alan etiket="Adı – Soyadı" deger={v.personel} />
              <Alan etiket="Tarih" />
              <Alan etiket="İmza" />
              <View style={s.imzaBosluk} />
            </View>
            <View style={s.imza}>
              <Text style={s.imzaBaslik}>İŞVEREN{"\n"}(TALEBE İLİŞKİN KARARI – TARİH VE İMZA)</Text>
              <View style={s.kararlar}>
                <View style={s.karar}>
                  <Onay secili={onaylandi} />
                  <Text style={s.turMetin}>Uygundur</Text>
                </View>
                <View style={s.karar}>
                  <Onay secili={reddedildi} />
                  <Text style={s.turMetin}>Uygun değildir</Text>
                </View>
              </View>
              <Alan etiket="Adı – Soyadı" deger={ISVEREN_ADI} />
              <Alan etiket="Tarih" deger={kararVerildi && v.kararTarihi ? trTarih(v.kararTarihi) : undefined} />
              <Alan etiket="İmza" />
              <View style={s.imzaBosluk} />
              {kararVerildi && v.kararNotu ? <Text style={{ fontSize: 9 }}>Not: {v.kararNotu}</Text> : null}
              {kararVerildi && v.kararVeren && v.kararVeren !== ISVEREN_ADI ? (
                <Text style={{ fontSize: 8, color: R.ikincil, marginTop: 2 }}>Kokpit’te kararı giren: {v.kararVeren}</Text>
              ) : null}
            </View>
          </View>
        </Bolum>

        <Text style={s.altBilgi} fixed>
          İmzalanan form taranarak ya da fotoğrafı çekilerek Kokpit’teki Personel İzin sayfasından yüklenir.{"\n"}
          Yıllık izin hakkı 4857 sayılı İş Kanunu m.53’e göre hesaplanır; hafta sonu ve resmî tatiller izin süresine sayılmaz.
        </Text>
      </Page>
    </Document>
  );
}

export async function izinFormuPdfUret(v: IzinFormVerisi): Promise<Buffer> {
  return renderToBuffer(<Form v={v} />);
}
