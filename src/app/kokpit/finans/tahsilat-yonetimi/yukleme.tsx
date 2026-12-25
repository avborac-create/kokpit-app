"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { HesapSecenegi } from "@/core/hesap/hesaplar";
import { Dugme } from "@/core/ui/button";
import { Alan, Etiket, Girdi } from "@/core/ui/form";
import { HesapSecici } from "@/core/ui/hesap-secici";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { elleEkle, yuklemeGeriAl, yuklemeKaydet, yuklemeOnizle, type YuklemeOnizlemesi } from "@/modules/tahsilat/lib/actions";
import { ALANLAR, ALAN_ETIKETI, type AlanAdi, type Esleme } from "@/modules/tahsilat/lib/tipler";
import { gun, tl } from "./bicim";

const SECIM = "w-full rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]";

export function YuklemeFormu({ hesaplar, kapat, bildir }: { hesaplar: HesapSecenegi[]; kapat: () => void; bildir: (m: string) => void }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [dosya, setDosya] = useState<File | null>(null);
  const [hesapId, setHesapId] = useState((hesaplar.find((h) => h.varsayilanMi) ?? hesaplar[0])?.id ?? "");
  const [o, setO] = useState<YuklemeOnizlemesi | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [sutunlarAcik, setSutunlarAcik] = useState(false);
  const sira = useRef(0);

  const form = (d: File, h: string, e?: Esleme) => {
    const fd = new FormData();
    fd.set("dosya", d);
    fd.set("hesapId", h);
    if (e) fd.set("esleme", JSON.stringify(e));
    return fd;
  };
  function onizle(d: File, h: string, e?: Esleme) {
    const no = ++sira.current;
    setHata(null);
    basla(async () => {
      const s = await yuklemeOnizle(form(d, h, e));
      if (no !== sira.current) return;
      if ("hata" in s) {
        setO(null);
        setHata(s.hata);
        return;
      }
      setO(s);
      if (!s.yeterli) setSutunlarAcik(true);
    });
  }
  function kaydet() {
    if (!dosya || !o) return;
    basla(async () => {
      const s = await yuklemeKaydet(form(dosya, hesapId, o.esleme));
      if (s.hata) return setHata(s.hata);
      bildir(s.mesaj ?? "Eklendi.");
      kapat();
      router.refresh();
    });
  }
  function sutunSec(alan: AlanAdi, deger: string) {
    if (!dosya || !o) return;
    const e: Esleme = { ...o.esleme };
    if (deger === "") delete e[alan];
    else e[alan] = Number(deger);
    onizle(dosya, hesapId, e);
  }

  return (
    <section className="glass mb-4 rounded-2xl p-4">
      <h2 className="mb-3 font-semibold text-white">Banka listesi yükle</h2>
      <Alan>
        <Etiket htmlFor="ty-hesap">Hangi hesabın listesi</Etiket>
        <select
          id="ty-hesap"
          className={SECIM}
          value={hesapId}
          onChange={(e) => {
            setHesapId(e.target.value);
            if (dosya) onizle(dosya, e.target.value, o?.esleme);
          }}
        >
          {hesaplar.map((h) => (
            <option key={h.id} value={h.id}>
              {h.ad}
            </option>
          ))}
        </select>
      </Alan>
      <Alan>
        <Etiket htmlFor="ty-dosya">Bankadan indirdiğiniz liste (Excel ya da CSV)</Etiket>
        <input
          id="ty-dosya"
          type="file"
          accept=".xlsx,.xls,.csv,.txt"
          className="block w-full text-sm text-white/80 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-4 file:py-2 file:text-sm file:text-white"
          onChange={(e) => {
            const d = e.target.files?.[0] ?? null;
            setDosya(d);
            setO(null);
            setSutunlarAcik(false);
            if (d) onizle(d, hesapId);
          }}
        />
      </Alan>
      {hata && (
        <p role="alert" className="mb-3 text-sm text-[#ff9b92]">
          {hata}
        </p>
      )}
      {bekliyor && !o && <p className="mb-3 text-sm text-white/60">Liste okunuyor…</p>}
      {o && (
        <div className="mb-3">
          {o.yeterli ? (
            <>
              <p className="text-sm text-white">
                <b>{o.yeni} yeni ödeme</b>, toplam <b className="tabular-nums">{tl(o.yeniToplam)}</b>
                {o.ilkTarih && o.sonTarih && ` · ${gun(o.ilkTarih)}${o.sonTarih !== o.ilkTarih ? ` – ${gun(o.sonTarih)}` : ""}`}
              </p>
              <p className="mt-1 text-xs text-white/55">
                {[o.tekrar > 0 && `${o.tekrar} satır daha önce yüklenmiş, atlanacak`, o.cikan > 0 && `${o.cikan} satır gelen para değil, atlanacak`].filter(Boolean).join(" · ")}
              </p>
              {o.yonBilinmiyor && <p className="mt-1 text-xs text-[#f2b04c]">Listede paranın yönü (gelen / giden) yazmıyor; bütün tutarlar gelen para sayıldı. Aşağıdaki örnekleri kontrol edin.</p>}
              {o.okunamayan.length > 0 && (
                <details className="mt-1 text-xs text-[#f2b04c]">
                  <summary className="cursor-pointer">{o.okunamayan.length} satırın tarihi ya da tutarı okunamadı, eklenmeyecek</summary>
                  <ul className="mt-1 text-white/60">
                    {o.okunamayan.slice(0, 20).map((x) => (
                      <li key={x.satir}>
                        {x.satir}. satır: {x.metin}
                      </li>
                    ))}
                    {o.okunamayan.length > 20 && <li>ve {o.okunamayan.length - 20} satır daha</li>}
                  </ul>
                </details>
              )}
              {o.ornekler.length > 0 && (
                <ul className="mt-2 divide-y divide-white/10 rounded-xl border border-white/10 px-3">
                  {o.ornekler.map((s, i) => (
                    <li key={i} className="flex flex-wrap justify-between gap-x-3 py-1.5 text-xs text-white/70">
                      <span className="min-w-0 flex-1 basis-52 break-words">
                        {gun(s.tarih)} {s.saat ?? ""} · {[s.gonderen, s.aciklama].filter(Boolean).join(" · ") || "gönderen ve açıklama okunamadı"}
                      </span>
                      <b className="whitespace-nowrap tabular-nums text-white">{tl(s.tutar)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="text-sm text-[#f2b04c]">Sütunları tanıyamadım. Tarih ile tutar (ya da gelen para) sütununu seçin; aynı biçimdeki listelerde bir daha sorulmaz.</p>
          )}
          <button type="button" className="mt-2 text-xs text-[#8fd8ff] hover:underline" aria-expanded={sutunlarAcik} onClick={() => setSutunlarAcik((x) => !x)}>
            {sutunlarAcik ? "Sütun seçimini gizle" : "Yanlış okunduysa sütunları düzelt"}
          </button>
          {sutunlarAcik && (
            <div className="mt-2 flex max-w-md flex-col gap-2">
              {ALANLAR.map((a) => (
                <label key={a} className="text-xs text-white/60">
                  {ALAN_ETIKETI[a]}
                  <select className={`${SECIM} mt-1`} value={o.esleme[a] ?? ""} disabled={bekliyor} onChange={(e) => sutunSec(a, e.target.value)}>
                    <option value="">Listede yok</option>
                    {o.sutunlar.map((s, i) => (
                      <option key={i} value={i}>
                        {s.ad}
                        {s.ornek ? ` (örnek: ${s.ornek})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Dugme type="button" disabled={bekliyor || !o?.yeterli || !o.ilkTarih} onClick={kaydet}>
          {bekliyor && o ? "Bekleyin…" : "Taslak tabloya ekle"}
        </Dugme>
        <Dugme type="button" varyant="ikincil" onClick={kapat}>
          Vazgeç
        </Dugme>
      </div>
    </section>
  );
}

export function ElleEkleFormu({ hesaplar, kapat, bildir }: { hesaplar: HesapSecenegi[]; kapat: () => void; bildir: (m: string) => void }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  return (
    <form
      className="glass mb-4 rounded-2xl p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        basla(async () => {
          const s = await elleEkle(fd);
          if (s.hata) return setHata(s.hata);
          bildir(s.mesaj ?? "Eklendi.");
          kapat();
          router.refresh();
        });
      }}
    >
      <h2 className="mb-1 font-semibold text-white">Elle ödeme ekle</h2>
      <p className="mb-3 text-xs text-white/55">Banka listesinde olmayan nakit, çek ya da başka banka tahsilatı için.</p>
      <div className="max-w-md">
        <Alan>
          <Etiket htmlFor="ee-tarih">Tarih</Etiket>
          <Girdi id="ee-tarih" name="tarih" type="date" required />
        </Alan>
        <Alan>
          <Etiket htmlFor="ee-tutar">Tutar</Etiket>
          <ParaGirdisi id="ee-tutar" name="tutar" required className="alan-bmw" />
        </Alan>
        <Alan>
          <Etiket htmlFor="ee-hesap">Paranın geldiği hesap</Etiket>
          <HesapSecici id="ee-hesap" hesaplar={hesaplar} bosSecenek="Hesap seçin" required />
        </Alan>
        <Alan>
          <Etiket htmlFor="ee-gonderen">Gönderen</Etiket>
          <Girdi id="ee-gonderen" name="gonderen" maxLength={200} />
        </Alan>
        <Alan>
          <Etiket htmlFor="ee-aciklama">Açıklama</Etiket>
          <Girdi id="ee-aciklama" name="aciklama" maxLength={1000} />
        </Alan>
      </div>
      {hata && (
        <p role="alert" className="mb-3 text-sm text-[#ff9b92]">
          {hata}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Dugme disabled={bekliyor}>{bekliyor ? "Ekleniyor…" : "Taslak tabloya ekle"}</Dugme>
        <Dugme type="button" varyant="ikincil" onClick={kapat}>
          Vazgeç
        </Dugme>
      </div>
    </form>
  );
}

type Yukleme = { id: string; dosyaAdi: string; hesap: string; satirSayisi: number; tekrarSayisi: number; ilkTarih: string | null; sonTarih: string | null; kullaniciAdi: string; tarih: string; geriAlan: string | null };

export function Yuklemeler({ yuklemeler, yetkili }: { yuklemeler: Yukleme[]; yetkili: boolean }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [onay, setOnay] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  if (yuklemeler.length === 0) return null;
  return (
    <details className="glass mt-6 rounded-2xl p-4">
      <summary className="cursor-pointer text-sm font-semibold text-white">Yüklenen listeler</summary>
      {mesaj && <p className="mt-2 text-sm text-[#f2b04c]">{mesaj}</p>}
      <ul className="mt-2 divide-y divide-white/10">
        {yuklemeler.map((y) => (
          <li key={y.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className={`min-w-0 flex-1 basis-60 break-words ${y.geriAlan ? "text-white/40" : "text-white/85"}`}>
              {y.dosyaAdi} · {y.satirSayisi} yeni{y.tekrarSayisi > 0 ? `, ${y.tekrarSayisi} tekrar` : ""}
              <span className="block text-xs text-white/50">
                {y.hesap}
                {y.ilkTarih && y.sonTarih ? ` · ${gun(y.ilkTarih)} – ${gun(y.sonTarih)}` : ""} · {y.kullaniciAdi}, {new Date(y.tarih).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" })}
                {y.geriAlan ? ` · ${y.geriAlan} geri aldı` : ""}
              </span>
            </span>
            {yetkili && !y.geriAlan && (
              <Dugme
                varyant={onay === y.id ? "tehlike" : "ikincil"}
                boyut="kompakt"
                disabled={bekliyor}
                onBlur={() => setOnay(null)}
                onClick={() =>
                  onay !== y.id
                    ? setOnay(y.id)
                    : basla(async () => {
                        const s = await yuklemeGeriAl(y.id);
                        setMesaj(s.hata ?? s.mesaj ?? null);
                        setOnay(null);
                        router.refresh();
                      })
                }
              >
                {onay === y.id ? "Emin misiniz? Geri al" : "Yüklemeyi geri al"}
              </Dugme>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
