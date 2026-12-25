type KokpitNoGirdisi = {
  kayitNo: number;
  altSiraNo?: number | null;
  anaDosya?: { kayitNo: number } | null;
};

function doldur(no: number) {
  return `KN-${no}`;
}

// Her dosya yalniz kendi sayisini gosterir: "KN-38". Dosya Kumesi sistemine gecildigi icin
// alt dosya harfi ("KN-38A") ekranda artik kullanilmaz; alt dosyanin kendi kayitNo'su zaten
// DB'de tutuluyordu, veriye dokunulmadi. Eski "KN-38A" yazimi aramada hala bulunur (bkz. queries.ts),
// ve eskiKokpitNo() ile gerekirse ikincil bilgi olarak gosterilebilir.
export function altHarf(sira: number): string {
  return sira >= 1 && sira <= 26 ? String.fromCharCode(64 + sira) : `/${sira}`;
}

export function kokpitNoGoster(dosya: KokpitNoGirdisi): string {
  return doldur(dosya.kayitNo);
}

// Eski ana/alt duzenindeki yazim ("KN-38A"); alt dosya degilse null.
export function eskiKokpitNo(dosya: KokpitNoGirdisi): string | null {
  return dosya.anaDosya && dosya.altSiraNo ? `${doldur(dosya.anaDosya.kayitNo)}${altHarf(dosya.altSiraNo)}` : null;
}

export function kayitNoGoster(kayitNo: number): string {
  return doldur(kayitNo);
}

// Buro numarasi ekranlarda "BN-8655" olarak gosterilir (OBJEKT BÜRO NO). DB'de
// ve formda ham deger (8655) tutulur; "YOK" gibi sayisal olmayan degerler
// oneksiz birakilir.
export function buroNoGoster(buroNo: string | null | undefined): string {
  // "YOK" (büro numarası yok) boş değerle aynı görünür: çizgi.
  if (!buroNo || buroNo.trim().toLocaleUpperCase("tr-TR") === "YOK") return "—";
  return /^\d/.test(buroNo) ? `BN-${buroNo}` : buroNo;
}

// Finans/secim ekranlarinda bir dosyayi kisaca anan etiket: buro no varsa
// "BN-8655", yoksa Kokpit No ("KN-19" ya da alt dosya icin "KN-19/1").
export function dosyaKisaNo(dosya: KokpitNoGirdisi & { buroNo?: string | null }): string {
  return dosya.buroNo ? buroNoGoster(dosya.buroNo) : kokpitNoGoster(dosya);
}
