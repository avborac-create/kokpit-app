import { beklenenIsSayisi } from "./isler/sorgu";
import { AltSekmeler, type AltSekme } from "./alt-sekmeler";
import { modulGorunurlugu } from "./modul-gorunurlugu";

// Alt sekmelerin gorunurlugu sol menuyle ayni kuralla belirlenir (rol, buro rolu, gizli menu, ek izin).
export async function AltSekmelerVerisi() {
  const { kullanici, gorunur } = await modulGorunurlugu();
  // Sizi bekleyen gorev varsa Gorevler sekmesinde mavi nokta (Claude uygulamasindaki gibi).
  const bekleyenGorev = kullanici ? await beklenenIsSayisi(kullanici.kullaniciId) : 0;
  const sekmeler: AltSekme[] = [];
  if (gorunur("dava-dosyalari") || gorunur("cmk-dosyalari")) sekmeler.push({ anahtar: "canta", ad: "Çantam", yol: "/kokpit/canta" });
  if (gorunur("dava-dosyalari")) sekmeler.push({ anahtar: "dosyalar", ad: "Dosyalar", yol: "/kokpit/dava-dosyalari" });
  else if (gorunur("cmk-dosyalari")) sekmeler.push({ anahtar: "dosyalar", ad: "Dosyalar", yol: "/kokpit/cmk-dosyalari" });
  if (gorunur("isler")) sekmeler.push({ anahtar: "gorevler", ad: "Görevler", yol: "/kokpit/isler", nokta: bekleyenGorev > 0 });
  if (gorunur("buro-takvimi")) sekmeler.push({ anahtar: "takvim", ad: "Büro Takvimi", yol: "/kokpit/takvim" });
  return <AltSekmeler sekmeler={sekmeler} />;
}
