import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { Dugme } from "@/core/ui/button";
import { DURUM_ADLARI, talepNo, tlYaz, toplamHesapla } from "@/modules/odeme-talebi/lib/ortak";
import { OdemeIstePaneli, type PanelSatiri } from "./panel";

export const dynamic = "force-dynamic";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const gunFarki = (d: Date) => Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));

// Müvekkilden ödeme iste paneli: tüm müvekkiller, "istendi / geldi" rozetleri ve filtre tek ekranda.
export default async function OdemeIstePaneliSayfasi() {
  if (!(await mevcutKullanici())) return null;
  const [musteriler, kayitlar] = await Promise.all([
    prisma.musteri.findMany({ select: { id: true, adSoyadUnvan: true, telefon: true, eposta: true }, orderBy: { adSoyadUnvan: "asc" }, take: 3000 }),
    prisma.hesapOzetiKaydi.findMany({
      where: { OR: [{ sonuc: null }, { sonuc: "GONDERILDI" }] },
      select: { musteriId: true, sonuc: true, toplam: true, yol: true, istenmeTarihi: true, sonucTarihi: true, geldiMi: true, geldiTarihi: true, bankaHesabi: true, olusturmaTarihi: true },
      orderBy: { olusturmaTarihi: "desc" },
    }),
  ]);
  const talepler = (
    await prisma.odemeTalebi.findMany({ orderBy: { olusturmaTarihi: "desc" }, take: 40, include: { musteri: { select: { adSoyadUnvan: true } }, kalemler: { select: { tutar: true } } } })
  ).map((t) => ({
    id: t.id,
    no: talepNo(t.no, t.talepTarihi),
    musteri: t.musteri.adSoyadUnvan,
    durum: t.durum,
    toplam: toplamHesapla(t.kalemler.map((k) => ({ tutar: Number(k.tutar) }))),
  }));
  const gruplar = new Map<string, typeof kayitlar>();
  for (const k of kayitlar) gruplar.set(k.musteriId, [...(gruplar.get(k.musteriId) ?? []), k]);

  const satirlar: PanelSatiri[] = musteriler.map((m) => {
    const gonderilen = (gruplar.get(m.id) ?? []).filter((k) => k.sonuc === "GONDERILDI");
    const acik = gonderilen.filter((k) => !k.geldiMi);
    const gosterilen = acik[0] ?? gonderilen[0] ?? null;
    const istenme = gosterilen ? (gosterilen.istenmeTarihi ?? gosterilen.sonucTarihi) : null;
    return {
      id: m.id,
      ad: m.adSoyadUnvan,
      telefonVar: !!m.telefon,
      epostaVar: !!m.eposta,
      istendi: !!gosterilen,
      geldi: !!gosterilen && gosterilen.geldiMi,
      banka: gosterilen?.bankaHesabi ?? null,
      istenmeTarihi: iso(istenme),
      yol: gosterilen?.yol ?? null,
      tutar: gosterilen?.toplam ?? 0,
      acikAdet: acik.length,
      acikToplam: Math.round(acik.reduce((t, k) => t + k.toplam, 0) * 100) / 100,
      bekleyenGun: acik[0] && istenme ? gunFarki(istenme) : null,
    };
  });

  return (
    <div className="max-w-5xl pt-3">
      <Link href="/kokpit/finans" className="text-sm text-[#6db8ff] hover:underline">‹ Finans / Muhasebe</Link>
      <div className="mb-1 mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-white">Müvekkilden Ödeme İste</h1>
        <Link href="/kokpit/odeme-talebi/yeni"><Dugme>＋ Ödeme Talebi Oluştur</Dugme></Link>
      </div>
      <p className="mb-5 max-w-2xl text-sm text-white/50">
        Tüm müvekkiller tek listede. Rozetler: <b className="text-white/70">İstendi / İstenmedi</b> ve <b className="text-white/70">Geldi / Gelmedi</b>.
        Bir müvekkile tıklayıp formu hazırlayın; WhatsApp ya da Outlook ile gönderin.
      </p>
      <OdemeIstePaneli satirlar={satirlar} />
      {talepler.length > 0 && (
        <div className="glass mt-6 rounded-2xl p-4">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-white/65">Ödeme Talepleri (dosyadan bağımsız)</h2>
          <ul className="divide-y divide-white/10 text-sm">
            {talepler.map((t) => (
              <li key={t.id}>
                <Link href={`/kokpit/odeme-talebi/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 py-1.5 hover:text-white">
                  <span className="text-white/80">{t.no} · {t.musteri}</span>
                  <span className="text-white/55">{DURUM_ADLARI[t.durum]} · {tlYaz(t.toplam)} ₺</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
