// Odeme emri, Ornek No: 10 (kambiyo senetlerine ozgu haciz yolu, IIK m.168).
// Yerlesim ve metin buronun ciktisindan; diger ornekler metinleri geldikce eklenir.

import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { Madde, Satirlar, para, s, type TakipTalebiBelgesi } from "./takip-talebi";

export type OdemeEmriBelgesi = Pick<
  TakipTalebiBelgesi,
  "daire" | "dosyaNo" | "alacakli" | "borclular" | "satirlar" | "talepMetni" | "senetVeSebep" | "mirascilar" | "takipTarihi"
> & {
  daireIban: string;
  /** Hemen odendiginde hesap dokumu: ilk satir alacak toplami. */
  hesap: { tutar: number; ad: string }[];
  /** yyyy-aa-gg */
  hesapTarihi: string;
};

const IHTAR_ORNEK_10 =
  "Yukarıda yazılı borç ve giderleri işbu ödeme emrinin tebliği tarihinden itibaren (10) gün içinde ödeme emrini gönderen icra dairesine ait banka hesabına yatırmanız; takibin dayanağı senet kambiyo senedi niteliğini haiz değilse, (5) gün içinde icra mahkemesine şikayet etmeniz; takip dayanağı senet altındaki imza size ait değilse yine bu (5) gün içinde ayrıca ve açıkça bir dilekçe ile icra mahkemesine bildirmeniz; aksi takdirde kambiyo senedindeki imzanın sizden sadır olmuş sayılacağı, imzanızı haksız yere inkar ederseniz takip konusu alacağın %10'u oranında para cezasına mahkum edileceğiniz; borçlu olmadığınız veya borcun itfa veya imhal edildiği veya alacağın zaman aşımına uğradığı veya yetki hakkında itirazınız varsa bunu sebepleri ile birlikte (5) gün içinde icra mahkemesine bir dilekçe ile bildirerek icra mahkemesinden itirazın kabulüne dair bir karar getirmediğiniz takdirde cebri icraya devam olunacağı; itiraz edilmediği ve borç ödenmediği takdirde (10) gün içinde 74. maddeye, itiraz edilip de reddedildiği takdirde ise (3) gün içinde 75. maddeye göre mal beyanında bulunmanız; bulunmazsanız hapisle tazyik olunacağınız, hiç mal beyanında bulunmaz veya gerçeğe aykırı beyanda bulunursanız ayrıca hapisle cezalandırılacağınız ihtar olunur.";

const trTarih = (t: string) => t.split("-").reverse().join("/");

const Tutar = ({ tutar, ad }: { tutar: number; ad: string }) => (
  <View style={s.satir} wrap={false}>
    <Text style={s.tutar}>{para(tutar)} TL</Text>
    <Text style={{ flex: 1 }}>{ad}</Text>
  </View>
);

export function OdemeEmri10Pdf({ b }: { b: OdemeEmriBelgesi }) {
  const toplam = para(b.satirlar.reduce((t, x) => t + x.tutar, 0));
  const kalinBas = b.talepMetni.startsWith(`${toplam} TL`) ? `${toplam} TL` : "";
  return (
    <Document title={`Ödeme Emri ${b.dosyaNo}`}>
      <Page size="A4" style={s.sayfa}>
        <Text style={{ position: "absolute", right: 40, top: 28 }}>Örnek No : 10</Text>
        <View style={{ width: 220, alignItems: "center" }}>
          <Text style={{ fontSize: 12 }}>T.C.</Text>
          <Text style={{ fontSize: 12 }}>{b.daire} İCRA DAİRESİ</Text>
          <Text style={{ fontSize: 12 }}>Dosya No : {b.dosyaNo}</Text>
        </View>
        <Text style={{ fontSize: 13, textAlign: "center", marginVertical: 8 }}>
          {"Kambiyo senetlerine (çek, poliçe ve emre muharrer senet)\nözgü haciz yolu ile yapılacak takipte Ödeme Emri"}
        </Text>
        <Madde no={1} soru="Alacaklı ve varsa kanuni temsilcisinin ve vekilinin adı, soyadı, vergi kimlik numarası ve yerleşim yerindeki adresi, alacaklı yabancı ülkede oturuyorsa Türkiye'de göstereceği yerleşim yerindeki adresi:">
          <Satirlar satirlar={b.alacakli} />
        </Madde>
        <Madde no={2} soru="Borçlunun ve varsa kanuni temsilcisinin adı, soyadı ve yerleşim yerindeki adresi, alacaklı tarafından biliniyorsa vergi kimlik numarası:">
          {b.borclular.map((x, i) => (
            <View key={i} style={{ marginBottom: 3 }}>
              <Satirlar satirlar={x} />
            </View>
          ))}
        </Madde>
        <Madde no={3} soru="Alacağın veya istenen teminatın Türk parasıyla tutarı ve faizli alacaklarda faizin miktarı ile işlemeye başladığı gün, alacak veya teminat yabancı para ise alacağın hangi tarihteki kur üzerinden talep edildiği ve faizi:">
          {b.satirlar.map((x, i) => (
            <Tutar key={i} {...x} />
          ))}
          <Text style={s.talep}>
            <Text style={s.kalin}>{kalinBas}</Text>
            {b.talepMetni.slice(kalinBas.length)}
          </Text>
        </Madde>
        <Madde no={4} soru="Senet ve tarihi:">
          <Text>{b.senetVeSebep}</Text>
        </Madde>
        <Madde no={5} soru="Bir terekeye karşı yapılan takiplerde mirasçıların adı soyadı, yerleşim yerindeki adresleri:">
          <Text>{b.mirascilar}</Text>
        </Madde>
        <Text style={{ textAlign: "justify", textIndent: 18, fontSize: 9 }}>{IHTAR_ORNEK_10}</Text>
        <View style={[s.satir, { justifyContent: "space-between", marginTop: 6 }]} wrap={false}>
          <Text style={{ fontSize: 9 }}>(İİK m.168)</Text>
          <View style={{ alignItems: "center", marginRight: 40 }}>
            <Text>{trTarih(b.takipTarihi)}</Text>
            <Text>İcra Müdürü</Text>
            <Text>Mühür ve İmza</Text>
          </View>
        </View>
        <Text style={[s.kalin, { textDecoration: "underline", marginTop: 6 }]}>İcra Dairesi Hesap Bilgileri</Text>
        <Text style={{ marginVertical: 4 }}>{b.daireIban}</Text>
        <View style={{ fontSize: 8.5 }}>
          {b.hesap.map((x, i) => (
            <Tutar key={i} {...x} />
          ))}
          <View style={{ borderTopWidth: 1, borderStyle: "dashed", marginTop: 2, paddingTop: 2 }} wrap={false}>
            <Tutar tutar={b.hesap.reduce((t, x) => t + x.tutar, 0)} ad={`HEMEN ÖDENDİĞİNDE TOPLAM (${trTarih(b.hesapTarihi)} Tarihi itibariyle)`} />
          </View>
        </View>
      </Page>
    </Document>
  );
}

export const odemeEmri10Pdf = (b: OdemeEmriBelgesi) => renderToBuffer(<OdemeEmri10Pdf b={b} />);
