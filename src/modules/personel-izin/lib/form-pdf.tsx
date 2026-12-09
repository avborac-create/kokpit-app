import { Document, Page, Text, View, Image, StyleSheet, Font, renderToBuffer } from "@react-pdf/renderer";
import { LIBERATION_SANS_REGULAR, LIBERATION_SANS_BOLD } from "@/modules/haciz-raporu/lib/yazi-tipleri/liberation-sans";
import { BURO_LOGOSU } from "@/modules/dava-dosyasi/lib/varliklar/buro-logosu";
import { BURO_ADI, ISVEREN_ADI, IZIN_TURLERI, gunMetni, trTarih } from "./hesap";

Font.register({
  family: "Liberation Sans",
  fonts: [
    { src: LIBERATION_SANS_REGULAR, fontWeight: "normal" },
    { src: LIBERATION_SANS_BOLD, fontWeight: "bold" },
  ],
});

// Sade, Apple/Microsoft tarzi: acik gri zemin, ince cizgi, tek vurgu rengi.
const R = { yazi: "#1D1D1F", ikincil: "#5F5F65", cizgi: "#D2D2D7", zemin: "#F5F5F7", vurgu: "#0071E3" };

const s = StyleSheet.create({
  sayfa: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, fontSize: 11, fontFamily: "Liberation Sans", color: R.yazi },
  ust: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  logo: { width: 78, height: 78, marginRight: 18 },
  baslik: { fontSize: 21, fontWeight: 700, flex: 1 },
  sag: { alignItems: "flex-end" },
  etiket: { fontSize: 9, color: R.ikincil },
  deger: { fontSize: 10.5, marginTop: 2 },
  bandi: { backgroundColor: R.zemin, paddingVertical: 6, paddingHorizontal: 12, fontSize: 11.5, fontWeight: 700, borderTopLeftRadius: 8, borderTopRightRadius: 8, marginTop: 12 },
  kutu: { borderWidth: 0.75, borderColor: R.cizgi, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, paddingHorizontal: 12 },
  satir: { flexDirection: "row", paddingVertical: 8, borderTopWidth: 0.5, borderTopColor: R.cizgi },
  satirIlk: { borderTopWidth: 0 },
  et: { width: 210, color: R.ikincil, fontSize: 10 },
  dv: { flex: 1, fontSize: 11 },
  turler: { flexDirection: "row", flexWrap: "wrap", paddingVertical: 8 },
  tur: { flexDirection: "row", alignItems: "center", width: "25%", paddingVertical: 4 },
  onKutu: { width: 11, height: 11, borderWidth: 0.9, borderColor: R.yazi, marginRight: 6, alignItems: "center", justifyContent: "center" },
  onDolgu: { width: 7, height: 7, backgroundColor: R.yazi },
  turMetin: { fontSize: 10 },
  adres: { minHeight: 58, paddingVertical: 8, fontSize: 11 },
  imzalar: { flexDirection: "row", marginTop: 14 },
  imza: { flex: 1, borderWidth: 0.75, borderColor: R.cizgi, borderRadius: 8, padding: 10, height: 150, marginRight: 10 },
  imzaSon: { marginRight: 0 },
  imzaBaslik: { fontSize: 9.5, fontWeight: 700, lineHeight: 1.35 },
  imzaAd: { fontSize: 11, marginTop: 8 },
  imzaAlt: { position: "absolute", bottom: 8, left: 10, right: 10, fontSize: 8.5, color: R.ikincil },
  not: { marginTop: 12, fontSize: 9, color: R.ikincil, lineHeight: 1.4 },
  altBilgi: { position: "absolute", bottom: 26, left: 44, right: 44, fontSize: 9, color: R.ikincil, textAlign: "center" },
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
  bakiye: { devreden: number; hakEdilen: number; kalan: number };
};

function Satir({ e, d, ilk }: { e: string; d: string; ilk?: boolean }) {
  return (
    <View style={ilk ? [s.satir, s.satirIlk] : s.satir}>
      <Text style={s.et}>{e}</Text>
      <Text style={s.dv}>{d}</Text>
    </View>
  );
}

