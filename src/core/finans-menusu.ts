// Finans açılır menüsü (kullanıcı kararı, 26 Ara 2026). Diğer finans ekranları silinmedi; Finans sayfasında
// "Diğer finans ekranları" altında durur. Yeni ekranı menüye almak için buraya satır eklemek yeterlidir.
// yalnizYonetici: sayfanın kendisi de yöneticiden başkasını almaz; menüde boşuna görünmesin.
export const FINANS_MENUSU: { ad: string; yol: string; aciklama: string; aktif: boolean; yalnizYonetici?: boolean }[] = [
  { ad: "Tahsilat Tablosu", yol: "/kokpit/finans/tahsilat-yonetimi/tablo", aciklama: "Büroya gelen bütün paralar: banka ve nakit", aktif: true },
  { ad: "Sigorta Tahsilat Tablosu", yol: "/kokpit/finans/tahsilat-yonetimi/sigorta", aciklama: "Sigorta tahsilatları", aktif: true },
  { ad: "Nakit Kasa", yol: "/kokpit/finans/kasa", aciklama: "Gelen, giden ve kalan nakit; personele verilenler", aktif: true, yalnizYonetici: true },
  { ad: "Müvekkil Nakit Akışı", yol: "/kokpit/finans/muvekkil-nakit-akisi", aciklama: "Hangi müvekkilden ne kadar geldi", aktif: true },
  { ad: "Büro Gideri", yol: "/kokpit/finans/buro-giderleri", aciklama: "Büronun kendi harcamaları", aktif: true, yalnizYonetici: true },
];
