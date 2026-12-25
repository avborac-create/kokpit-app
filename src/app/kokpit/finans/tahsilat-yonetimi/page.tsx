import Link from "next/link";
import { redirect } from "next/navigation";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { prisma } from "@/core/db/prisma";
import { aktifHesaplar } from "@/core/hesap/hesaplar";
import { dosyaSecenekleriGetir } from "@/modules/avukat/lib/dosya-secenekleri";
import { onerileriHesapla } from "@/modules/tahsilat/lib/veri";
import { TahsilatEkrani, type Satir } from "./tahsilat-ekrani";
import { Yuklemeler } from "./yukleme";

export const dynamic = "force-dynamic";

const GUN_MS = 86400000;
const gunMetni = (t: Date) => t.toISOString().slice(0, 10);

export default async function TahsilatYonetimiSayfasi({ searchParams }: { searchParams: Promise<{ ay?: string }> }) {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const yetkili = await ekonomiDuzenleyebilirMi();
  const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const { ay: ayHam } = await searchParams;
  const ay = /^20\d{2}-(0[1-9]|1[0-2])$/.test(ayHam ?? "") ? ayHam! : bugun.slice(0, 7);
  const ayBasi = new Date(`${ay}-01T00:00:00Z`);
  const aySonu = new Date(Date.UTC(ayBasi.getUTCFullYear(), ayBasi.getUTCMonth() + 1, 1));

  // Karar bekleyenler ve Objekt bekleyenler aydan bağımsız hep görünür; sonuçlananlar seçili aya göre listelenir.
  const [satirlar, hesaplar, dosyalar, yuklemeler] = await Promise.all([
    prisma.bankaSatiri.findMany({
      where: { OR: [{ durum: "TASLAK" }, { objekt: "BEKLIYOR" }, { tarih: { gte: ayBasi, lt: aySonu } }] },
      orderBy: [{ tarih: "desc" }, { saat: "desc" }, { olusturmaTarihi: "desc" }],
    }),
    aktifHesaplar(),
    dosyaSecenekleriGetir(),
    prisma.bankaYuklemesi.findMany({ orderBy: { olusturmaTarihi: "desc" }, take: 60 }),
  ]);
  const taslaklar = satirlar.filter((s) => s.durum === "TASLAK");
  const dosyaIdleri = [...new Set(satirlar.map((s) => s.dosyaId).filter((x): x is string => !!x))];
  const [oneriler, islenenDosyalar, odemeler] = await Promise.all([
    onerileriHesapla(taslaklar),
    prisma.davaDosyasi.findMany({ where: { id: { in: dosyaIdleri } }, select: { id: true, muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } } } }),
    prisma.gelenOdemeKaydi.findMany({ where: { id: { in: satirlar.map((s) => s.gelenOdemeId).filter((x): x is string => !!x) } }, select: { id: true, musteriId: true, tutar: true } }),
  ]);
  const musteriler = new Map(
    (await prisma.musteri.findMany({ where: { id: { in: odemeler.map((o) => o.musteriId).filter((x): x is string => !!x) } }, select: { id: true, adSoyadUnvan: true } })).map((m) => [m.id, m.adSoyadUnvan]),
  );
  const odeme = new Map(odemeler.map((o) => [o.id, o]));
  const dosyaMuvekkili = new Map(islenenDosyalar.map((d) => [d.id, d.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ")]));
  const hesapAdi = new Map(hesaplar.map((h) => [h.id, h.ad]));

  const liste: Satir[] = satirlar.map((s) => {
    const o = s.gelenOdemeId ? odeme.get(s.gelenOdemeId) : undefined;
    return {
      id: s.id,
      tarih: gunMetni(s.tarih),
      saat: s.saat,
      tutar: Number(s.tutar),
      gonderen: s.gonderen,
      aciklama: s.aciklama,
      hesap: hesapAdi.get(s.hesapId) ?? "Kapalı hesap",
      tur: s.tur,
      durum: s.durum as Satir["durum"],
      dosyaId: s.dosyaId,
      muvekkil: (o?.musteriId && musteriler.get(o.musteriId)) || (s.dosyaId ? (dosyaMuvekkili.get(s.dosyaId) ?? null) : null),
      objekt: s.objekt as Satir["objekt"],
      elleMi: !s.yuklemeId,
      mevcutKayitMi: !!s.mevcutKayit,
      gecmis: Array.isArray(s.gecmis) ? (s.gecmis as Satir["gecmis"]) : [],
      bekledigiGun: Math.max(0, Math.round((Date.parse(bugun) - s.tarih.getTime()) / GUN_MS)),
      oneri: oneriler.get(s.id) ?? null,
      seciliAyda: s.tarih >= ayBasi && s.tarih < aySonu,
    };
  });

  // Banka listesinde hiç görünmeyen iş günleri: ilk yüklemeden düne kadar, son 30 gün.
  const aktif = yuklemeler.filter((y) => y.durum === "AKTIF" && y.ilkTarih && y.sonTarih);
  const eksikGunler: string[] = [];
  if (aktif.length > 0) {
    const ilk = Math.max(Math.min(...aktif.map((y) => y.ilkTarih!.getTime())), Date.parse(bugun) - 30 * GUN_MS);
    for (let t = ilk; t < Date.parse(bugun); t += GUN_MS) {
      const g = new Date(t).getUTCDay();
      if (g !== 0 && g !== 6 && !aktif.some((y) => y.ilkTarih!.getTime() <= t && y.sonTarih!.getTime() >= t)) eksikGunler.push(gunMetni(new Date(t)));
    }
  }

  return (
    <div className="mx-auto max-w-6xl pt-3">
      <Link href="/kokpit/finans" className="text-xs text-white/50 hover:underline">
        ← Finans
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-white">Tahsilat Yönetimi</h1>
      {!yetkili && <p className="glass mb-4 rounded-2xl p-3 text-sm text-[#f2b04c]">Bu ekranı görebilirsiniz; yükleme ve işleme yalnız finans yetkilisi ve yöneticiye açık.</p>}
      <TahsilatEkrani satirlar={liste} dosyalar={dosyalar} hesaplar={hesaplar} yetkili={yetkili} ay={ay} buAy={bugun.slice(0, 7)} eksikGunler={eksikGunler} />
      <Yuklemeler
        yetkili={yetkili}
        yuklemeler={yuklemeler.slice(0, 20).map((y) => ({
          id: y.id,
          dosyaAdi: y.dosyaAdi,
          hesap: hesapAdi.get(y.hesapId) ?? "Kapalı hesap",
          satirSayisi: y.satirSayisi,
          tekrarSayisi: y.tekrarSayisi,
          ilkTarih: y.ilkTarih ? gunMetni(y.ilkTarih) : null,
          sonTarih: y.sonTarih ? gunMetni(y.sonTarih) : null,
          kullaniciAdi: y.kullaniciAdi,
          tarih: y.olusturmaTarihi.toISOString(),
          geriAlan: y.durum === "GERI_ALINDI" ? (y.geriAlan ?? "?") : null,
        }))}
      />
    </div>
  );
}
