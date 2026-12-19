import { Document, Page, Text, View, Image, StyleSheet, Font, renderToBuffer } from "@react-pdf/renderer";
import { LIBERATION_SANS_REGULAR, LIBERATION_SANS_BOLD } from "@/modules/haciz-raporu/lib/yazi-tipleri/liberation-sans";
import { BURO_LOGOSU } from "@/modules/dava-dosyasi/lib/varliklar/buro-logosu";
import type { MasrafDokumuSatiri, TalepGrubu, TalepSatiri } from "@/modules/dava-dosyasi/lib/odeme-talebi";

Font.register({
  family: "Liberation Sans",
  fonts: [
    { src: LIBERATION_SANS_REGULAR, fontWeight: "normal" },
    { src: LIBERATION_SANS_BOLD, fontWeight: "bold" },
  ],
});

// Renk paleti: sade, acik gri zemin + tek vurgu rengi (Apple tarzi). Puntolar
// A4 uzerinde rahat okunacak sekilde buyuk tutulur (govde 12 pt).
const R = { yazi: "#1D1D1F", ikincil: "#5F5F65", cizgi: "#D2D2D7", zemin: "#F5F5F7", vurgu: "#0071E3" };

const s = StyleSheet.create({
  sayfa: { paddingTop: 42, paddingBottom: 56, paddingHorizontal: 44, fontSize: 12, fontFamily: "Liberation Sans", color: R.yazi },
  ustSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  logoBaslik: { flexDirection: "row", alignItems: "center" },
  logo: { width: 76, height: 76, marginRight: 16 },
  buro: { fontSize: 11, color: R.ikincil, letterSpacing: 0.8, marginBottom: 4 },
  baslik: { fontSize: 25, fontWeight: 700 },
  tarihKutu: { alignItems: "flex-end" },
  tarihEtiket: { fontSize: 10, color: R.ikincil },
  tarihDeger: { fontSize: 12, marginTop: 2 },
  selam: { fontSize: 13, lineHeight: 1.5, marginBottom: 18 },
  sonOdeme: { marginTop: 8, fontSize: 13, color: R.vurgu, fontWeight: 700, textAlign: "right" },
  bolumBaslik: { fontSize: 16, fontWeight: 700, marginBottom: 8 },
  satir: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 11, borderTopWidth: 0.5, borderTopColor: R.cizgi },
  satirSol: { flex: 1, paddingRight: 16 },
  satirBaslik: { fontSize: 14, fontWeight: 700, marginBottom: 3 },
  satirAciklama: { fontSize: 11, color: R.ikincil, lineHeight: 1.4 },
  satirTutar: { fontSize: 14, fontWeight: 700 },
  toplamSatir: { flexDirection: "row", justifyContent: "space-between", paddingTop: 11, borderTopWidth: 1, borderTopColor: R.yazi },
  altSatir: { flexDirection: "row", justifyContent: "space-between", paddingLeft: 12, marginTop: 4 },
  altMetin: { flex: 1, paddingRight: 12, fontSize: 11, color: R.ikincil, lineHeight: 1.4 },
  altTutar: { fontSize: 11, color: R.ikincil },
  sonucSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: R.zemin, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, marginTop: 10 },
  sonucEtiket: { fontSize: 15, fontWeight: 700 },
  sonucTutar: { fontSize: 24, fontWeight: 700 },
  grupBaslik: { backgroundColor: R.zemin, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, marginTop: 14 },
  grupAd: { fontSize: 13, fontWeight: 700 },
  grupAyrinti: { fontSize: 10, color: R.ikincil, marginTop: 2, lineHeight: 1.35 },
  grupToplam: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, paddingHorizontal: 10, borderTopWidth: 0.5, borderTopColor: R.cizgi },
  dokumBaslik: { fontSize: 14, fontWeight: 700, marginTop: 22, marginBottom: 8 },
  dokumSatir: { flexDirection: "row", paddingVertical: 5, borderTopWidth: 0.5, borderTopColor: R.cizgi, fontSize: 10.5 },
  dokumToplam: { flexDirection: "row", paddingTop: 6, borderTopWidth: 1, borderTopColor: R.yazi, fontSize: 11 },
  dokumBaslikSatir: { flexDirection: "row", paddingBottom: 5, fontSize: 10, color: R.ikincil },
  odemeKart: { marginTop: 22, borderWidth: 1, borderColor: R.cizgi, borderRadius: 16, padding: 18 },
  odemeSatir: { flexDirection: "row", marginBottom: 6 },
  odemeGovde: { flexDirection: "row", alignItems: "flex-start" },
  qr: { width: 104, height: 104, marginLeft: 14, objectFit: "contain" },
  kase: { width: 170, height: 90, marginTop: 14, alignSelf: "flex-end", objectFit: "contain" },
  odemeEtiket: { width: 130, color: R.ikincil, fontSize: 11 },
  odemeDeger: { flex: 1, fontSize: 12 },
  not: { marginTop: 16, fontSize: 11.5, color: R.ikincil, lineHeight: 1.5 },
  altBilgi: { position: "absolute", bottom: 26, left: 44, right: 44, fontSize: 9.5, color: R.ikincil, textAlign: "center" },
});

