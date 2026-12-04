import Link from "next/link";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { hesapDefteri, type Kapsam, type KapsamOzeti, type hesaplariGetir } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { aktifHesaplar } from "@/core/hesap/hesaplar";
import { borcEkleSonuclu, harcamayaCevirSonuclu, masrafEkleSonuclu, odemeEkleSonuclu, virmanYapSonuclu } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";
import { EvetDugmesi, HizliGiris, ParaCikisi } from "@/modules/dava-dosyasi/components/ekonomi/hikaye-dugmeleri";

// SADE DOSYA EKONOMİSİ (D + Apple), kullanıcının istediği sırayla:
//  1) Genel Özet (+ sıradaki iş)  2) Para Trafiği  3) Avans Hesabı  4) Borçlanan Hesaplar
//  5) Adliyede / veznede duran (yalnız hareket varsa).  Altta: neler oldu (cümlelerle).
// Temel kural: para geldiğinde borç yoksa mahsup yapılamaz; para avansta bekler (virman), borç doğunca avanstan mahsup edilir.
const tl = (n: number) => `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n)} TL`;
const yuvarla = (n: number) => Math.round(n * 100) / 100 + 0;
const gun = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
const buyuk = (s: string) => s.toLocaleUpperCase("tr-TR");

type Olay = { anahtar: string; tarih: Date; sira: number; cumle: string; not?: string; hesapNo: number };

