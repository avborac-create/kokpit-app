import { redirect } from "next/navigation";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { gunMetni, tarihMetni, trTarih, turAdi, type Iz } from "@/modules/personel-izin/lib/hesap";
import { Bordrolar } from "@/modules/personel-izin/components/bordrolar";
import { bakiyeleriGetir, durusmaCakismalari } from "@/modules/personel-izin/lib/veri";
import { BakiyeTablosu, TalepFormu, TalepKarti, type TalepKaydi } from "@/modules/personel-izin/components/izin-arayuz";

export const dynamic = "force-dynamic";

export default async function PersonelIzinSayfasi() {
  const k = await mevcutKullanici();
  if (!k) redirect("/giris");
  const yonetici = k.rol === "YONETICI";

  const kisiler = await prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true, unvan: true }, orderBy: { adSoyad: "asc" } });
  const ad = new Map(kisiler.map((x) => [x.id, x.adSoyad]));
  const kayitlar = await prisma.izinTalebi.findMany({
    where: yonetici ? {} : { kullaniciId: k.kullaniciId },
    orderBy: { baslangic: "desc" },
    take: 300,
    select: { id: true, kullaniciId: true, tur: true, baslangic: true, bitis: true, gunSayisi: true, yarimGun: true, gerekce: true, vekilId: true, durum: true, kararNotu: true, belgeAd: true, gecmis: true },
  });
  const bugunStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const cakismalar = await durusmaCakismalari(
    kayitlar
      .filter((t) => (t.durum === "BEKLIYOR" || t.durum === "ONAYLANDI") && tarihMetni(t.bitis) >= bugunStr)
      .map((t) => ({ anahtar: t.id, kullaniciId: t.kullaniciId, baslangic: tarihMetni(t.baslangic), bitis: tarihMetni(t.bitis) })),
  );
  const talepler: TalepKaydi[] = kayitlar.map((t) => ({
    id: t.id,
    kullaniciId: t.kullaniciId,
    personel: ad.get(t.kullaniciId) ?? "—",
    tur: t.tur,
    baslangic: tarihMetni(t.baslangic),
    bitis: tarihMetni(t.bitis),
    gunSayisi: Number(t.gunSayisi),
    yarimGun: t.yarimGun,
    gerekce: t.gerekce,
    vekil: t.vekilId ? ad.get(t.vekilId) ?? null : null,
    durum: t.durum,
    kararNotu: t.kararNotu,
    belgeVar: !!t.belgeAd,
    belgeAd: t.belgeAd,
    gecmis: (Array.isArray(t.gecmis) ? t.gecmis : []) as Iz[],
    cakisma: cakismalar.get(t.id) ?? [],
  }));

  const bakiyeler = await bakiyeleriGetir(yonetici ? kisiler.map((x) => x.id) : [k.kullaniciId]);
  const benim = bakiyeler.get(k.kullaniciId);
  const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

  const bekleyenler = talepler.filter((t) => t.durum === "BEKLIYOR");
  const izinde = talepler.filter((t) => t.durum === "ONAYLANDI" && t.bitis >= bugun).sort((a, b) => a.baslangic.localeCompare(b.baslangic));
  const digerleri = talepler.filter((t) => !(yonetici && t.durum === "BEKLIYOR"));

  const duzeltmeler = yonetici ? await prisma.izinHakDuzeltmesi.findMany({ where: { iptalEdildi: false }, orderBy: { olusturmaTarihi: "desc" }, select: { id: true, kullaniciId: true, gun: true, aciklama: true } }) : [];

  // Dosya icerigi listeye alinmaz; yalniz tiklaninca indirilir.
  const bordrolar = yonetici ? await prisma.bordro.findMany({ orderBy: [{ donem: "desc" }, { olusturmaTarihi: "desc" }], select: { id: true, donem: true, dosyaAd: true, kaldirildi: true, gecmis: true } }) : [];

  return (
    <div className="pt-3">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Personel izin</h1>
      <p className="mb-4 mt-1 text-sm text-white/55">İzin talebi, onay, bakiye ve imzalı form takibi. Form büro logosuyla A4 olarak açılır; imzalanan belge buraya yüklenir.</p>

      {benim && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Yıllık izin hakkı", benim.kazanilan + benim.duzeltme],
            ["Kullanılan", benim.kullanilan],
            ["Onay bekleyen", benim.bekleyen],
            ["Kalan", benim.kalan - benim.bekleyen],
          ].map(([e, n]) => (
            <div key={String(e)} className="glass rounded-xl p-3">
              <p className="text-2xl font-semibold text-white">{gunMetni(Number(n))}<span className="ml-1 text-xs font-normal text-white/40">gün</span></p>
              <p className="text-xs text-white/55">{e}</p>
            </div>
          ))}
          {!benim.iseGiris && <p className="col-span-full text-xs text-amber-300">İşe giriş tarihiniz kayıtlı değil; yıllık izin hakkınız otomatik hesaplanamıyor. Yöneticiye bildirin.</p>}
        </div>
      )}

      <TalepFormu kisiler={kisiler.map((x) => ({ id: x.id, ad: x.adSoyad }))} benimId={k.kullaniciId} yonetici={yonetici} kalan={benim ? benim.kalan - benim.bekleyen : 0} />

      {yonetici && bekleyenler.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-2 text-sm font-medium text-white/70">Onay bekleyenler <span className="text-white/35">{bekleyenler.length}</span></h2>
          <div className="flex flex-col gap-2">
            {bekleyenler.map((t) => <TalepKarti key={t.id} t={t} yonetici={yonetici} benimId={k.kullaniciId} />)}
          </div>
        </section>
      )}

      {izinde.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-2 text-sm font-medium text-white/70">Kimler ne zaman izinde</h2>
          <div className="glass rounded-xl p-3 text-xs text-white/75">
            {izinde.slice(0, 15).map((t) => (
              <p key={t.id} className="py-0.5">
                <b className="text-white">{t.personel}</b> — {turAdi(t.tur)}, {trTarih(t.baslangic)}{t.baslangic !== t.bitis ? ` – ${trTarih(t.bitis)}` : ""}
                {t.vekil ? <span className="text-white/45"> · yerine: {t.vekil}</span> : null}
              </p>
            ))}
          </div>
        </section>
      )}

      {yonetici && (
        <BakiyeTablosu
          satirlar={kisiler.map((p) => {
            const b = bakiyeler.get(p.id);
            return {
              id: p.id,
              ad: p.adSoyad,
              unvan: p.unvan,
              iseGiris: b?.iseGiris ?? null,
              kazanilan: b?.kazanilan ?? 0,
              duzeltme: b?.duzeltme ?? 0,
              kullanilan: b?.kullanilan ?? 0,
              bekleyen: b?.bekleyen ?? 0,
              kalan: (b?.kalan ?? 0) - (b?.bekleyen ?? 0),
              duzeltmeler: duzeltmeler.filter((d) => d.kullaniciId === p.id).map((d) => ({ id: d.id, gun: Number(d.gun), aciklama: d.aciklama })),
            };
          })}
        />
      )}

      {yonetici && <Bordrolar kayitlar={bordrolar.map((b) => ({ ...b, gecmis: (Array.isArray(b.gecmis) ? b.gecmis : []) as Iz[] }))} />}

      <section>
        <h2 className="mb-2 text-sm font-medium text-white/70">{yonetici ? "Tüm izin kayıtları" : "İzin kayıtlarım"} <span className="text-white/35">{digerleri.length}</span></h2>
        <div className="flex flex-col gap-2">
          {digerleri.length === 0 && <p className="text-sm text-white/45">Henüz izin kaydı yok.</p>}
          {digerleri.map((t) => <TalepKarti key={t.id} t={t} yonetici={yonetici} benimId={k.kullaniciId} />)}
        </div>
      </section>
    </div>
  );
}