const paraBicim = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// "₺" gomulu fontta yok (bkz. haciz-raporu/lib/pdf.tsx); "TL" kullanilir.
const tl = (n: number) => `${paraBicim.format(n)} TL`;
const adBicimle = (ad: string) =>
  ad
    .trim()
    .split(/\s+/)
    .map((p) => p.charAt(0).toLocaleUpperCase("tr") + p.slice(1).toLocaleLowerCase("tr"))
    .join(" ");
const tarihYaz = (iso: string) => {
  const [y, a, g] = iso.slice(0, 10).split("-");
  return `${g}.${a}.${y}`;
};

export type OdemeTalebiVerisi = {
  belgeAdi: string;
  musteriAdi: string;
  hitap: string; // "Bey" | "Hanım" | ""
  olusturmaTarihi: string; // ISO
  sonOdemeTarihi: string | null; // ISO
  satirlar: TalepSatiri[];
  gruplar?: TalepGrubu[]; // satirlarin ait oldugu dosyalar (satir.grupId); 2+ ise dosya bazli duzen
  masrafDokumu: MasrafDokumuSatiri[] | null;
  ekler: string[]; // belgenin sonuna eklenen dosyalarin adlari (EK-1, EK-2 ...)
  banka: string;
  iban: string;
  hesapSahibi: string;
  aciklamaKodu: string;
  not: string;
  qr?: string | null; // secili hesabin QR gorseli (data URL)
  kase?: string | null; // kase/imza gorseli (data URL)
};

// Masraf dokumu: dosya (birim adi + esas no) ve varsa karsi taraf, gider, tutar. Kisa dokum odeme kutusundan
// once, uzun dokum belgenin sonunda kullanilir; tek tanim iki konumda ortaktir.
function MasrafDokumuTablosu({ v }: { v: OdemeTalebiVerisi }) {
  const dokum = v.masrafDokumu;
  if (!dokum || dokum.length === 0) return null;
  return (
    <View wrap={dokum.length > 8}>
      <Text style={s.dokumBaslik} minPresenceAhead={90}>
        Masraf dökümü
      </Text>
      <View style={s.dokumBaslikSatir}>
        <Text style={{ width: 66 }}>Tarih</Text>
        <Text style={{ width: 176 }}>Dosya</Text>
        <Text style={{ flex: 1 }}>Gider</Text>
        <Text style={{ width: 82, textAlign: "right" }}>Tutar</Text>
      </View>
      {dokum.map((m, i) => (
        <View key={i} style={s.dokumSatir} wrap={false}>
          <Text style={{ width: 66 }}>{tarihYaz(m.tarih)}</Text>
          <View style={{ width: 176, paddingRight: 8 }}>
            <Text>{m.dosya}</Text>
            {m.karsiTaraf ? <Text style={{ fontSize: 9, color: R.ikincil, marginTop: 1 }}>Karşı taraf: {m.karsiTaraf}</Text> : null}
          </View>
          {/* Masrafin serbest aciklamasi buro ici nottur (kisi adi vb.); muvekkile yalniz gider turu yazilir. */}
          <Text style={{ flex: 1 }}>{m.tur}</Text>
          <Text style={{ width: 82, textAlign: "right" }}>{tl(m.tutar)}</Text>
        </View>
      ))}
      <View style={s.dokumToplam}>
        <Text style={{ flex: 1, fontWeight: 700 }}>Masraf toplamı</Text>
        <Text style={{ width: 90, textAlign: "right", fontWeight: 700 }}>{tl(dokum.reduce((t, m) => t + m.tutar, 0))}</Text>
      </View>
    </View>
  );
}

