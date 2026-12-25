"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { HesapSecenegi } from "@/core/hesap/hesaplar";
import { Dugme } from "@/core/ui/button";
import { DosyaSecici, type DosyaSeciciSecenegi } from "@/core/ui/dosya-secici";
import { elleSatiriSil, kesinleriIsle, mevcudaBagla, objektIsaretle, satirGeriAl, satirIsle, tahsilatDegil, type IslemSonucu } from "@/modules/tahsilat/lib/actions";
import { TAHSILAT_TURLERI, type Oneri } from "@/modules/tahsilat/lib/tipler";
import { gun, tl } from "./bicim";
import { ElleEkleFormu, YuklemeFormu } from "./yukleme";

export type Satir = {
  id: string;
  tarih: string;
  saat: string | null;
  tutar: number;
  gonderen: string | null;
  aciklama: string | null;
  hesap: string;
  tur: string | null;
  durum: "TASLAK" | "ISLENDI" | "TAHSILAT_DEGIL";
  dosyaId: string | null;
  muvekkil: string | null;
  objekt: "BEKLIYOR" | "ISLENDI" | "GEREKMEZ";
  elleMi: boolean;
  mevcutKayitMi: boolean;
  gecmis: { t: string; kim: string; ne: string }[];
  bekledigiGun: number;
  oneri: Oneri | null;
  seciliAyda: boolean;
};

type Duzen = "oncelik" | "tablo" | "pano";
const DUZENLER: { k: Duzen; ad: string }[] = [
  { k: "oncelik", ad: "Öncelik Listesi" },
  { k: "tablo", ad: "Tek Tablo" },
  { k: "pano", ad: "Akış Panosu" },
];
const ANAHTAR = "tahsilat-duzeni";
const OLAY = "tahsilat-duzeni-degisti";
const abone = (cb: () => void) => {
  window.addEventListener(OLAY, cb);
  return () => window.removeEventListener(OLAY, cb);
};
const duzenOku = (): Duzen => {
  const d = window.localStorage.getItem(ANAHTAR);
  return d === "tablo" || d === "pano" ? d : "oncelik";
};

type Ortak = {
  yetkili: boolean;
  bekliyor: boolean;
  dosyalar: DosyaSeciciSecenegi[];
  dosyaAdi: (id: string) => string;
  calistir: (id: string, is: () => Promise<IslemSonucu>, bitince?: (s: IslemSonucu) => void) => void;
};

