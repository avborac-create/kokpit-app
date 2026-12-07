import Link from "next/link";
import type { KapsamOzeti } from "@/modules/dava-dosyasi/lib/cari-sistem";

// GENEL HESAP ÖZETİ — temel ilke: GELEN PARALAR − BORÇLANDIRICI İŞLEMLER = KALAN.
// Gelen paralar: müvekkilden gelen toplam tutar (hangi hesaba mahsup yapıldığı önemsiz).
// Borçlandırıcı işlemler: müvekkili borçlandıran kalemler (akdi vekalet, harcama/masraf vb.).
// Virman yalnız dağıtım kaydıdır; toplamı değiştirmez, bu yüzden burada ayrıca gösterilmez.
// İşaret: EKSİ (−) = müvekkil bize borçlu, ARTI (+) = müvekkil bizden alacaklı / bizde duran parası var.
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const yuvarla = (b: number) => Math.round(b * 100) / 100 + 0;
const isaretli = (b: number) => (b > 0.001 ? "+" : "") + tl.format(b);
const renk = (b: number) => (b < -0.001 ? "text-[#ff7a70]" : b > 0.001 ? "text-[#32d74b]" : "text-white/50");
const cumle = (b: number) =>
  b < -0.001 ? `Müvekkil bize ${tl.format(-b)} borçlu` : b > 0.001 ? `Müvekkil bizden ${tl.format(b)} alacaklı` : "Hesap kapalı: borç da alacak da yok";

