// Müvekkil Ödeme Talebi: istemci ve sunucunun ortak kullandığı tipler ve saf yardımcılar.

export type TalepKalemiGirdisi = {
  dosyaTuru: string;
  masrafCesidi: string;
  dosyaNo: string;
  iadeVar: boolean;
  tutar: number;
};

export type TalepGirdisi = {
  musteriId: string;
  talepTarihi: string; // YYYY-MM-DD
  karsiTaraf: string;
  konu: string;
  hesapMetni: string;
  istenenKisi?: string; // müvekkil adına ilgilenen, paranın istendiği kişi
  isteyenId?: string; // talebi yapan büro kullanıcısı
  kalemler: TalepKalemiGirdisi[];
};

export const DURUM_ADLARI: Record<string, string> = {
  TASLAK: "Taslak",
  GONDERILDI: "Müvekkile gönderildi",
  GELDI: "Geldi",
  IPTAL: "İptal",
};

export const YOL_SECENEKLERI = ["WhatsApp", "E-posta", "Elden", "Telefon", "Diğer"] as const;

export const KALEM_ONERILERI = {
  dosyaTuru: ["İcra takibi", "Karşılıksız çek davası", "İhtiyati haciz", "İhtiyati haciz D.İş", "Dava", "Diğer"],
  masrafCesidi: ["Dosya açılış", "Teminat", "Hukuki yardım ücreti", "Tebligat", "İşlem masrafı", "Vekalet ücreti"],
} as const;

export const talepNo = (no: number, tarih: Date | string) => {
  const yil = typeof tarih === "string" ? tarih.slice(0, 4) : String(tarih.getFullYear());
  return `ÖT-${yil}-${String(no).padStart(3, "0")}`;
};

export const tlYaz = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const tarihYaz = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split("-").reverse().join(".") : "");

export const toplamHesapla = (k: { tutar: number }[]) => Math.round(k.reduce((t, x) => t + (Number.isFinite(x.tutar) ? x.tutar : 0), 0) * 100) / 100;

// Müvekkile gönderilecek metin (WhatsApp / e-posta gövdesi). Excel'deki formun metin karşılığı.
export function talepMetni(t: { konu: string; kalemler: TalepKalemiGirdisi[]; hesapMetni: string }): string {
  const satirlar = t.kalemler.map((k) => `• ${k.dosyaTuru} – ${k.masrafCesidi}: ${tlYaz(k.tutar)} ₺${k.iadeVar ? " (iade edilir)" : ""}`);
  return [
    "Sayın müvekkilimiz,",
    `${t.konu ? `${t.konu} için ` : ""}aşağıdaki masraf kalemleri konusunda yardımlarınızı rica ederiz.`,
    "",
    ...satirlar,
    "",
    `YEKÜN: ${tlYaz(toplamHesapla(t.kalemler))} ₺`,
    "",
    t.hesapMetni,
    t.konu ? `Açıklama: "${t.konu}"` : "",
    "",
    "Saygılarımızla.",
  ]
    .filter((x, i, a) => !(x === "" && a[i - 1] === ""))
    .join("\n");
}
