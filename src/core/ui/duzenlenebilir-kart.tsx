"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { etiketleriKaydet } from "@/core/arayuz-etiketi/actions";
import { Dugme } from "./button";
import { Girdi, MetinAlani, Secim } from "./form";

export type KartAlani = {
  anahtar: string;
  varsayilanEtiket: string;
  // salt: yalnizca etiketi degistirilebilir (deger baska yerden gelir)
  tip: "metin" | "tarih" | "cokSatir" | "secim" | "salt";
  deger?: string;
  gosterim: React.ReactNode;
  secenekler?: { value: string; label: string }[];
  // Etiketin yaninda soluk yazilan kisa aciklama (ör. "icra / dava / arabuluculuk gibi").
  ipucu?: string;
};

// Kart basligi ve alan etiketlerini (yonetici) ve alan degerlerini (herkes)
// kartin kendisinde, "Paneli düzenle" ile yerinde degistirmeyi saglar.
// Basliklar/etiketler tum kullanicilar icin ortaktir ve anahtara gore
// saklanir (bkz. core/arayuz-etiketi); degerler ise onKaydet ile kaydedilir.
export function DuzenlenebilirKart({
  etiketOnEki,
  varsayilanBaslik,
  etiketler,
  alanlar,
  etiketDuzenleyebilir,
  onKaydet,
  children,
  duz = false,
  satirAlti,
  satirEkle,
}: {
  etiketOnEki: string; // ör. "dosya-detay.dosya-bilgileri"
  varsayilanBaslik: string;
  etiketler: Record<string, string>;
  alanlar: KartAlani[];
  etiketDuzenleyebilir: boolean;
  onKaydet?: (degerler: Record<string, string>) => Promise<void>;
  children?: React.ReactNode;
  // true: ayri cam kart yerine ortak bir kartin icinde ince ayiracli bolum olarak cizilir.
  duz?: boolean;
  // Satır anahtarına göre: satırın hemen altında görünen ek içerik, ve satır açıkken gösterilen "kutu ekle".
  satirAlti?: Record<string, React.ReactNode>;
  satirEkle?: Record<string, React.ReactNode>;
}) {
  const router = useRouter();
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [bekliyor, startTransition] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [yeniEtiketler, setYeniEtiketler] = useState<Record<string, string>>({});
  const [yeniDegerler, setYeniDegerler] = useState<Record<string, string>>({});

  const baslikAnahtari = `${etiketOnEki}.baslik`;
  const alanAnahtari = (a: string) => `${etiketOnEki}.alan.${a}`;
  const gecerliBaslik = etiketler[baslikAnahtari] ?? varsayilanBaslik;
  const gecerliEtiket = (a: KartAlani) => etiketler[alanAnahtari(a.anahtar)] ?? a.varsayilanEtiket;
  const duzenlenebilirDeger = alanlar.some((a) => a.tip !== "salt") && Boolean(onKaydet);

  // Satıra dokununca yalnız o alan açılır (yerinde düzenleme).
  const [tekAlan, setTekAlan] = useState<string | null>(null);
  const [tekDeger, setTekDeger] = useState("");
  const [sonDegisiklik, setSonDegisiklik] = useState<{ etiket: string; eski: Record<string, string> } | null>(null);

  const bosMu = (a: KartAlani) => typeof a.gosterim === "string" && (a.gosterim.trim() === "" || a.gosterim.trim() === "—");
  const satirdaDuzenlenir = (a: KartAlani) => a.tip !== "salt" && Boolean(onKaydet);
  // Düzenlenebilir boş alanlar da satır olarak görünür ("+ ekle"); yalnız salt okunur boşlar özetlenir.
  const dolular = duz ? alanlar.filter((a) => !bosMu(a) || satirdaDuzenlenir(a)) : alanlar;
  const bosAlanlar = duz ? alanlar.filter((a) => bosMu(a) && !satirdaDuzenlenir(a)) : [];

  function satirAc(a: KartAlani) {
    setHata(null);
    setTekDeger(a.deger ?? "");
    setTekAlan(a.anahtar);
  }

  function satirKaydet(a: KartAlani) {
    if (!onKaydet) return;
    if (tekDeger === (a.deger ?? "")) return setTekAlan(null);
    const eski: Record<string, string> = { [a.anahtar]: a.deger ?? "" };
    // Tür değişince sunucu Yargı Kolu'nu temizleyebilir; geri alırken o da dönsün.
    const kol = alanlar.find((x) => x.anahtar === "yargiKoluId");
    if (a.anahtar === "turId" && kol?.deger) eski.yargiKoluId = kol.deger;
    setHata(null);
    startTransition(async () => {
      try {
        await onKaydet({ [a.anahtar]: tekDeger });
        setSonDegisiklik({ etiket: gecerliEtiket(a), eski });
        setTekAlan(null);
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
      }
    });
  }

  function geriAl() {
    if (!onKaydet || !sonDegisiklik) return;
    setHata(null);
    startTransition(async () => {
      try {
        await onKaydet(sonDegisiklik.eski);
        setSonDegisiklik(null);
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Geri alınamadı.");
      }
    });
  }

  function ac() {
    setHata(null);
    setTekAlan(null);
    setSonDegisiklik(null);
    setYeniEtiketler({
      [baslikAnahtari]: gecerliBaslik,
      ...Object.fromEntries(alanlar.map((a) => [alanAnahtari(a.anahtar), gecerliEtiket(a)])),
    });
    setYeniDegerler(
      Object.fromEntries(alanlar.filter((a) => a.tip !== "salt").map((a) => [a.anahtar, a.deger ?? ""])),
    );
    setDuzenleniyor(true);
  }

  function kaydet() {
    setHata(null);
    startTransition(async () => {
      try {
        if (etiketDuzenleyebilir) {
          const varsayilanlar: Record<string, string> = {
            [baslikAnahtari]: varsayilanBaslik,
            ...Object.fromEntries(alanlar.map((a) => [alanAnahtari(a.anahtar), a.varsayilanEtiket])),
          };
          const degisenler: Record<string, string> = {};
          for (const [anahtar, metin] of Object.entries(yeniEtiketler)) {
            const mevcut = etiketler[anahtar] ?? varsayilanlar[anahtar];
            if (metin.trim() === mevcut) continue;
            // Varsayilana geri donuldu ya da bos birakildi: kaydi sil.
            degisenler[anahtar] = metin.trim() === varsayilanlar[anahtar] ? "" : metin;
          }
          if (Object.keys(degisenler).length > 0) await etiketleriKaydet(degisenler);
        }
        if (onKaydet) {
          const degisenDegerler: Record<string, string> = {};
          for (const a of alanlar) {
            if (a.tip === "salt") continue;
            if ((yeniDegerler[a.anahtar] ?? "") !== (a.deger ?? "")) {
              degisenDegerler[a.anahtar] = yeniDegerler[a.anahtar] ?? "";
            }
          }
          if (Object.keys(degisenDegerler).length > 0) await onKaydet(degisenDegerler);
        }
        setDuzenleniyor(false);
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
      }
    });
  }

  return (
    <div className={duz ? "glass mb-3 rounded-2xl p-4 sm:p-5" : "glass mb-4 rounded-2xl p-4 sm:p-5"}>
      <div className={`flex items-center justify-between gap-2 ${duz && !duzenleniyor ? "mb-3" : "mb-4"}`}>
        {duzenleniyor && etiketDuzenleyebilir ? (
          <input
            value={yeniEtiketler[baslikAnahtari] ?? ""}
            onChange={(e) => setYeniEtiketler((o) => ({ ...o, [baslikAnahtari]: e.target.value }))}
            aria-label="Kart başlığı"
            className="w-full rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-xs font-semibold uppercase tracking-wide text-white outline-none focus:border-[var(--accent)]"
          />
        ) : (
          <h3 className={`text-xs font-semibold uppercase ${duz ? "tracking-[0.14em] text-white/85" : "tracking-widest text-white/50"}`}>{gecerliBaslik}</h3>
        )}
        {!duzenleniyor && (etiketDuzenleyebilir || duzenlenebilirDeger) && (
          <button
            type="button"
            onClick={ac}
            className={`shrink-0 rounded-full px-2.5 py-1 text-sm hover:bg-white/10 hover:text-white ${duz ? "bg-white/[0.07] text-white/75" : "text-white/65"}`}
          >
            Paneli düzenle
          </button>
        )}
      </div>

      {duz && !duzenleniyor ? (
        <>
          <div className={`-mx-4 overflow-hidden border-white/[0.08] sm:-mx-5 ${dolular.length > 0 ? "border-y" : ""}`}>
            {dolular.map((a) => (
              <Fragment key={a.anahtar}>
              {tekAlan === a.anahtar ? (
                <div
                  className="border-b border-l-2 border-b-white/[0.06] border-l-[var(--link)] bg-black/20 px-4 py-2 last:border-b-0 sm:px-5"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setTekAlan(null);
                    if (e.key === "Enter" && a.tip !== "cokSatir") {
                      e.preventDefault();
                      satirKaydet(a);
                    }
                  }}
                >
                  <p className="mb-1 text-xs font-medium text-[#8fb4e8]">{gecerliEtiket(a)}</p>
                  {a.tip === "cokSatir" ? (
                    <MetinAlani autoFocus rows={4} value={tekDeger} onChange={(e) => setTekDeger(e.target.value)} />
                  ) : a.tip === "secim" ? (
                    <Secim autoFocus value={tekDeger} onChange={(e) => setTekDeger(e.target.value)}>
                      {a.secenekler?.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </Secim>
                  ) : (
                    <Girdi autoFocus type={a.tip === "tarih" ? "date" : "text"} value={tekDeger} onChange={(e) => setTekDeger(e.target.value)} />
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Dugme type="button" boyut="kompakt" onClick={() => satirKaydet(a)} disabled={bekliyor}>
                      Kaydet
                    </Dugme>
                    <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => setTekAlan(null)} disabled={bekliyor}>
                      Vazgeç
                    </Dugme>
                  </div>
                  {satirEkle?.[a.anahtar]}
                </div>
              ) : (
                <div
                  onClick={(e) => {
                    if (satirdaDuzenlenir(a) && !(e.target as HTMLElement).closest("a,button")) satirAc(a);
                  }}
                  className={`group grid grid-cols-1 gap-x-4 border-b border-white/[0.06] px-4 py-1.5 last:border-b-0 sm:grid-cols-[minmax(7.5rem,10rem)_minmax(0,1fr)] sm:px-5 ${satirdaDuzenlenir(a) ? "cursor-pointer hover:bg-white/[0.05]" : ""}`}
                >
                  <p className="pt-0.5 text-xs font-medium text-[#8fb4e8] sm:text-sm">{gecerliEtiket(a)}</p>
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 break-words text-base font-semibold text-white">
                      {satirdaDuzenlenir(a) && bosMu(a) ? <span className="text-sm font-medium text-[#ffb86b]">+ ekle</span> : a.gosterim}
                    </div>
                    {satirdaDuzenlenir(a) && (
                      <button type="button" onClick={() => satirAc(a)} aria-label={`${gecerliEtiket(a)} düzenle`} className="shrink-0 px-1 text-sm text-white/35 group-hover:text-[var(--link)]">
                        ✎
                      </button>
                    )}
                  </div>
                </div>
              )}
              {satirAlti?.[a.anahtar]}
              </Fragment>
            ))}
          </div>
          {bosAlanlar.length > 0 && (
            <p className="mt-2 text-xs text-white/45" title={bosAlanlar.map((a) => gecerliEtiket(a)).join(", ")}>
              {bosAlanlar.length} boş alan
              {duzenlenebilirDeger && (
                <>
                  {" · "}
                  <button type="button" onClick={ac} className="text-[#8fb4e8] hover:underline">
                    doldur
                  </button>
                </>
              )}
            </p>
          )}
        </>
      ) : (
      <div className={`grid grid-cols-2 gap-x-4 sm:gap-x-6 ${duz ? "gap-y-2 sm:gap-y-2.5" : "gap-y-3"} sm:grid-cols-2 xl:grid-cols-3`}>
      {alanlar.map((a) => (
        <div
          key={a.anahtar}
          className={`min-w-0 text-base font-medium ${a.tip === "salt" || a.tip === "cokSatir" || duzenleniyor ? "col-span-2 sm:col-span-2 xl:col-span-3" : typeof a.gosterim === "string" && a.gosterim.length > 20 ? "col-span-2 sm:col-span-1" : ""}`}
        >
          {duzenleniyor ? (
            <>
              {etiketDuzenleyebilir ? (
                <input
                  value={yeniEtiketler[alanAnahtari(a.anahtar)] ?? ""}
                  onChange={(e) => setYeniEtiketler((o) => ({ ...o, [alanAnahtari(a.anahtar)]: e.target.value }))}
                  aria-label={`${a.varsayilanEtiket} etiketi`}
                  className="mb-1 w-full rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-xs text-white/70 outline-none focus:border-[var(--accent)]"
                />
              ) : (
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#8fb4e8]">
                  {gecerliEtiket(a)}
                </p>
              )}
              {a.tip === "salt" ? (
                <div className="text-white/80">{a.gosterim}</div>
              ) : a.tip === "cokSatir" ? (
                <MetinAlani
                  rows={3}
                  value={yeniDegerler[a.anahtar] ?? ""}
                  onChange={(e) => setYeniDegerler((o) => ({ ...o, [a.anahtar]: e.target.value }))}
                />
              ) : a.tip === "secim" ? (
                <Secim
                  value={yeniDegerler[a.anahtar] ?? ""}
                  onChange={(e) => setYeniDegerler((o) => ({ ...o, [a.anahtar]: e.target.value }))}
                >
                  {a.secenekler?.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Secim>
              ) : (
                <Girdi
                  type={a.tip === "tarih" ? "date" : "text"}
                  value={yeniDegerler[a.anahtar] ?? ""}
                  onChange={(e) => setYeniDegerler((o) => ({ ...o, [a.anahtar]: e.target.value }))}
                />
              )}
            </>
          ) : (
            <>
              <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-[#8fb4e8]">
                {gecerliEtiket(a)}
              </p>
              <div className="text-white">{a.gosterim}</div>
            </>
          )}
        </div>
      ))}
      </div>
      )}

      {children}

      {!duzenleniyor && sonDegisiklik && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/60">
          {sonDegisiklik.etiket} kaydedildi.
          <button type="button" onClick={geriAl} disabled={bekliyor} className="font-semibold text-[var(--link)] hover:underline">
            ↶ Geri al
          </button>
        </p>
      )}
      {!duzenleniyor && hata && <p className="mt-2 text-sm text-[#ff7a70]">{hata}</p>}

      {duzenleniyor && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Dugme type="button" boyut="kompakt" onClick={kaydet} disabled={bekliyor}>
            Kaydet
          </Dugme>
          <Dugme
            type="button"
            varyant="ikincil"
            boyut="kompakt"
            onClick={() => setDuzenleniyor(false)}
            disabled={bekliyor}
          >
            Vazgeç
          </Dugme>
          {!etiketDuzenleyebilir && (
            <span className="text-xs text-white/40">Başlık ve etiketleri yalnızca yönetici değiştirebilir.</span>
          )}
          {hata && <span className="text-sm text-[#ff7a70]">{hata}</span>}
        </div>
      )}
    </div>
  );
}
