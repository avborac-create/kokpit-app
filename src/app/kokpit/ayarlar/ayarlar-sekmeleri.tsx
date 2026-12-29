"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { KullaniciRolu } from "@prisma/client";

// 26 Ara 2026 (kullanıcı kararı): Menü Düzeni ve Sütun Düzeni hiç kullanılmadığı için
// sekmelerden gizlendi. Sayfalar, kod ve veri silinmedi; geri açmak için gizli: false yapın.
const SEKMELER = [
  { yol: "/kokpit/ayarlar/kullanicilar", ad: "Kullanıcılar", gizli: false },
  { yol: "/kokpit/ayarlar/secenekler", ad: "Seçenek Listeleri", gizli: false },
  { yol: "/kokpit/ayarlar/menu", ad: "Menü Düzeni", gizli: true },
  { yol: "/kokpit/ayarlar/form-duzeni", ad: "Form Düzeni", gizli: false },
  { yol: "/kokpit/ayarlar/sutun-duzeni", ad: "Sütun Düzeni", gizli: true },
  { yol: "/kokpit/ayarlar/telefon-erisimleri", ad: "Telefon Erişimleri", gizli: false },
].filter((s) => !s.gizli);

// Geliştirme Kutusu, normal kullanıcının sol menüsünden kaldırıldı (bkz.
// ARCHITECTURE.md) - artık yalnızca sistem yöneticisi (YONETICI) rolüne
// Ayarlar sekmelerinden görünür. Sayfanın kendisi (gelistirme-kutusu/
// page.tsx) hâlâ /kokpit/gelistirme-kutusu adresinde durur ve kendi rota
// seviyesindeki yetki kontrolünü ayrıca yapar - bu sekme sadece bir
// kısayoldur, yetkisiz erişimi TEK BAŞINA engellemez.
export function AyarlarSekmeleri({
  kullaniciRol,
  children,
}: {
  kullaniciRol?: KullaniciRolu;
  children: React.ReactNode;
}) {
  const yol = usePathname();
  const sekmeler =
    kullaniciRol === "YONETICI"
      ? [...SEKMELER, { yol: "/kokpit/gelistirme-kutusu", ad: "Geliştirme Kutusu" }]
      : SEKMELER;

  return (
    <div className="pt-3">
      <div className="mb-6 flex gap-2 overflow-x-auto whitespace-nowrap border-b border-white/10">
        {sekmeler.map((sekme) => (
          <Link
            key={sekme.yol}
            href={sekme.yol}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              yol.startsWith(sekme.yol)
                ? "border-[var(--accent)] text-white"
                : "border-transparent text-white/45 hover:text-white/70"
            }`}
          >
            {sekme.ad}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}