function Form({ v }: { v: IzinFormVerisi }) {
  const tarih = v.baslangic === v.bitis ? trTarih(v.baslangic) : `${trTarih(v.baslangic)} – ${trTarih(v.bitis)}`;
  return (
    <Document title={`İzin Talep Formu - ${v.personel}`}>
      <Page size="A4" style={s.sayfa}>
        <View style={s.ust}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={BURO_LOGOSU} style={s.logo} />
          <Text style={s.baslik}>{BURO_ADI} İZİN TALEP FORMU</Text>
          <View style={s.sag}>
            <Text style={s.etiket}>Form no</Text>
            <Text style={s.deger}>{v.formNo}</Text>
            <Text style={[s.etiket, { marginTop: 5 }]}>Düzenlenme</Text>
            <Text style={s.deger}>{trTarih(v.olusturma)}</Text>
          </View>
        </View>

        <Text style={s.bandi}>Personel Bilgileri</Text>
        <View style={s.kutu}>
          <Satir ilk e="Adı – Soyadı" d={v.personel} />
          <Satir e="Unvan" d={v.unvan ?? "—"} />
        </View>

        <Text style={s.bandi}>İzin Tipi</Text>
        <View style={[s.kutu, s.turler]}>
          {IZIN_TURLERI.map((t) => (
            <View key={t.k} style={s.tur}>
              <View style={s.onKutu}>{t.k === v.tur ? <View style={s.onDolgu} /> : null}</View>
              <Text style={s.turMetin}>{t.ad}</Text>
            </View>
          ))}
        </View>

        <View style={[s.kutu, { marginTop: 10, borderRadius: 8 }]}>
          <Satir ilk e="İZİN TARİHİ :" d={`${tarih}  (${gunMetni(v.gunSayisi)} iş günü${v.yarimGun ? ", yarım gün" : ""})`} />
        </View>

        <Text style={s.bandi}>İzinde Olduğu Adres ve Telefonu</Text>
        <View style={s.kutu}>
          <Text style={s.adres}>{v.adresTelefon ?? ""}</Text>
        </View>

        <View style={[s.kutu, { marginTop: 10, borderRadius: 8 }]}>
          <Satir ilk e="Önceki Yıllardan Devreden Yıllık İzin Günü" d={gunMetni(v.bakiye.devreden)} />
          <Satir e="Çalışma süresi itibarıyla personelin hak ettiği yıllık izin süresi" d={gunMetni(v.bakiye.hakEdilen)} />
          <Satir e="Toplam Kalan Yıllık İzin Günü" d={gunMetni(v.bakiye.kalan)} />
        </View>

        <View style={s.imzalar}>
          <View style={s.imza}>
            <Text style={s.imzaBaslik}>İZİN TALEP EDEN PERSONEL{"\n"}( İSİM-İMZA VE TARİH)</Text>
            <Text style={s.imzaAd}>{v.personel}</Text>
          </View>
          <View style={[s.imza, s.imzaSon]}>
            <Text style={s.imzaBaslik}>İŞVEREN{"\n"}( TALEBE İLİŞKİN KARARI-TARİH VE İMZA )</Text>
            <Text style={s.imzaAd}>{ISVEREN_ADI}</Text>
            <Text style={{ fontSize: 10, marginTop: 6 }}>
              Karar: {v.durumAdi}
              {v.kararVeren ? `\n${v.kararVeren}${v.kararTarihi ? `, ${trTarih(v.kararTarihi)}` : ""}` : ""}
              {v.kararNotu ? `\nNot: ${v.kararNotu}` : ""}
            </Text>
          </View>
        </View>

        <Text style={s.not}>
          Bu form Kokpit üzerinden oluşturulmuştur. İmzalandıktan sonra taranarak ya da fotoğrafı çekilerek Personel &gt; İzin sayfasından yüklenmelidir.
          Yıllık izin hakkı 4857 sayılı İş Kanunu m.53 esas alınarak hesaplanır; hafta sonu ve resmi tatiller izin gününe sayılmaz.
        </Text>
        <Text style={s.altBilgi} fixed>
          {BURO_ADI} BÜROSU — Personel izin kaydı
        </Text>
      </Page>
    </Document>
  );
}

export async function izinFormuPdfUret(v: IzinFormVerisi): Promise<Buffer> {
  return renderToBuffer(<Form v={v} />);
}