export function TahsilatEkrani({
  satirlar,
  dosyalar,
  hesaplar,
  yetkili,
  ay,
  buAy,
  eksikGunler,
}: {
  satirlar: Satir[];
  dosyalar: DosyaSeciciSecenegi[];
  hesaplar: HesapSecenegi[];
  yetkili: boolean;
  ay: string;
  buAy: string;
  eksikGunler: string[];
}) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [form, setForm] = useState<"yukle" | "elle" | null>(null);
  const [mesaj, setMesaj] = useState<{ metin: string; hata: boolean } | null>(null);
  const duzen = useSyncExternalStore(abone, duzenOku, () => "oncelik" as Duzen);
  const adlar = useMemo(() => new Map(dosyalar.map((d) => [d.id, d.etiket])), [dosyalar]);

  const karar = satirlar.filter((s) => s.durum === "TASLAK");
  const objekt = satirlar.filter((s) => s.durum === "ISLENDI" && s.objekt === "BEKLIYOR");
  const biten = satirlar.filter((s) => s.seciliAyda && s.durum !== "TASLAK" && !objekt.includes(s));
  const kesin = karar.filter((s) => s.oneri?.tur === "KESIN");
  const topla = (l: Satir[]) => l.reduce((t, s) => t + s.tutar, 0);

  const o: Ortak = {
    yetkili,
    bekliyor,
    dosyalar,
    dosyaAdi: (id) => adlar.get(id) ?? "Dosya",
    calistir: (id, is, bitince) =>
      basla(async () => {
        setMesaj(null);
        const s = await is();
        bitince?.(s);
        if (s.hata) setMesaj({ metin: s.hata, hata: true });
        else if (s.mesaj) setMesaj({ metin: s.mesaj, hata: false });
        router.refresh();
      }),
  };
  const ayKaydir = (n: number) => {
    const [y, a] = ay.split("-").map(Number);
    return new Date(Date.UTC(y, a - 1 + n, 1)).toISOString().slice(0, 7);
  };
  const aySecici = (
    <span className="inline-flex items-center gap-1 text-sm text-white/80">
      <Link href={`?ay=${ayKaydir(-1)}`} scroll={false} aria-label="Önceki ay" className="rounded-md px-2.5 py-1 hover:bg-white/10">
        ‹
      </Link>
      {new Date(`${ay}-01T00:00:00Z`).toLocaleDateString("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" })}
      {ay < buAy && (
        <Link href={`?ay=${ayKaydir(1)}`} scroll={false} aria-label="Sonraki ay" className="rounded-md px-2.5 py-1 hover:bg-white/10">
          ›
        </Link>
      )}
    </span>
  );
  const bildir = (metin: string) => setMesaj({ metin, hata: false });

  return (
    <>
      <div className="mb-3 grid grid-cols-3 gap-2">
        {[
          { ad: `Karar bekleyen · ${karar.length} ödeme`, deger: tl(topla(karar)), renk: karar.length > 0 ? "#ff9b92" : "#5fd97a" },
          { ad: `Objekt'e girilecek · ${objekt.length} ödeme`, deger: tl(topla(objekt)), renk: objekt.length > 0 ? "#f2b04c" : "#5fd97a" },
          { ad: "Bu ay hesaba işlenen", deger: tl(topla(satirlar.filter((s) => s.seciliAyda && s.durum === "ISLENDI"))), renk: "#ffffff" },
        ].map((k, i) => (
          <div key={i} className="glass flex min-w-0 flex-col justify-between rounded-2xl px-2.5 py-2 sm:px-4 sm:py-3">
            <p className="text-xs text-white/55">{i === 2 && ay !== buAy ? "Seçili ay hesaba işlenen" : k.ad}</p>
            <p className="text-sm font-semibold tabular-nums sm:text-xl" style={{ color: k.renk }}>
              {k.deger}
            </p>
          </div>
        ))}
      </div>

      {eksikGunler.length > 0 && (
        <p className="mb-3 text-sm text-[#f2b04c]">
          Banka listesinde görünmeyen iş günleri: {eksikGunler.map(gun).join(", ")}. O günlerin listesi yüklenmemiş olabilir.
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {yetkili ? (
          <span className="flex flex-wrap gap-2">
            <Dugme onClick={() => setForm(form === "yukle" ? null : "yukle")}>Banka listesi yükle</Dugme>
            <Dugme varyant="ikincil" onClick={() => setForm(form === "elle" ? null : "elle")}>
              Elle ekle
            </Dugme>
          </span>
        ) : (
          <span />
        )}
        <span role="group" aria-label="Ekran düzeni" className="flex flex-wrap gap-1">
          {DUZENLER.map((d) => (
            <button
              key={d.k}
              type="button"
              aria-pressed={duzen === d.k}
              onClick={() => {
                window.localStorage.setItem(ANAHTAR, d.k);
                window.dispatchEvent(new Event(OLAY));
              }}
              className={`rounded-full border px-3 py-1.5 text-xs ${duzen === d.k ? "border-[var(--accent)] bg-[var(--accent)]/25 text-white" : "border-white/15 text-white/60 hover:bg-white/10"}`}
            >
              {d.ad}
            </button>
          ))}
        </span>
      </div>

      {form === "yukle" && <YuklemeFormu hesaplar={hesaplar.filter((h) => h.tur !== "NAKIT")} kapat={() => setForm(null)} bildir={bildir} />}
      {form === "elle" && <ElleEkleFormu hesaplar={hesaplar} kapat={() => setForm(null)} bildir={bildir} />}

      <div aria-live="polite">
        {mesaj && (
          <p className={`mb-3 flex items-start justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${mesaj.hata ? "border-[#ff9b92]/40 text-[#ff9b92]" : "border-[#5fd97a]/40 text-[#5fd97a]"}`}>
            {mesaj.metin}
            <button type="button" aria-label="Mesajı kapat" className="text-white/60" onClick={() => setMesaj(null)}>
              ✕
            </button>
          </p>
        )}
      </div>

      {yetkili && kesin.length > 0 && (
        <div className="glass mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm text-white/85">
          <span>
            {kesin.length} ödeme dosyasıyla kesin eşleşti ({tl(topla(kesin))}).
          </span>
          <Dugme boyut="kompakt" disabled={bekliyor} onClick={() => o.calistir("", () => kesinleriIsle(kesin.map((s) => ({ id: s.id, dosyaId: s.oneri!.adaylar[0].dosyaId }))))}>
            {bekliyor ? "Bekleyin…" : "Hepsini dosyasına işle"}
          </Dugme>
        </div>
      )}

      {satirlar.length === 0 && (
        <p className="glass rounded-2xl p-4 text-sm text-white/60">Henüz ödeme yok. Bankadan indirdiğiniz hesap hareketi listesini yükleyerek başlayın.</p>
      )}

      {satirlar.length > 0 && duzen === "oncelik" && (
        <>
          <Bolum baslik={`Karar bekleyen (${karar.length})`} bos="Karar bekleyen ödeme yok." satirlar={karar} o={o} />
          <Bolum baslik={`Objekt'e girilecek (${objekt.length})`} bos="Objekt'e girilecek ödeme yok." satirlar={objekt} o={o} />
          <Bolum baslik={`Tamam (${biten.length})`} ek={aySecici} bos="Bu ayda sonuçlanan ödeme yok." satirlar={biten} o={o} />
        </>
      )}
      {satirlar.length > 0 && duzen === "tablo" && (
        <section>
          <div className="mb-2 flex justify-end">{aySecici}</div>
          <div className="glass overflow-x-auto rounded-2xl px-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-white/50">
                  {["Tarih", "Gönderen", "Tutar", "Müvekkil / dosya", "Kokpit", "Objekt", "İşlem"].map((b) => (
                    <th key={b} className="whitespace-nowrap py-2 pr-3 font-medium">
                      {b}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {[...karar, ...objekt, ...biten]
                  .sort((a, b) => (b.tarih + (b.saat ?? "")).localeCompare(a.tarih + (a.saat ?? "")))
                  .map((s) => (
                    <tr key={s.id} className="align-top">
                      <td className="whitespace-nowrap py-2 pr-3 text-white/70">
                        {gun(s.tarih)}
                        {s.saat && <span className="block text-xs text-white/45">{s.saat}</span>}
                      </td>
                      <td className="min-w-36 py-2 pr-3 text-white">
                        {s.gonderen ?? "Gönderen yok"}
                        <span className="block text-xs text-white/50">{s.aciklama}</span>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-right font-semibold tabular-nums text-white">{tl(s.tutar)}</td>
                      <td className="min-w-36 py-2 pr-3">
                        <Dosyasi s={s} o={o} />
                      </td>
                      <td className="py-2 pr-3">
                        <KokpitRozeti s={s} />
                      </td>
                      <td className="py-2 pr-3">
                        <ObjektRozeti s={s} />
                      </td>
                      <td className="min-w-44 py-2">
                        <Eylemler s={s} o={o} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {satirlar.length > 0 && duzen === "pano" && (
        <section>
          <div className="mb-2 flex justify-end">{aySecici}</div>
          <div className="grid items-start gap-2 md:grid-cols-2 xl:grid-cols-4">
            {[
              { ad: "Karar bekliyor", l: karar },
              { ad: "Objekt bekliyor", l: objekt },
              { ad: "Tamam", l: biten.filter((s) => s.durum === "ISLENDI" && s.dosyaId) },
              { ad: "Havuz / tahsilat değil", l: biten.filter((s) => s.durum !== "ISLENDI" || !s.dosyaId) },
            ].map((k) => (
              <div key={k.ad} className="glass min-w-0 rounded-2xl p-3">
                <h2 className="text-sm font-semibold text-white">
                  {k.ad} ({k.l.length})
                </h2>
                {k.l.map((s) => (
                  <div key={s.id} className="mt-2 rounded-xl bg-black/20 p-3">
                    <SatirBilgisi s={s} o={o} />
                    <Eylemler s={s} o={o} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Bolum({ baslik, ek, bos, satirlar, o }: { baslik: string; ek?: React.ReactNode; bos: string; satirlar: Satir[]; o: Ortak }) {
  return (
    <section className="mb-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">{baslik}</h2>
        {ek}
      </div>
      <div className="glass divide-y divide-white/10 rounded-2xl px-4">
        {satirlar.length === 0 && <p className="py-3 text-sm text-white/50">{bos}</p>}
        {satirlar.map((s) => (
          <div key={s.id} className="grid gap-x-4 gap-y-2 py-3 lg:grid-cols-2">
            <SatirBilgisi s={s} o={o} />
            <Eylemler s={s} o={o} />
          </div>
        ))}
      </div>
    </section>
  );
}

const ROZET = "inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs";
function KokpitRozeti({ s }: { s: Satir }) {
  if (s.durum === "TASLAK") return <span className={`${ROZET} bg-[#ff7a70]/15 text-[#ff9b92]`}>Karar bekliyor</span>;
  if (s.durum === "TAHSILAT_DEGIL") return <span className={`${ROZET} bg-white/10 text-white/60`}>Tahsilat değil</span>;
  if (!s.dosyaId) return <span className={`${ROZET} bg-[#6db8ff]/15 text-[#8fd8ff]`}>Para Havuzu&apos;nda</span>;
  return <span className={`${ROZET} bg-[#32d74b]/15 text-[#5fd97a]`}>{s.mevcutKayitMi ? "Mevcut kayda bağlı" : "Dosyaya işlendi"}</span>;
}
function ObjektRozeti({ s }: { s: Satir }) {
  if (s.durum !== "ISLENDI") return null;
  if (s.objekt === "BEKLIYOR") return <span className={`${ROZET} bg-[#f2b04c]/15 text-[#f2b04c]`}>Objekt bekliyor</span>;
  if (s.objekt === "ISLENDI") return <span className={`${ROZET} bg-[#32d74b]/15 text-[#5fd97a]`}>Objekt&apos;te</span>;
  return <span className={`${ROZET} bg-white/10 text-white/60`}>Objekt gerekmez</span>;
}
function Dosyasi({ s, o }: { s: Satir; o: Ortak }) {
  if (!s.dosyaId) return null;
  return (
    <span className="text-xs text-white/60">
      {s.muvekkil && <span className="block text-sm text-white/85">{s.muvekkil}</span>}
      <Link href={`/kokpit/dava-dosyalari/${s.dosyaId}`} className="text-[#6db8ff] hover:underline">
        {o.dosyaAdi(s.dosyaId)}
      </Link>
    </span>
  );
}

function SatirBilgisi({ s, o }: { s: Satir; o: Ortak }) {
  return (
    <div className="min-w-0 break-words text-sm">
      <div className="flex justify-between gap-3">
        <b className="font-medium text-white">{s.gonderen ?? "Gönderen yok"}</b>
        <b className="whitespace-nowrap tabular-nums text-white">{tl(s.tutar)}</b>
      </div>
      <p className="text-xs text-white/55">
        {[`${gun(s.tarih)}${s.saat ? ` ${s.saat}` : ""}`, s.hesap, s.aciklama].filter(Boolean).join(" · ")}
        {s.durum === "TASLAK" && s.bekledigiGun >= 2 && <span className="text-[#ff9b92]"> · {s.bekledigiGun} gündür bekliyor</span>}
      </p>
      <Dosyasi s={s} o={o} />
      {s.durum !== "TASLAK" && (
        <div className="mt-1 flex flex-wrap gap-1">
          <KokpitRozeti s={s} />
          <ObjektRozeti s={s} />
          {s.tur && s.durum === "ISLENDI" && <span className="inline-block rounded-xl bg-white/10 px-2 py-0.5 text-xs text-white/60">{s.tur}</span>}
        </div>
      )}
    </div>
  );
}

function Eylemler({ s, o }: { s: Satir; o: Ortak }) {
  const [acik, setAcik] = useState(false);
  const [dosyaId, setDosyaId] = useState("");
  const [tur, setTur] = useState(s.tur ?? "");
  const [musteriler, setMusteriler] = useState<{ id: string; ad: string }[]>([]);
  const [musteriId, setMusteriId] = useState("");
  const [geriOnay, setGeriOnay] = useState(false);
  const on = s.oneri;

  const isle = (hedef: string | null, bildirimId?: string, musteri?: string) =>
    o.calistir(
      s.id,
      () => satirIsle(s.id, { dosyaId: hedef, tur, bildirimId, musteriId: musteri }),
      (r) => {
        if (r.musteriler) {
          setMusteriler(r.musteriler);
          setDosyaId(hedef ?? "");
          setAcik(true);
        } else if (!r.hata) setAcik(false);
      },
    );
  const bildirimi = (id: string) => on?.adaylar.find((a) => a.dosyaId === id)?.bildirimId ?? on?.bildirimId;

  const gecmis = s.gecmis.length > 0 && (
    <details className="text-xs text-white/45">
      <summary className="cursor-pointer">Geçmiş</summary>
      {s.gecmis.map((g, i) => (
        <p key={i}>
          {new Date(g.t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" })} · {g.kim}: {g.ne}
        </p>
      ))}
    </details>
  );
  if (!o.yetkili) return <div>{gecmis}</div>;

  if (s.durum !== "TASLAK")
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap gap-1.5">
          {s.durum === "ISLENDI" && s.objekt === "BEKLIYOR" && (
            <>
              <Dugme boyut="kompakt" disabled={o.bekliyor} onClick={() => o.calistir(s.id, () => objektIsaretle(s.id, "ISLENDI"))}>
                Objekt&apos;e işledim
              </Dugme>
              <Dugme boyut="kompakt" varyant="ikincil" disabled={o.bekliyor} onClick={() => o.calistir(s.id, () => objektIsaretle(s.id, "GEREKMEZ"))}>
                Objekt gerekmez
              </Dugme>
            </>
          )}
          {s.durum === "ISLENDI" && s.dosyaId && s.objekt !== "BEKLIYOR" && (
            <Dugme boyut="kompakt" varyant="ikincil" disabled={o.bekliyor} onClick={() => o.calistir(s.id, () => objektIsaretle(s.id, "BEKLIYOR"))}>
              {s.objekt === "ISLENDI" ? "Objekt işaretini kaldır" : "Objekt'e girilecek"}
            </Dugme>
          )}
          <Dugme
            boyut="kompakt"
            varyant={geriOnay ? "tehlike" : "ikincil"}
            disabled={o.bekliyor}
            onBlur={() => setGeriOnay(false)}
            onClick={() => (geriOnay || s.durum === "TAHSILAT_DEGIL" ? o.calistir(s.id, () => satirGeriAl(s.id), () => setGeriOnay(false)) : setGeriOnay(true))}
          >
            {geriOnay ? "Hesaptan çekilsin mi? Evet" : "Geri al"}
          </Dugme>
        </div>
        {gecmis}
      </div>
    );

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {on?.tur === "MEVCUT" && on.mevcut && (
        <div className="rounded-xl border border-[#f2b04c]/40 px-3 py-2 text-xs text-[#f2b04c]">
          <p className="break-words">Kokpit&apos;te aynı tutarda kayıt var: {on.mevcut.ozet}</p>
          <Dugme boyut="kompakt" className="mt-1.5" disabled={o.bekliyor} onClick={() => o.calistir(s.id, () => mevcudaBagla(s.id, on.mevcut!.anahtar))}>
            Aynı ödeme, o kayda bağla
          </Dugme>
        </div>
      )}
      {!acik &&
        on?.adaylar.map((a) => (
          <button
            key={a.dosyaId}
            type="button"
            disabled={o.bekliyor}
            onClick={() => isle(a.dosyaId, bildirimi(a.dosyaId))}
            className={`rounded-xl border px-3 py-1.5 text-left text-xs disabled:opacity-40 ${on.tur === "KESIN" ? "border-[#5fd97a]/50 hover:bg-[#32d74b]/10" : "border-white/15 hover:bg-white/10"}`}
          >
            <span className="block text-sm text-white">{o.dosyaAdi(a.dosyaId)}</span>
            <span className="text-white/55">
              {on.tur === "KESIN" ? "Kesin eşleşme: " : ""}
              {a.neden}. Bu dosyaya işle
            </span>
          </button>
        ))}
      {acik && (
        <form
          className="flex max-w-md flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const secilen = String(new FormData(e.currentTarget).get("dosyaId") ?? "");
            if (!secilen) return;
            const ayni = secilen === dosyaId;
            if (!ayni) {
              setMusteriler([]);
              setMusteriId("");
            }
            isle(secilen, bildirimi(secilen), ayni ? musteriId || undefined : undefined);
          }}
        >
          <DosyaSecici key={dosyaId} id={`ty-d-${s.id}`} name="dosyaId" dosyalar={o.dosyalar} defaultValue={dosyaId} required placeholder="KN no, esas no ya da ad yazın…" />
          {musteriler.length > 1 && (
            <label className="text-xs text-white/60">
              Bu dosyada birden fazla müvekkil var, para kimin?
              <select required value={musteriId} onChange={(e) => setMusteriId(e.target.value)} className="mt-1 w-full rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white">
                <option value="">Müvekkil seçin</option>
                {musteriler.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.ad}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-xs text-white/60">
            Tahsilat türü (isteğe bağlı)
            <select value={tur} onChange={(e) => setTur(e.target.value)} className="mt-1 w-full rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white">
              <option value="">Seçilmedi</option>
              {TAHSILAT_TURLERI.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <span className="flex gap-1.5">
            <Dugme boyut="kompakt" disabled={o.bekliyor}>
              Dosyaya işle
            </Dugme>
            <Dugme boyut="kompakt" type="button" varyant="ikincil" onClick={() => setAcik(false)}>
              Vazgeç
            </Dugme>
          </span>
        </form>
      )}
      {!acik && (
        <div className="flex flex-wrap gap-1.5">
          <Dugme boyut="kompakt" varyant="ikincil" disabled={o.bekliyor} onClick={() => setAcik(true)}>
            {on && on.adaylar.length > 0 ? "Başka dosya seç" : "Dosya seç"}
          </Dugme>
          <Dugme boyut="kompakt" varyant="ikincil" disabled={o.bekliyor} onClick={() => isle(null, on?.bildirimId)}>
            Para Havuzu&apos;na al
          </Dugme>
          <Dugme boyut="kompakt" varyant="ikincil" disabled={o.bekliyor} onClick={() => o.calistir(s.id, () => tahsilatDegil(s.id))}>
            Tahsilat değil
          </Dugme>
          {s.elleMi && (
            <Dugme boyut="kompakt" varyant="ikincil" disabled={o.bekliyor} onClick={() => o.calistir(s.id, () => elleSatiriSil(s.id))}>
              Sil
            </Dugme>
          )}
        </div>
      )}
      {gecmis}
    </div>
  );
}