function MuvekkilHesapOzeti({ v }: { v: OdemeTalebiVerisi }) {
  const toplam = v.satirlar.reduce((t, x) => t + x.tutar, 0);
  const kalemler = v.satirlar.filter((x) => x.tutar > 0);
  const dusulenler = v.satirlar.filter((x) => x.tutar < 0);
  const kalem = (x: TalepSatiri, i: number) => (
    <View key={i} style={s.satir} wrap={false}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={[s.satirBaslik, s.satirSol]}>{x.baslik}</Text>
          <Text style={x.tutar < 0 ? [s.satirTutar, { color: "#1E8E3E" }] : s.satirTutar}>
            {x.tutar < 0 ? `- ${tl(-x.tutar)}` : tl(x.tutar)}
          </Text>
        </View>
        {x.aciklama ? <Text style={s.satirAciklama}>{x.aciklama}</Text> : null}
        {x.altSatirlar?.map((a, j) => (
          <View key={j} style={s.altSatir}>
            <Text style={s.altMetin}>{a.ad}</Text>
            <Text style={s.altTutar}>{tl(a.tutar)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
  // 2+ dosya: dosya bazli ana baslik / alt satir duzeni. Tek dosya secildiyse mevcut sade duzen, dosya adi bir satir olarak.
  const gruplu = (v.gruplar?.length ?? 0) >= 2;
  const tekDosya = v.gruplar?.length === 1 && v.gruplar[0].id !== "genel" ? v.gruplar[0] : null;
  const odemeBilgisiVar = v.banka || v.iban || v.hesapSahibi;

  return (
    <Document title={v.belgeAdi}>
      <Page size="A4" style={s.sayfa}>
        <View style={s.ustSatir}>
          <View style={s.logoBaslik}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={BURO_LOGOSU} style={s.logo} />
            <View>
              <Text style={s.buro}>ECES HUKUK BÜROSU</Text>
              <Text style={s.baslik}>Müvekkil Hesap Özeti</Text>
            </View>
          </View>
          <View style={s.tarihKutu}>
            <Text style={s.tarihEtiket}>Düzenlenme tarihi</Text>
            <Text style={s.tarihDeger}>{tarihYaz(v.olusturmaTarihi)}</Text>
          </View>
        </View>

        <Text style={s.selam}>
          Sayın {adBicimle(v.musteriAdi)}{v.hitap ? ` ${v.hitap}` : ""}, dosyalarınızla ilgili hesabınızın güncel durumu ve ödemenizi rica ettiğimiz tutar aşağıda
          özetlenmiştir.
        </Text>

        <Text style={s.bolumBaslik}>Hesabınız</Text>
        {gruplu ? (
          v.gruplar!.map((g) => {
            const gs = v.satirlar.filter((x) => x.grupId === g.id);
            const gToplam = gs.reduce((t, x) => t + x.tutar, 0);
            return (
              <View key={g.id}>
                <View style={s.grupBaslik} wrap={false} minPresenceAhead={70}>
                  <Text style={s.grupAd}>{g.etiket}</Text>
                  {g.ayrinti ? <Text style={s.grupAyrinti}>{g.ayrinti}</Text> : null}
                </View>
                {gs.filter((x) => x.tutar > 0).map(kalem)}
                {gs.filter((x) => x.tutar < 0).map(kalem)}
                <View style={s.grupToplam} wrap={false}>
                  <Text style={s.satirBaslik}>Dosya toplamı</Text>
                  <Text style={s.satirBaslik}>{gToplam < 0 ? `- ${tl(-gToplam)}` : tl(gToplam)}</Text>
                </View>
              </View>
            );
          })
        ) : (
          <>
            {tekDosya ? (
              <Text style={[s.satirAciklama, { marginBottom: 6 }]}>
                Dosya: {tekDosya.etiket}
                {tekDosya.ayrinti ? ` — ${tekDosya.ayrinti}` : ""}
              </Text>
            ) : null}
            {kalemler.map(kalem)}
            {dusulenler.length > 0 && kalemler.length > 0 && (
              <View style={s.toplamSatir}>
                <Text style={s.satirBaslik}>Toplam</Text>
                <Text style={s.satirBaslik}>{tl(kalemler.reduce((t, x) => t + x.tutar, 0))}</Text>
              </View>
            )}
            {dusulenler.map(kalem)}
          </>
        )}
        <View style={s.sonucSatir} wrap={false}>
          <Text style={s.sonucEtiket}>Ödemeniz gereken</Text>
          <Text style={s.sonucTutar}>{tl(toplam)}</Text>
        </View>
        {v.sonOdemeTarihi && <Text style={s.sonOdeme}>Son ödeme tarihi: {tarihYaz(v.sonOdemeTarihi)}</Text>}
        {(v.masrafDokumu?.length ?? 0) > 8 && (
          <Text style={[s.satirAciklama, { marginTop: 6 }]}>Masrafların kalem kalem dökümü bu belgenin devamındadır.</Text>
        )}

        {v.ekler.length > 0 && (
          <View style={{ marginTop: 22 }} wrap={false}>
            <Text style={s.dokumBaslik}>Ekler</Text>
            {v.ekler.map((ad, i) => (
              <Text key={i} style={{ fontSize: 11, marginBottom: 3 }}>
                EK-{i + 1} · {ad}
              </Text>
            ))}
            <Text style={s.satirAciklama}>Ekler bu belgenin devamında yer almaktadır.</Text>
          </View>
        )}
        {(v.masrafDokumu?.length ?? 0) <= 8 && <MasrafDokumuTablosu v={v} />}
        {odemeBilgisiVar && (
          <View style={s.odemeKart} wrap={false}>
            <Text style={[s.bolumBaslik, { marginBottom: 10 }]}>Nasıl ödeyebilirsiniz?</Text>
            <View style={s.odemeGovde}>
            <View style={{ flex: 1 }}>
            {v.hesapSahibi ? (
              <View style={s.odemeSatir}>
                <Text style={s.odemeEtiket}>Hesap sahibi</Text>
                <Text style={s.odemeDeger}>{v.hesapSahibi}</Text>
              </View>
            ) : null}
            {v.banka ? (
              <View style={s.odemeSatir}>
                <Text style={s.odemeEtiket}>Banka</Text>
                <Text style={s.odemeDeger}>{v.banka}</Text>
              </View>
            ) : null}
            {v.iban ? (
              <View style={s.odemeSatir}>
                <Text style={s.odemeEtiket}>IBAN</Text>
                <Text style={[s.odemeDeger, { fontWeight: 700 }]}>{v.iban}</Text>
              </View>
            ) : null}
            {v.aciklamaKodu ? (
              <View style={s.odemeSatir}>
                <Text style={s.odemeEtiket}>Açıklamaya yazın</Text>
                <Text style={[s.odemeDeger, { fontWeight: 700, color: R.vurgu }]}>{v.aciklamaKodu}</Text>
              </View>
            ) : null}
            </View>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            {v.qr ? <Image src={v.qr} style={s.qr} /> : null}
            </View>
          </View>
        )}

        {v.not ? <Text style={s.not}>{v.not}</Text> : null}
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        {v.kase ? <Image src={v.kase} style={s.kase} /> : null}

        {(v.masrafDokumu?.length ?? 0) > 8 && <MasrafDokumuTablosu v={v} />}

        <Text style={s.altBilgi} fixed>
          Eces Hukuk Bürosu · Bu belge {tarihYaz(v.olusturmaTarihi)} tarihinde hazırlanmıştır.
        </Text>
      </Page>
    </Document>
  );
}

export async function odemeTalebiPdfUret(veri: OdemeTalebiVerisi): Promise<Buffer> {
  return renderToBuffer(<MuvekkilHesapOzeti v={veri} />);
}
