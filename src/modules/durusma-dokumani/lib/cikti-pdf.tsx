import { Document, Page, Text, View, StyleSheet, Font, renderToBuffer } from "@react-pdf/renderer";
import { LIBERATION_SANS_REGULAR, LIBERATION_SANS_BOLD } from "@/modules/haciz-raporu/lib/yazi-tipleri/liberation-sans";
import type { Blok, CiktiDokumani } from "./cikti";

// Turkce karakterler icin gomulu Liberation Sans (bkz. haciz-raporu/lib/pdf.tsx). Italik yuzu yok; italik metin gri tonla ayirt edilir.
Font.register({
  family: "Dokuman Sans",
  fonts: [
    { src: LIBERATION_SANS_REGULAR, fontWeight: "normal" },
    { src: LIBERATION_SANS_BOLD, fontWeight: "bold" },
  ],
});

const s = StyleSheet.create({
  sayfa: { paddingTop: 52, paddingBottom: 56, paddingHorizontal: 56, fontSize: 11, lineHeight: 1.4, fontFamily: "Dokuman Sans", color: "#111" },
  baslik: { fontSize: 18, fontWeight: "bold", marginBottom: 6 },
  altBaslik: { fontSize: 10, color: "#555", marginBottom: 18 },
  bolumBasligi: { fontSize: 13, fontWeight: "bold", marginTop: 14, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: "#bbb" },
  blok: { marginBottom: 4 },
  satir: { flexDirection: "row", marginBottom: 3 },
  onek: { width: 18 },
  bos: { fontSize: 10, color: "#777" },
  altBilgi: { position: "absolute", bottom: 26, left: 56, right: 56, fontSize: 8, color: "#888", flexDirection: "row", justifyContent: "space-between" },
});

function BlokGorunumu({ b }: { b: Blok }) {
  const sol = (b.girinti ?? 0) * 16;
  const metin = (
    <Text style={b.kalin ? { fontWeight: "bold" } : undefined}>
      {b.parcalar.map((p, i) => (
        <Text
          key={i}
          style={{
            fontWeight: p.b ? "bold" : "normal",
            textDecoration: p.u ? "underline" : "none",
            color: p.i ? "#444" : "#111",
            backgroundColor: p.v ? "#fff2a8" : undefined,
          }}
        >
          {p.m}
        </Text>
      ))}
    </Text>
  );
  if (b.onek) {
    return (
      <View style={[s.satir, { marginLeft: sol }]} wrap={false}>
        <Text style={s.onek}>{b.onek}</Text>
        <View style={{ flex: 1 }}>{metin}</View>
      </View>
    );
  }
  return <View style={[s.blok, { marginLeft: sol, marginTop: b.bosluk ? 6 : 0 }]}>{metin}</View>;
}

function Dokuman({ d }: { d: CiktiDokumani }) {
  return (
    <Document title={d.baslik}>
      <Page size="A4" style={s.sayfa}>
        <Text style={s.baslik}>{d.baslik}</Text>
        <Text style={s.altBaslik}>{[d.tarih ? `Duruşma: ${d.tarih}` : null, `Hazırlayan: ${d.hazirlayan}`].filter(Boolean).join("  ·  ")}</Text>
        {d.bolumler.map((b, i) => (
          <View key={i}>
            <Text style={s.bolumBasligi} minPresenceAhead={40}>
              {b.ad}
              {b.ozel ? "  (yalnız hazırlayana özel)" : ""}
            </Text>
            {b.bloklar.length === 0 ? <Text style={s.bos}>(boş)</Text> : b.bloklar.map((bl, j) => <BlokGorunumu key={j} b={bl} />)}
          </View>
        ))}
        <View style={s.altBilgi} fixed>
          <Text>{d.baslik}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function dokumanPdfUret(d: CiktiDokumani): Promise<Buffer> {
  return renderToBuffer(<Dokuman d={d} />);
}