export async function HikayeEkrani({
  kapsam,
  dosyaId,
  ozet,
  hesapNesneleri,
  hrefYaz,
}: {
  kapsam: Kapsam;
  dosyaId: string;
  ozet: KapsamOzeti;
  hesapNesneleri: Awaited<ReturnType<typeof hesaplariGetir>>;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
}) {
  const hesaplar = hesapNesneleri.filter((h) => h.aktifMi && h.grup === "MUVEKKIL");
  const para = hesaplar.find((h) => h.paraHesabiMi);
  const avans = hesaplar.find((h) => !h.paraHesabiMi && !h.tutulanHesapMi && /avans/i.test(h.ad));
  const vekalet = hesaplar.find((h) => /akdi vekalet/i.test(h.ad) && !h.masrafHesabiMi);
  const harcama = hesaplar.find((h) => h.masrafHesabiMi);
  const adliyeHesaplari = hesapNesneleri.filter((h) => h.aktifMi && h.grup === "ADLIYE" && h.tutulanHesapMi);
  const bakiye = (id?: string) => ozet.hesaplar.find((o) => o.hesapId === id)?.bakiye ?? 0;
  const hesapAdi = (etiket: string) => {
    const sade = etiket.replace(/^\d+\s*-\s*/, "").trim();
    return hesapNesneleri.find((h) => buyuk(h.ad) === buyuk(sade))?.ad ?? sade;
  };

  // 1) Ne oldu: her hesabın defteri okunur; aktarımlar yalnız paranın çıktığı taraftan bir kez yazılır.
  const defterler = await Promise.all([...hesaplar, ...adliyeHesaplari].map(async (h) => ({ h, satirlar: await hesapDefteri(kapsam, { ...h, no: h.no, ad: h.ad }) })));
  const olaylar: Olay[] = [];
  const yazilanAktarimlar = new Set<string>();
  const ekle = (h: (typeof hesaplar)[number], s: (typeof defterler)[number]["satirlar"][number], cumle: string, not?: string) =>
    olaylar.push({ anahtar: `${h.id}-${s.id}`, tarih: s.tarih, sira: (s.olusturma ?? s.tarih).getTime(), cumle, not, hesapNo: h.no });

  for (const { h, satirlar } of defterler) {
    for (const s of satirlar) {
      if (s.duzenle?.tip !== "virman" || s.borc <= 0.001) continue;
      yazilanAktarimlar.add(s.duzenle.id);
      const m = s.aciklama.split("\n")[0].match(/^(MAHSUP|VİRMAN):\s*(.+)$/);
      const kaynak = h.paraHesabiMi ? "Gelen paradan" : `${h.ad} hesabından`;
      if (!m) ekle(h, s, `${kaynak} ${tl(s.borc)} aktarıldı.`);
      else if (h.grup === "ADLIYE") ekle(h, s, m[1] === "MAHSUP" ? `${h.ad}: ${tl(s.borc)} harcamaya dönüştü.` : `${h.ad}: ${tl(s.borc)} geri geldi.`);
      else if (adliyeHesaplari.some((a) => buyuk(a.ad) === buyuk(hesapAdi(m[2])))) ekle(h, s, `${kaynak} ${tl(s.borc)} yatırıldı: ${hesapAdi(m[2])}.`);
      else if (m[1] === "MAHSUP") ekle(h, s, `${kaynak} ${tl(s.borc)}, ${hesapAdi(m[2])} borcuna sayıldı.`);
      else ekle(h, s, `${kaynak} ${tl(s.borc)}, ${hesapAdi(m[2])} hesabına ayrıldı.`);
    }
  }
  for (const { h, satirlar } of defterler) {
    for (const s of satirlar) {
      if (s.duzenle?.tip === "virman") {
        // Kaynağı bu listede olmayan aktarım (ör. adliyeden dönen para).
        if (s.alacak > 0.001 && !yazilanAktarimlar.has(s.duzenle.id)) ekle(h, s, `${h.ad} hesabına ${tl(s.alacak)} geldi.`);
        continue;
      }
      const not = s.aciklama.split("\n")[0];
      if (h.grup === "ADLIYE") {
        ekle(h, s, `${h.ad}: ${tl(s.alacak || s.borc)} ${s.alacak > 0.001 ? "yatırıldı" : "çıktı"}.`, not);
      } else if (h.paraHesabiMi) {
        if (s.alacak > 0.001) ekle(h, s, s.turetilmis ? `Müvekkil havuzundan ${tl(s.alacak)} aktarıldı.` : `Müvekkilden ${tl(s.alacak)} geldi.`, not);
        if (s.borc > 0.001) ekle(h, s, `Eldeki paradan ${tl(s.borc)} çıktı.`, not);
      } else {
        if (s.borc > 0.001) ekle(h, s, h.masrafHesabiMi ? `${tl(s.borc)} masraf yapıldı.` : `${h.ad}: ${tl(s.borc)} borç yazıldı.`, not);
        if (s.alacak > 0.001) ekle(h, s, `${h.ad}: ${tl(s.alacak)} alacak yazıldı.`, not);
      }
    }
  }
  olaylar.sort((a, b) => a.tarih.getTime() - b.tarih.getTime() || a.sira - b.sira);

  // 2) Son durum (Cari Özeti ile aynı formül).
  const musteriHesaplari = ozet.hesaplar.filter((h) => h.no < 200 && !h.paraHesabiMi && !h.tutulanHesapMi);
  const kalan = yuvarla(musteriHesaplari.reduce((t, h) => t - h.bakiye, 0) + ozet.paraBakiyesi);
  const bekleyen = yuvarla(Math.max(0, ozet.paraBakiyesi));
  const avansta = avans ? yuvarla(Math.max(0, -bakiye(avans.id))) : 0;
  const borclar = hesaplar
    .filter((h) => !h.paraHesabiMi && !h.tutulanHesapMi && h.id !== avans?.id && bakiye(h.id) > 0.001)
    .map((h) => ({ id: h.id, ad: h.ad, tutar: yuvarla(bakiye(h.id)) }));

  // 3) Sıradaki iş: önce yeni gelen para, sonra avans açık borca sayılır; borç yoksa gelen para avansa ayrılır.
  const bugun = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  const borc = borclar[0];
  const kaynak =
    bekleyen > 0.001
      ? { deger: "dosya", tutar: bekleyen, metin: `Gelen ${tl(bekleyen)} bekliyor.`, ek: "Gelen paradan" }
      : avansta > 0.001 && avans
        ? { deger: `hesap:${avans.id}`, tutar: avansta, metin: `Avansta ${tl(avansta)} duruyor.`, ek: "Avanstan" }
        : null;
  const is =
    kaynak && borc
      ? {
          soru: `${kaynak.metin} ${borc.ad} için ${tl(borc.tutar)} açık borç var. ${kaynak.ek} ${tl(Math.min(kaynak.tutar, borc.tutar))} bu borca sayılsın mı?`,
          dugme: "Evet, borca say",
          hedef: borc.id,
          kaynak: kaynak.deger,
          tutar: Math.min(kaynak.tutar, borc.tutar),
        }
      : bekleyen > 0.001 && avans
        ? { soru: `Gelen ${tl(bekleyen)} bekliyor ve açık borç yok. Avans olarak ayrılsın mı?`, dugme: "Evet, avansa ayır", hedef: avans.id, kaynak: "dosya", tutar: bekleyen }
        : null;
  const istenecek = !kaynak ? yuvarla(borclar.reduce((t, b) => t + b.tutar, 0)) : 0;
  const yontemler = (await secenekleriGetir("odeme_yontemi")).map((y) => ({ id: y.id, etiket: y.etiket }));

  // "Masraf yaptım" tek kutusu: cari kod harcama hesabından gelir, kullanıcıya sorulmaz.
  const [cariKodlar, masrafTurleri, paraHesaplari] = await Promise.all([secenekleriGetir("cari_kod"), secenekleriGetir("masraf_turu"), aktifHesaplar()]);
  const masrafKodu = cariKodlar.find((k) => k.kod === harcama?.eskiKod);
  const odenenHesap = (paraHesaplari.find((h) => h.varsayilanMi) ?? paraHesaplari[0])?.id;

  // Bölüm rakamları defterden okunur: aktarım (mahsup/virman) satırları gelen paraya ve borçlandırmaya katılmaz.
  const aktarimMi = (x: (typeof defterler)[number]["satirlar"][number]) => x.duzenle?.tip === "virman";
  const gelenler = (defterler.find((d) => d.h.id === para?.id)?.satirlar ?? []).filter((x) => x.alacak > 0.001 && !aktarimMi(x));
  const gelenToplam = yuvarla(gelenler.reduce((t, x) => t + x.alacak, 0));
  const borclananlar = defterler
    .filter((d) => !d.h.paraHesabiMi && !d.h.tutulanHesapMi && d.h.id !== avans?.id)
    .map((d) => {
      const borclandirilan = yuvarla(d.satirlar.filter((x) => !aktarimMi(x)).reduce((t, x) => t + x.borc, 0));
      const acik = yuvarla(Math.max(0, bakiye(d.h.id)));
      return { h: d.h, borclandirilan, acik, odenen: yuvarla(Math.max(0, borclandirilan - acik)) };
    })
    .filter((b) => b.borclandirilan > 0.001 || b.acik > 0.001);
  const borcToplam = yuvarla(borclananlar.reduce((t, b) => t + b.borclandirilan, 0));
  // Adliyede / veznede duran para hâlâ müvekkilindir; eldeki paradan ayrı gösterilir.
  const adliyeSatirlari = adliyeHesaplari
    .map((h) => ({ h, duran: yuvarla(bakiye(h.id)), hareketli: (defterler.find((d) => d.h.id === h.id)?.satirlar.length ?? 0) > 0 }))
    .filter((x) => x.hareketli || x.duran > 0.001);
  const adliyede = yuvarla(adliyeSatirlari.reduce((t, x) => t + x.duran, 0));
  const yatirmaKaynaklari = [
    ...(avans && avansta > 0.001 ? [{ id: `hesap:${avans.id}`, etiket: `Avanstan (${tl(avansta)} duruyor)` }] : []),
    ...(bekleyen > 0.001 ? [{ id: "dosya", etiket: `Yeni gelen paradan (${tl(bekleyen)})` }] : []),
  ];
  // İade, dosyalar arası aktarım gibi kalemler formülü bozarsa gizlenmez, ayrıca yazılır.
  const diger = yuvarla(kalan - (gelenToplam - borcToplam - adliyede));
  const avansOzeti = ozet.hesaplar.find((o) => o.hesapId === avans?.id);

  const satir = (o: Olay) => (
    <li key={o.anahtar} className="flex items-start justify-between gap-3 border-b border-[#e3e3e8] py-3 last:border-0">
      <span>
        <span className="block text-base text-[#1d1d1f]">{o.cumle}</span>
        <span className="block text-xs text-[#6e6e73]">
          {gun.format(o.tarih)}
          {o.not ? ` · ${o.not}` : ""}
        </span>
      </span>
      <Link href={hrefYaz({ alt: String(o.hesapNo) })} className="shrink-0 pt-1 text-xs font-medium text-[#0071e3] hover:underline">
        Düzelt
      </Link>
    </li>
  );

  const kart = "rounded-3xl bg-[#ffffff] p-5";
  const baslik = (sira: number, ad: string, no?: number) => (
    <div className="mb-2 flex items-center justify-between gap-3">
      <h3 className="text-sm font-bold uppercase tracking-wide text-[#6e6e73]">
        {sira}. {ad}
      </h3>
      {no !== undefined && (
        <Link href={hrefYaz({ alt: String(no) })} className="text-xs font-medium text-[#0071e3] hover:underline">
          Ayrıntı / düzelt
        </Link>
      )}
    </div>
  );
  const rakam = (etiket: string, tutar: number, renk = "", kalin = false) => (
    <p className={`flex justify-between gap-3 py-1 ${kalin ? "border-t-2 border-[#d2d2d7] pt-2 text-lg font-bold" : "text-base"}`}>
      <span>{etiket}</span>
      <span className={`tabular-nums ${renk}`}>{tl(tutar)}</span>
    </p>
  );

  return (
    <div className="mx-auto max-w-xl space-y-3 rounded-[28px] bg-[#f5f5f7] p-4 text-[#1d1d1f] [font-family:-apple-system,system-ui,sans-serif]">
      <section className={kart}>
        {baslik(1, "Genel özet")}
        {rakam("Gelen paralar", gelenToplam, "text-[#14823b]")}
        {rakam("Borçlandırıcı işlemler", borcToplam, "text-[#c4261d]")}
        {adliyede > 0.001 && rakam("Adliyede / veznede duran", adliyede)}
        {Math.abs(diger) > 0.001 && rakam("Diğer (iade, aktarım)", diger)}
        {rakam(kalan < -0.001 ? "Müvekkil bize borçlu" : "Kalan (müvekkilin parası)", Math.abs(kalan), kalan < -0.001 ? "text-[#c4261d]" : "text-[#14823b]", true)}
        {is && (
          <div className="mt-4 rounded-2xl bg-[#f5f5f7] p-4">
            <p className="mb-3 text-base font-medium">
              <b>Sıradaki iş:</b> {is.soru}
            </p>
            <EvetDugmesi
              key={`${is.kaynak}-${is.hedef}-${is.tutar}`}
              eylem={virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId)}
              alanlar={{ hedefHesapId: is.hedef, kaynak: is.kaynak, tutar: String(is.tutar), tarih: bugun }}
            >
              {is.dugme} ({tl(is.tutar)})
            </EvetDugmesi>
          </div>
        )}
        {istenecek > 0.001 && (
          <p className="mt-3 text-base font-medium">
            Müvekkilden {tl(istenecek)} istenmeli.{" "}
            <Link href={`/kokpit/finans/musteri-iliskileri/${kapsam.musteriId}/odeme-talebi`} className="font-semibold text-[#0071e3] hover:underline">
              Ödeme iste →
            </Link>
          </p>
        )}
      </section>

      <section className={kart}>
        {baslik(2, "Para trafiği", para?.no)}
        {gelenler.length === 0 && <p className="text-base text-[#6e6e73]">Henüz para gelmedi.</p>}
        {gelenler.map((g) => (
          <p key={g.id} className="flex justify-between gap-3 border-b border-[#e3e3e8] py-2 text-base">
            <span>
              {gun.format(g.tarih)} <span className="text-sm text-[#6e6e73]">{g.aciklama.split("\n")[0]}</span>
            </span>
            <span className="shrink-0 tabular-nums">{tl(g.alacak)}</span>
          </p>
        ))}
        <p className="py-2 text-sm text-[#6e6e73]">{bekleyen > 0.001 ? `Henüz bir yere ayrılmamış: ${tl(bekleyen)}` : "Gelen paranın tamamı yerine ayrıldı."}</p>
        <HizliGiris dugme="+ Para geldi" soru="Müvekkilden kaç lira geldi?" eylem={odemeEkleSonuclu.bind(null, kapsam.musteriId)} sabit={{ dosyaId }}
          bugun={bugun}
          secimler={[{ ad: "yontemId", soru: "Nasıl geldi?", secenekler: yontemler, varsayilan: yontemler.find((y) => /banka/i.test(y.etiket))?.id ?? yontemler[0]?.id }]}
        />
      </section>

      {avans && (
        <section className={kart}>
          {baslik(3, "Avans hesabı", avans.no)}
          {rakam("Avansa ayrılan", yuvarla(avansOzeti?.alacak ?? 0))}
          {rakam("Avanstan kullanılan", yuvarla(avansOzeti?.borc ?? 0))}
          {rakam("Avansta duran", avansta, "text-[#14823b]", true)}
          <p className="mt-2 text-xs text-[#6e6e73]">Para geldiğinde borç yoksa burada bekler; borç doğunca buradan mahsup edilir.</p>
        </section>
      )}

      <section className={kart}>
        {baslik(4, "Borçlanan hesaplar")}
        {borclananlar.length === 0 && <p className="text-base text-[#6e6e73]">Henüz borçlandırma yok.</p>}
        {borclananlar.map((b) => (
          <Link key={b.h.id} href={hrefYaz({ alt: String(b.h.no) })} className="block border-b border-[#e3e3e8] py-2 hover:bg-[#f5f5f7]">
            <span className="flex justify-between gap-3 text-base">
              <span className="font-medium">{b.h.ad}</span>
              <span className="tabular-nums">{tl(b.borclandirilan)}</span>
            </span>
            <span className={`block text-sm ${b.acik > 0.001 ? "text-[#c4261d]" : "text-[#14823b]"}`}>
              {b.acik > 0.001 ? `Ödenen ${tl(b.odenen)} · açık ${tl(b.acik)}` : "✓ Kapandı"}
            </span>
          </Link>
        ))}
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <ParaCikisi
            harcama={
              harcama && masrafKodu && odenenHesap
                ? {
                    soru: "Kaç lira harcandı?",
                    eylem: masrafEkleSonuclu.bind(null, kapsam.musteriId),
                    sabit: { dosyaId, cariKodId: masrafKodu.id, yansitmaHedefi: "MUVEKKIL" },
                    bugun,
                    secimler: [
                      { ad: "turId", soru: "Ne için?", secenekler: masrafTurleri.map((t) => ({ id: t.id, etiket: t.etiket })), nottaKullan: true },
                      {
                        ad: "hesapId",
                        soru: "Hangi hesaptan ödendi?",
                        secenekler: paraHesaplari.map((h) => ({ id: h.id, etiket: h.sahipAdi ? `${h.ad} — ${h.sahipAdi}` : h.ad })),
                        varsayilan: odenenHesap,
                      },
                    ],
                  }
                : undefined
            }
            yatirma={
              yatirmaKaynaklari.length > 0 && adliyeHesaplari.length > 0
                ? {
                    soru: "Kaç lira yatırıldı?",
                    eylem: virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId),
                    sabit: {},
                    bugun,
                    secimler: [
                      { ad: "hedefHesapId", soru: "Nereye yatırıldı?", secenekler: adliyeHesaplari.map((h) => ({ id: h.id, etiket: h.ad })) },
                      { ad: "kaynak", soru: "Hangi paradan?", secenekler: yatirmaKaynaklari, varsayilan: yatirmaKaynaklari[0].id },
                    ],
                  }
                : undefined
            }
            yatirmaYok="Bu dosyada müvekkilin elde duran parası yok. Önce gelen parayı kaydedin."
          />
          {vekalet && (
            <HizliGiris dugme="+ Vekalet ücreti" soru="Kaç lira vekalet ücreti yazılacak?" eylem={borcEkleSonuclu.bind(null, kapsam.musteriId)} sabit={{ dosyaId, hesapId: vekalet.id }} bugun={bugun} />
          )}
        </div>
        {harcama && (
          <p className="mt-2 text-center">
            <Link href={`${hrefYaz({ alt: String(harcama.no) })}#borclandir`} className="text-xs font-medium text-[#0071e3] hover:underline">
              Borçluya yansıtılacak ya da ayrıntılı masraf →
            </Link>
          </p>
        )}
      </section>

      {adliyeSatirlari.length > 0 && (
        <section className={kart}>
          {baslik(5, "Adliyede / veznede duran")}
          {adliyeSatirlari.map((x) => (
            <div key={x.h.id} className="border-b border-[#e3e3e8] py-3 last:border-0">
              <p className="flex justify-between gap-3 text-base">
                <Link href={hrefYaz({ alt: String(x.h.no) })} className="font-medium hover:underline">
                  {x.h.ad}
                </Link>
                <span className="tabular-nums">{tl(x.duran)}</span>
              </p>
              {x.duran > 0.001 && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {avans && (
                    <HizliGiris
                      dugme="Geri geldi"
                      soru={`${x.h.ad}: kaç lira geri geldi? (en çok ${tl(x.duran)})`}
                      eylem={virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId)}
                      sabit={{ hedefHesapId: avans.id, kaynak: `hesap:${x.h.id}` }}
                      bugun={bugun}
                    />
                  )}
                  {harcama && (
                    <HizliGiris
                      dugme="Harcamaya çevir"
                      soru={`${x.h.ad}: kaç lirası harcandı? (en çok ${tl(x.duran)})`}
                      eylem={harcamayaCevirSonuclu.bind(null, kapsam.musteriId, dosyaId, harcama.id, x.h.id, x.h.ad)}
                      sabit={{}}
                      bugun={bugun}
                    />
                  )}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <details className={kart}>
        <summary className="cursor-pointer text-base font-semibold">Neler oldu? ({olaylar.length} işlem)</summary>
        <ul className="mt-2">{olaylar.map(satir)}</ul>
      </details>
    </div>
  );
}
