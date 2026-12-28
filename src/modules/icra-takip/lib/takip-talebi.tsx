// Takip talebi (Ornek No: 1) PDF'i. Yerlesim buronun alisik oldugu ciktiyla ayni.
// Bu dosya yalniz belgeyi cizer; tutar ve metinler cagirandan hazir gelir.

import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { LIBERATION_SANS_BOLD, LIBERATION_SANS_REGULAR } from "@/modules/haciz-raporu/lib/yazi-tipleri/liberation-sans";

Font.register({
  family: "Liberation Sans",
  fonts: [
    { src: LIBERATION_SANS_REGULAR, fontWeight: "normal" },
    { src: LIBERATION_SANS_BOLD, fontWeight: "bold" },
  ],
});
// Turkce kelimeler Ingilizce kurallarla heceden bolunmesin.
Font.registerHyphenationCallback((kelime) => [kelime]);

export type TakipTalebiBelgesi = {
  daire: string;
  dosyaNo: string;
  /** Acik bir takibe bagli ek takip: baslik "EK TAKİP TALEBİ" olur, daire ve esas no zorunludur. */
  ek?: boolean;
  /** Her oge bir satir; `kalin` unvan ve adlar icin. */
  alacakli: { metin: string; kalin?: boolean }[];
  borclular: { metin: string; kalin?: boolean }[][];
  mirascilar?: string;
  satirlar: { tutar: number; ad: string }[];
  talepMetni: string;
  rehin?: string;
  ilam?: string;
  kira?: string;
  senetVeSebep: string;
  /** Ornek: "H A C İ Z (Örnek 7)", "H A C İ Z (KAMBİYO) (Örnek 10)" */
  takipYolu: string;
  takipTarihi: string; // yyyy-aa-gg
  imzaAdi: string;
};

export const para = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const s = StyleSheet.create({
  sayfa: { fontFamily: "Liberation Sans", fontSize: 10, paddingVertical: 28, paddingHorizontal: 40 },
  ust: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 10 },
  baslik: { fontSize: 18, fontWeight: "bold", textDecoration: "underline" },
  no: { fontSize: 13, fontWeight: "bold" },
  madde: { flexDirection: "row", marginBottom: 9 },
  sira: { width: 18, fontSize: 9 },
  soru: { width: 150, fontSize: 8, paddingRight: 8 },
  cevap: { flex: 1 },
  kalin: { fontWeight: "bold" },
  satir: { flexDirection: "row" },
  tutar: { width: 92, textAlign: "right", paddingRight: 8 },
  talep: { borderTopWidth: 1, marginTop: 4, paddingTop: 4, textAlign: "justify" },
  yol: { fontSize: 13, fontWeight: "bold" },
});

export function Madde({ no, soru, children }: { no: number; soru: string; children?: React.ReactNode }) {
  return (
    <View style={s.madde}>
      <Text style={s.sira}>{no} -</Text>
      <Text style={s.soru}>{soru}</Text>
      <View style={s.cevap}>{children}</View>
    </View>
  );
}

export const Satirlar = ({ satirlar }: { satirlar: { metin: string; kalin?: boolean }[] }) =>
  satirlar.map((x, i) => (
    <Text key={i} style={x.kalin ? s.kalin : undefined}>
      {x.metin}
    </Text>
  ));

