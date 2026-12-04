import Link from "next/link";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { hesapDefteri, type Kapsam, type KapsamOzeti, type hesaplariGetir } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { borcEkleSonuclu, odemeEkleSonuclu, virmanYapSonuclu } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";
import { EvetDugmesi, HizliGiris } from "@/modules/dava-dosyasi/components/ekonomi/hikaye-dugmeleri";

// HİKÂYE EKRANI (kullanıcının katalogdan seçtiği D + Apple): muhasebe bilmeden okunur.
//  1) Şimdiye kadar ne oldu (cümlelerle)  2) Son durum  3) Sıradaki iş (tek "Evet")  4) Yeni kayıt düğmeleri.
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
  const bakiye = (id?: string) => ozet.hesaplar.find((o) => o.hesapId === id)?.bakiye ?? 0;
  const hesapAdi = (etiket: string) => {
    const sade = etiket.replace(/^\d+\s*-\s*/, "").trim();
    return hesapNesneleri.find((h) => buyuk(h.ad) === buyuk(sade))?.ad ?? sade;
  };

  // 1) Ne oldu: her hesabın defteri okunur; aktarımlar yalnız paranın çıktığı taraftan bir kez yazılır.
  const defterler = await Promise.all(hesaplar.map(async (h) => ({ h, satirlar: await hesapDefteri(kapsam, { ...h, no: h.no, ad: h.ad }) })));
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
      if (h.paraHesabiMi) {
        if (s.alacak > 0.001) ekle(h, s, s.turetilmis ? `Müvekkil havuzundan ${tl(s.alacak)} aktarıldı.` : `Müvekkilden ${tl(s.alacak)} geldi.`, not);
        if (s.borc > 0.001) ekle(h, s, `Eldeki paradan ${tl(s.borc)} çıktı.`, not);
      } else {
        if (s.borc > 0.001) ekle(h, s, h.masrafHesabiMi ? `${tl(s.borc)} masraf yapıldı.` : `${h.ad}: ${tl(s.borc)} borç yazıldı.`, not);
        if (s.alacak > 0.001) ekle(h, s, `${h.ad}: ${tl(s.alacak)} alacak yazıldı.`, not);
      }
    }
  }
  olaylar.sort((a, b) => a.tarih.getTime() - b.tarih.getTime() || a.sira - b.sira);
  const eskiler = olaylar.slice(0, Math.max(0, olaylar.length - 5));
  const sonlar = olaylar.slice(eskiler.length);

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

  return (
    <div className="mx-auto max-w-xl space-y-3 rounded-[28px] bg-[#f5f5f7] p-4 text-[#1d1d1f] [font-family:-apple-system,system-ui,sans-serif]">
      <section className="rounded-3xl bg-[#ffffff] p-4">
        <h3 className="mb-1 text-sm font-semibold text-[#6e6e73]">Şimdiye kadar ne oldu?</h3>
        {olaylar.length === 0 && <p className="py-2 text-base">Henüz kayıt yok. Para geldiğinde aşağıdan yazın.</p>}
        {eskiler.length > 0 && (
          <details>
            <summary className="cursor-pointer py-2 text-sm font-medium text-[#0071e3]">Önceki {eskiler.length} işlemi göster</summary>
            <ul>{eskiler.map(satir)}</ul>
          </details>
        )}
        <ul>{sonlar.map(satir)}</ul>
      </section>

      <section className="rounded-3xl bg-[#ffffff] p-5">
        <p className="text-sm font-semibold text-[#6e6e73]">
          {kalan > 0.001 ? "Müvekkilin bizde parası var" : kalan < -0.001 ? "Müvekkil bize borçlu" : "Hesap kapalı"}
        </p>
        <p className={`text-4xl font-bold tabular-nums ${kalan > 0.001 ? "text-[#14823b]" : kalan < -0.001 ? "text-[#c4261d]" : ""}`}>{tl(Math.abs(kalan))}</p>
        <div className="mt-2 space-y-0.5 text-sm text-[#6e6e73]">
          {bekleyen > 0.001 && <p>Bekleyen gelen para: {tl(bekleyen)}</p>}
          {avansta > 0.001 && <p>Avansta duran: {tl(avansta)}</p>}
          {borclar.map((b) => (
            <p key={b.id}>
              {b.ad} açık borç: {tl(b.tutar)}
            </p>
          ))}
          {ozet.tutulanToplam > 0.001 && <p>Adliyede duran: {tl(ozet.tutulanToplam)}</p>}
        </div>
      </section>

      <section className={`rounded-3xl bg-[#ffffff] p-5 ${is ? "ring-4 ring-[#0071e3]/60" : ""}`}>
        <p className="mb-1 text-sm font-semibold text-[#6e6e73]">Sıradaki iş</p>
        {is ? (
          <>
            <p className="mb-3 text-lg font-medium">{is.soru}</p>
            <EvetDugmesi
              key={`${is.kaynak}-${is.hedef}-${is.tutar}`}
              eylem={virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId)}
              alanlar={{ hedefHesapId: is.hedef, kaynak: is.kaynak, tutar: String(is.tutar), tarih: bugun }}
            >
              {is.dugme} ({tl(is.tutar)})
            </EvetDugmesi>
          </>
        ) : istenecek > 0.001 ? (
          <>
            <p className="mb-2 text-lg font-medium">Müvekkilden {tl(istenecek)} istenmeli.</p>
            <Link href={`/kokpit/finans/musteri-iliskileri/${kapsam.musteriId}/odeme-talebi`} className="text-base font-semibold text-[#0071e3] hover:underline">
              Ödeme isteme sayfasını aç →
            </Link>
          </>
        ) : (
          <p className="text-lg font-medium">✓ Yapılacak iş yok.</p>
        )}
      </section>

      <div className="grid gap-2 sm:grid-cols-3">
        <HizliGiris
          dugme="+ Para geldi"
          soru="Müvekkilden kaç lira geldi?"
          eylem={odemeEkleSonuclu.bind(null, kapsam.musteriId)}
          sabit={{ dosyaId }}
          bugun={bugun}
          yontemler={yontemler}
        />
        {harcama && (
          <Link
            href={`${hrefYaz({ alt: String(harcama.no) })}#borclandir`}
            className="block rounded-full border-2 border-[#d2d2d7] bg-[#ffffff] px-5 py-3 text-center text-base font-semibold text-[#1d1d1f] hover:bg-[#f5f5f7]"
          >
            + Masraf yaptım
          </Link>
        )}
        {vekalet && (
          <HizliGiris
            dugme="+ Vekalet ücreti"
            soru="Kaç lira vekalet ücreti yazılacak?"
            eylem={borcEkleSonuclu.bind(null, kapsam.musteriId)}
            sabit={{ dosyaId, hesapId: vekalet.id }}
            bugun={bugun}
          />
        )}
      </div>

      {para && (
        <p className="pt-1 text-center">
          <Link href={hrefYaz({ alt: String(para.no) })} className="text-sm font-medium text-[#0071e3] hover:underline">
            Hesap ayrıntılarını aç
          </Link>
        </p>
      )}
    </div>
  );
}
