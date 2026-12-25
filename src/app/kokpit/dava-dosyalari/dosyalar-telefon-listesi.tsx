import type { davaDosyalariniListele } from "@/modules/dava-dosyasi/lib/queries";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { KUNYE_SIRA_ANAHTARI } from "@/core/ui/kunye-sira-anahtari";
import { birimAdiniKisalt } from "@/modules/dava-dosyasi/lib/birim-kisaltma";
import { TelefonDosyaListesi, type TelefonAlan, type TelefonSatir } from "@/core/ui/telefon-dosya-listesi";
import { dosyaNoAyristir, sorusturmaMi } from "@/modules/dava-dosyasi/lib/dosya-kimligi";

type Dosya = Awaited<ReturnType<typeof davaDosyalariniListele>>[number];

// Telefonda dosya listesi: sutunsuz, sade satirlar (Claude uygulamasindaki liste gibi).
// Ust satir muvekkil, alt satir "tur · Kokpit No · birim"; sagda durum. Tablo yalniz masaustunde kalir.
// Yalniz gorunum; kayitli veriye dokunmaz.
function turMetni(d: Dosya): string {
  const kod = d.tur?.kod;
  const yargi = d.yargiKolu?.etiket;
  if (kod === "dava_dosyasi" && (!yargi || yargi === "Ceza") && sorusturmaMi(d.birimAdi, d.dosyaNo)) return "Soruşturma";
  if (kod === "icra_dosyasi") return "İcra";
  if (kod === "dava_dosyasi" && yargi) return yargi === "Anayasa Mahkemesi" ? "AYM" : yargi;
  return d.tur?.etiket.replace(/ Dosyası$/, "") ?? "Dosya";
}

const ALANLAR: TelefonAlan[] = [
  { anahtar: "tur", etiket: "Tür", varsayilan: true },
  { anahtar: "kokpitNo", etiket: "Kokpit No", varsayilan: false },
  { anahtar: "dosyaNo", etiket: "Dosya No", varsayilan: true },
  { anahtar: "karsiTaraf", etiket: "Karşı Taraf", varsayilan: false },
  { anahtar: "davaKonusu", etiket: "Davanın konusu", varsayilan: true },
  { anahtar: "birim", etiket: "Birim", varsayilan: true },
  { anahtar: "durum", etiket: "Durum Kodu", varsayilan: true },
  { anahtar: "asama", etiket: "Aşama", varsayilan: true },
];

export function DosyalarTelefonListesi({ dosyalar }: { dosyalar: Dosya[] }) {
  const satirlar: TelefonSatir[] = dosyalar.map((d) => {
    const kokpitNo = kokpitNoGoster(d);
    const karsiKisiler = d.karsiTaraflar.map((k) => k.karsiTaraf.ad).filter(Boolean);
    const muvekkilKisiler = d.muvekkiller.map((m) => m.musteri.adSoyadUnvan).filter(Boolean);
    return {
      id: d.id,
      href: `/kokpit/dava-dosyalari/${d.id}`,
      baslik: muvekkilKisiler.join(", ") || "Müvekkil yok",
      baslikKisiler: muvekkilKisiler.length > 0 ? muvekkilKisiler : undefined,
      degerler: {
        tur: { metin: `Tür: ${turMetni(d)}` },
        kokpitNo: kokpitNo ? { metin: `Kokpit No: ${kokpitNo}` } : null,
        dosyaNo: dosyaNoAyristir(d.dosyaNo) ? { metin: `Dosya No: ${d.dosyaNo}` } : null,
        karsiTaraf: karsiKisiler.length > 0 ? { metin: `Karşı Taraf: ${karsiKisiler.join(", ")}`, liste: { onek: "Karşı Taraf: ", kisiler: karsiKisiler } } : null,
        davaKonusu: d.davaKonusu?.trim() ? { metin: `Konu: ${d.davaKonusu.trim()}` } : null,
        birim: d.birimAdi ? { metin: `Birim: ${birimAdiniKisalt(d.birimAdi)}` } : null,
        durum: { metin: `Durum Kodu: ${d.durum.etiket}` },
        asama: d.durumKodu ? { metin: `Aşama: ${d.durumKodu.etiket}` } : null,
      },
    };
  });
  return <TelefonDosyaListesi depoAnahtari="telefon-alanlar-yargi" siraAnahtari={KUNYE_SIRA_ANAHTARI} alanlar={ALANLAR} satirlar={satirlar} bos="Bu aramaya uyan dosya yok." />;
}