export function TakipTalebiPdf({ b }: { b: TakipTalebiBelgesi }) {
  const toplam = para(b.satirlar.reduce((t, x) => t + x.tutar, 0));
  // Toplam tutar metnin basinda ise kalin yazilir.
  const kalinBas = b.talepMetni.startsWith(`${toplam} TL`) ? `${toplam} TL` : "";
  if (b.ek && !(b.daire && b.dosyaNo)) throw new Error("Ek takip talebinde icra dairesi ve esas numarası yazılmalı.");
  const baslik = b.ek ? "EK TAKİP TALEBİ" : "TAKİP TALEBİ";
  return (
    <Document title={`${b.ek ? "Ek " : ""}Takip Talebi ${b.dosyaNo}`}>
      <Page size="A4" style={s.sayfa}>
        <View style={s.ust}>
          <Text>
            <Text style={s.baslik}>{baslik} :</Text>
            <Text style={s.no}>
              {"   "}
              {[b.daire, b.dosyaNo].filter(Boolean).join(", ")}
            </Text>
          </Text>
          <Text>Örnek No : 1</Text>
        </View>
        <Madde no={1} soru="Alacaklının ve varsa kanuni temsilcisinin ve vekilinin adı, soyadı, vergi kimlik numarası, T.C. kimlik numarası, alacaklı veya vekili adına ödemenin yapılacağı banka adıyla hesap bilgileri ve yerleşim yerindeki adresi, alacaklı yabancı ülkede oturuyorsa Türkiye'de göstereceği yerleşim yerindeki adresi:">
          <Satirlar satirlar={b.alacakli} />
        </Madde>
        <Madde no={2} soru="Borçlunun ve varsa kanuni temsilcisinin adı, soyadı ve yerleşim yerindeki adresi, alacaklı tarafından biliniyorsa vergi kimlik numarası:">
          {b.borclular.map((x, i) => (
            <View key={i} style={{ marginBottom: 3 }}>
              <Satirlar satirlar={x} />
            </View>
          ))}
        </Madde>
        <Madde no={3} soru="Takip terekeye karşı açılmışsa mirasçıların adı, soyadı ve yerleşim yerindeki adresleri:">
          <Text>{b.mirascilar}</Text>
        </Madde>
        <Madde no={4} soru="Alacağın veya istenen teminatın Türk parasıyla tutarı ve faizli alacaklarda faizin miktarı ile işlemeye başladığı gün, alacak veya teminat yabancı para ise alacağın hangi tarihteki kur üzerinden talep edildiği ve faizi:">
          {b.satirlar.map((x, i) => (
            <View key={i} style={s.satir} wrap={false}>
              <Text style={s.tutar}>{para(x.tutar)} TL</Text>
              <Text style={{ flex: 1 }}>{x.ad}</Text>
            </View>
          ))}
          <Text style={s.talep}>
            <Text style={s.kalin}>{kalinBas}</Text>
            {b.talepMetni.slice(kalinBas.length)}
          </Text>
        </Madde>
        <Madde no={5} soru="Taşınır rehni veya ipotekle temin edilmiş olan bir alacak talebinde rehnedilenin ne olduğu, rehnedilen üçüncü şahıslar tarafından verilmiş veya mülkiyeti üçüncü şahsa geçmiş ise adı ve soyadı, rehnedilen şey üzerinde, sonra gelen rehin hakkı varsa bu hakka sahip olan kişinin adı soyadı, yerleşim yerindeki adresi:">
          <Text>{b.rehin}</Text>
        </Madde>
        <Madde no={6} soru="Takip, ilama veya ilam hükmündeki belgeye müstenit ise ilam veya belgeyi veren makamın adı, ilam veya belgenin tarihi, numarası ve özeti:">
          <Text>{b.ilam}</Text>
        </Madde>
        <Madde no={7} soru="Adi veya hasılat kiralarına ait takip talebi:">
          <Text>{b.kira}</Text>
        </Madde>
        <Madde no={8} soru="Tevdi edilen senet (poliçe, emre muharrer senet, çek)'in tarih ve numarası, özeti, senede müstenit değilse borcun sebebi:">
          <Text>{b.senetVeSebep}</Text>
        </Madde>
        <Madde no={9} soru="Alacaklının takip yollarından hangisini seçtiği:">
          <Text style={s.yol}>{b.takipYolu}</Text>
        </Madde>
        <View wrap={false}>
          <Text style={{ textAlign: "center", marginTop: 4 }}>Yukarıdaki ( 4. ) bentte yazdığım hakkımın alınmasını talep ederim.</Text>
          <View style={[s.satir, { justifyContent: "space-between", marginTop: 4 }]}>
            <Text style={{ fontSize: 9 }}>(İİK m.8,58)</Text>
            <View style={{ alignItems: "center", marginRight: 40 }}>
              <Text>{b.takipTarihi.split("-").reverse().join("/")}</Text>
              <Text>Alacaklı veya Vekilinin</Text>
              <Text>İmzası</Text>
              <Text>{b.imzaAdi}</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export const takipTalebiPdf = (b: TakipTalebiBelgesi) => renderToBuffer(<TakipTalebiPdf b={b} />);
