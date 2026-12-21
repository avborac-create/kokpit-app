import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { menuDuzeniniGetir } from "@/core/menu/queries";
import { kullaniciModulIzinleri } from "@/core/auth/modul-izni";
import { silebilirMi } from "@/core/auth/yetki";
import { beklenenIsSayisi } from "./isler/sorgu";
import { MODUL_KAYIT_DEFTERI } from "@/core/modul-kayit-defteri";
import { AltSekmeler, type AltSekme } from "./alt-sekmeler";

// Alt sekmelerin gorunurlugu sol menuyle ayni kuralla belirlenir (rol, buro rolu, gizli menu, ek izin).
export async function AltSekmelerVerisi() {
  const [kullanici, menuDuzeni] = await Promise.all([mevcutKullanici(), menuDuzeniniGetir()]);
  const ekIzinler = kullanici && !silebilirMi(kullanici.rol) ? await kullaniciModulIzinleri(kullanici.kullaniciId) : [];
  const gizli = new Set(menuDuzeni.filter((o) => o.gizliMi).map((o) => o.anahtar));
  const harita = new Map(MODUL_KAYIT_DEFTERI.map((m) => [m.anahtar, m]));
  const gorunur = (anahtar: string) => {
    const m = harita.get(anahtar);
    if (!m || !m.aktif || gizli.has(anahtar)) return false;
    if (m.rolGorebilir && !(kullanici && m.rolGorebilir.includes(kullanici.rol)) && !ekIzinler.includes(anahtar)) return false;
    if (m.buroRolGorebilir && !(kullanici?.buroRolu && m.buroRolGorebilir.includes(kullanici.buroRolu))) return false;
    return true;
  };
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
