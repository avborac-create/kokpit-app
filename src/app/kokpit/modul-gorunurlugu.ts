import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { menuDuzeniniGetir } from "@/core/menu/queries";
import { kullaniciModulIzinleri } from "@/core/auth/modul-izni";
import { silebilirMi } from "@/core/auth/yetki";
import { MODUL_KAYIT_DEFTERI } from "@/core/modul-kayit-defteri";

// Sol menuyle ayni gorunurluk kurali (rol, buro rolu, gizli menu, ek izin).
export async function modulGorunurlugu() {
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
  return { kullanici, gorunur };
}