export function GenelHesapOzeti({
  ozet,
  hrefYaz,
  amaclar = [],
}: {
  amaclar?: { id: string; hesapId: string; tutar: number; aciklama: string | null; tahsil: number }[];
  ozet: KapsamOzeti;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
}) {
  // Borçlandırıcı hesaplar (1xx, para hesabı ve tutulan hesaplar hariç): Akdi vekalet, harcama vb.
  const borcHesaplari = ozet.hesaplar.filter(
    (h) => h.no < 200 && !h.paraHesabiMi && !h.tutulanHesapMi && (h.borc !== 0 || h.alacak !== 0 || /akdi vekalet|harcama|avans/i.test(h.ad)),
  );
  const paraSatiri = ozet.hesaplar.find((h) => h.paraHesabiMi && h.no < 200);
  const gelen = yuvarla(paraSatiri?.alacak ?? 0);
  // Avans borçlandırıcı hesap değildir: oradan çıkan para borç sayılmaz (kalan hesabına yine katılır).
  const borclananlar = borcHesaplari.filter((h) => !/avans/i.test(h.ad));
  const borclandirilan = yuvarla(borclananlar.reduce((t, h) => t + h.borc, 0));
  // Gerçek kalan mevcut formülle (para bakiyesi + hesap bakiyeleri) hesaplanır; tüm ekranlarla aynı rakamı verir.
  const toplam = yuvarla(borcHesaplari.reduce((t, h) => t - h.bakiye, 0) + ozet.paraBakiyesi);
  // Gelen − borçlandırılan ile gerçek kalan arasındaki fark (ör. dosyalar arası aktarım, müvekkile iade): açıkça gösterilir.
  // Vezneye/adliyeye yatırılan para borç değildir ama eldeki paradan düşer: ayrı satır.
  const veznede = yuvarla(ozet.hesaplar.filter((h) => h.no >= 300 && h.tutulanHesapMi).reduce((t, h) => t + h.bakiye, 0));
  const diger = yuvarla(toplam - (gelen - borclandirilan - veznede));

  return (
    <section
      aria-label="Genel hesap özeti"
      className={`mb-5 rounded-2xl border p-4 ${
        toplam < -0.001 ? "border-[#ff7a70]/40 bg-[#ff7a70]/[0.06]" : toplam > 0.001 ? "border-[#32d74b]/40 bg-[#32d74b]/[0.06]" : "border-white/10 bg-white/[0.03]"
      }`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Genel hesap özeti</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums md:text-2xl ${renk(toplam)}`}>{isaretli(toplam)}</p>
      <p className="text-sm text-white/75">{cumle(toplam)}</p>

      <div className="mt-3 grid gap-y-1.5 text-xs md:text-sm">
        <p className="flex justify-between gap-3 border-b border-white/10 pb-1.5">
          <span className="font-medium text-white">
            Gelen paralar{" "}
            {paraSatiri && (
              <Link href={hrefYaz({ alt: String(paraSatiri.no) })} className="ml-1 text-[11px] font-normal text-[#6db8ff] hover:underline">
                {paraSatiri.no} - {paraSatiri.ad} →
              </Link>
            )}
          </span>
          <span className="tabular-nums font-medium text-[#32d74b]">{isaretli(gelen)}</span>
        </p>

        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-white/45">Borçlandırıcı işlemler</p>
        {borclandirilan === 0 && <p className="text-white/45">Henüz borçlandırma kaydı yok.</p>}
        {borclananlar.filter((h) => h.borc > 0.001).map((h) => {
          // Dökümü olan hesap: başlıkta tutar yok, hareketler ağaç çizgisiyle hesaba bağlı (tek hareket olsa bile).
          // Dökümü olmayan (ya da toplamı tutmayan) hesap tek satırda toplamıyla yazar.
          const kalemler = amaclar.filter((a) => a.hesapId === h.hesapId);
          const dokumTam = kalemler.length > 0 && Math.abs(kalemler.reduce((t, a) => t + a.tutar, 0) - h.borc) < 0.01;
          const href = hrefYaz({ alt: String(h.no) });
          const baslik = (
            <Link href={href} className="flex justify-between gap-3 text-white/85 hover:text-white">
              <span>
                {h.no} · {h.ad}
              </span>
              {!dokumTam && <span className="whitespace-nowrap tabular-nums text-[#ff7a70]">−{tl.format(h.borc)}</span>}
            </Link>
          );
          if (!dokumTam) return <div key={h.hesapId}>{baslik}</div>;
          return (
            <div key={h.hesapId}>
              {baslik}
              <ul className="ml-2">
                {kalemler.map((a, i) => {
                  const ham = (a.aciklama ?? "").replace(/^akd[iİ]\s+vekalet\s*[—–:-]*\s*/i, "").replace(" (anlaşma)", "").trim();
                  const konu = ham ? ham.charAt(0).toLocaleUpperCase("tr-TR") + ham.slice(1) : "Ne için olduğu yazılmamış · ekle";
                  const kalan = yuvarla(a.tutar - a.tahsil);
                  return (
                    <li key={a.id} className="relative pl-5">
                      <span aria-hidden className={`absolute left-0 border-l border-white/35 ${i === kalemler.length - 1 ? "-top-1.5 h-[calc(50%+0.375rem)]" : "-top-1.5 bottom-0"}`} />
                      <span aria-hidden className="absolute left-0 top-1/2 w-3.5 border-t border-white/35" />
                      <Link href={href} title="Düzeltmek için hesabı aç" className="flex justify-between gap-3 py-1 text-white/85 hover:text-white">
                        <span>
                          {konu}{" "}
                          {kalan <= 0 ? (
                            <span className="text-xs text-[#32d74b]">· tahsil edildi</span>
                          ) : (
                            <span className="text-xs text-[#ffb340]">· {a.tahsil > 0 ? `${tl.format(kalan)} bekliyor` : "bekliyor"}</span>
                          )}
                        </span>
                        <span className="whitespace-nowrap tabular-nums text-[#ff7a70]">−{tl.format(a.tutar)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <p className="flex justify-between gap-3 border-t border-white/10 pt-1.5 font-medium text-white">
          <span>Toplam borçlandırılan</span>
          <span className="tabular-nums text-[#ff7a70]">{borclandirilan ? `−${tl.format(borclandirilan)}` : tl.format(0)}</span>
        </p>

        {Math.abs(veznede) > 0.001 && (
          <p className="flex justify-between gap-3 text-white/85">
            <span>Veznede / adliyede bakiye</span>
            <span className="tabular-nums text-[#ffb340]">{tl.format(veznede)}</span>
          </p>
        )}
        {Math.abs(diger) > 0.001 && (
          <p className="flex justify-between gap-3 text-white/60">
            <span>Diğer hareketler (dosyalar arası aktarım, iade vb.)</span>
            <span className={`tabular-nums ${renk(diger)}`}>{isaretli(diger)}</span>
          </p>
        )}
        <p className="flex justify-between gap-3 border-t-2 border-white/20 pt-1.5 text-sm font-semibold text-white">
          <span>KALAN</span>
          <span className={`tabular-nums ${renk(toplam)}`}>{isaretli(toplam)}</span>
        </p>
      </div>

      {ozet.iadeBekleyen !== 0 && (
        <p className="mt-2 text-xs text-white/50">
          Toplama girmeyen: müvekkile iade edilecek <b className="font-medium text-[#32d74b]">{tl.format(ozet.iadeBekleyen)}</b>
        </p>
      )}
      {/* Kalanın nerede durduğu: avansta bekleyen para ve hâlâ açık borçlar. */}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">
        {borcHesaplari
          .filter((h) => Math.abs(h.bakiye) > 0.001)
          .map((h) => (
            <span key={h.hesapId}>
              {h.ad} {h.bakiye > 0 ? "açık borç" : "· bakiye"}: <b className={`tabular-nums ${renk(-h.bakiye)}`}>{tl.format(Math.abs(h.bakiye))}</b>
            </span>
          ))}
      </div>
    </section>
  );
}
