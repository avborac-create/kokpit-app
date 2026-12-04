"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BirimSecici } from "./birim-secici";
import { gorevsizlikGeriAl, gorevsizlikKaydet, type BirimGecmisKaydi } from "../lib/gorevsizlik-actions";

const tipAdi = { GOREVSIZLIK: "Görevsizlik", YETKISIZLIK: "Yetkisizlik" } as const;
const gun = (t: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul" }).format(new Date(t));
const yer = (birim: string | null, no: string | null) => `${birim ?? "mahkeme yok"} · ${no ?? "esas no yok"}`;

const alanSinifi =
  "w-full rounded-lg border border-white/20 bg-black/20 px-3 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const dugmeSinifi = "rounded-full border border-white/30 px-3 py-1 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40";

export function GorevsizlikKarti({
  dosyaId,
  gecmis,
  birimAdi,
  dosyaNo,
  birimler,
}: {
  dosyaId: string;
  gecmis: BirimGecmisKaydi[];
  birimAdi: string | null;
  dosyaNo: string | null;
  birimler: string[];
}) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [form, setForm] = useState<{ duzeltilen: BirimGecmisKaydi | null } | null>(null);
  const [kartDegisti, setKartDegisti] = useState(true);
  const [geriOnay, setGeriOnay] = useState(false);
  const [hata, setHata] = useState("");

  const aktifler = gecmis.filter((k) => !k.iptal);
  const iptaller = gecmis.filter((k) => k.iptal);
  const son = aktifler.at(-1);
  const d = form?.duzeltilen ?? null;

  function ac(duzeltilen: BirimGecmisKaydi | null) {
    setHata("");
    setGeriOnay(false);
    setKartDegisti(duzeltilen?.kartDegisti ?? true);
    setForm({ duzeltilen });
  }

  function kaydet(fd: FormData) {
    const al = (a: string) => String(fd.get(a) ?? "");
    setHata("");
    basla(async () => {
      const sonuc = await gorevsizlikKaydet(
        dosyaId,
        {
          tip: al("tip") as BirimGecmisKaydi["tip"],
          kartDegisti,
          birim: al("birimAdi"),
          dosyaNo: al("dosyaNo"),
          kararTarihi: al("kararTarihi"),
          kesinlesmeTarihi: al("kesinlesmeTarihi"),
          gondermeTalebiTarihi: al("gondermeTalebiTarihi"),
        },
        d?.id ?? null,
      );
      if (sonuc.hata) {
        setHata(sonuc.hata);
        return;
      }
      setForm(null);
      router.refresh();
    });
  }

  function geriAl(id: string) {
    setHata("");
    basla(async () => {
      const sonuc = await gorevsizlikGeriAl(dosyaId, id);
      setGeriOnay(false);
      if (sonuc.hata) setHata(sonuc.hata);
      else router.refresh();
    });
  }

  // Duzeltmede kayittan onceki kart hali gosterilir.
  const onceBirim = d?.kartDegisti ? d.eskiBirim : birimAdi;
  const onceNo = d?.kartDegisti ? d.eskiDosyaNo : dosyaNo;
  const varsayilanBirim = d ? (kartDegisti === d.kartDegisti ? ((d.kartDegisti ? d.yeniBirim : d.eskiBirim) ?? "") : "") : "";
  const varsayilanNo = d ? (kartDegisti === d.kartDegisti ? ((d.kartDegisti ? d.yeniDosyaNo : d.eskiDosyaNo) ?? "") : "") : "";

  return (
    <div className="mb-3">
      {aktifler.map((k) => (
        <div key={k.id} className="mb-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/70">
          <p>
            <b className="text-white">{tipAdi[k.tip]}</b>
            {k.kararTarihi ? ` · karar ${gun(k.kararTarihi)}` : ""}
          </p>
          <p className="break-words">
            {yer(k.eskiBirim, k.eskiDosyaNo)} <span aria-hidden>→</span> <b className="text-white">{yer(k.yeniBirim, k.yeniDosyaNo)}</b>
          </p>
          <p className="text-white/50">
            {k.kesinlesmeTarihi ? `Kesinleşme/tebliğ ${gun(k.kesinlesmeTarihi)} · ` : ""}
            {k.gondermeTalebiTarihi ? `Gönderme talebi ${gun(k.gondermeTalebiTarihi)} · ` : ""}
            {k.kim}, {gun(k.tarih)}
          </p>
          {k.id === son?.id && !form && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {geriOnay ? (
                <>
                  <span className="text-amber-100">
                    {k.kartDegisti ? "Karttaki mahkeme ve esas eski hâline dönecek." : "Bu geçmiş kaydı iptal edilecek."}
                  </span>
                  <button type="button" disabled={bekliyor} onClick={() => geriAl(k.id)} className={dugmeSinifi}>Evet, geri al</button>
                  <button type="button" onClick={() => setGeriOnay(false)} className={dugmeSinifi}>Vazgeç</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => ac(k)} className={dugmeSinifi}>Düzelt</button>
                  <button type="button" onClick={() => setGeriOnay(true)} className={dugmeSinifi}>Geri al</button>
                </>
              )}
            </div>
          )}
        </div>
      ))}

      {!form ? (
        <button type="button" onClick={() => ac(null)} className="text-xs font-semibold text-[var(--link)] hover:underline">
          + Görevsizlik / Yetkisizlik işle
        </button>
      ) : (
        <form
          key={d?.id ?? "yeni"}
          onSubmit={(e) => {
            e.preventDefault();
            kaydet(new FormData(e.currentTarget));
          }}
          className="space-y-3 rounded-2xl border border-[var(--accent)]/30 bg-white/[0.03] p-3 text-sm text-white/80"
        >
          <p className="font-bold text-white">{d ? "Kaydı düzelt" : "Görevsizlik / Yetkisizlik"}</p>
          <p className="text-xs text-white/60">
            Dava aynı dosyada sürer. Karttaki bilgi: <b className="text-white">{yer(onceBirim, onceNo)}</b>
          </p>
          <fieldset className="space-y-1 text-xs">
            <label className="flex gap-2">
              <input type="radio" checked={kartDegisti} onChange={() => setKartDegisti(true)} />
              Karttaki mahkeme ESKİ; yeni mahkemeyi gireceğim
            </label>
            <label className="flex gap-2">
              <input type="radio" checked={!kartDegisti} onChange={() => setKartDegisti(false)} />
              Karttaki mahkeme zaten YENİ; eski mahkemeyi gireceğim
            </label>
          </fieldset>
          <label className="block text-xs">
            Karar türü
            <select name="tip" defaultValue={d?.tip ?? "GOREVSIZLIK"} className={alanSinifi}>
              <option value="GOREVSIZLIK">Görevsizlik</option>
              <option value="YETKISIZLIK">Yetkisizlik</option>
            </select>
          </label>
          <div className="text-xs">
            {kartDegisti ? "Yeni mahkeme" : "Eski mahkeme"}
            <BirimSecici key={`${kartDegisti}`} birimler={birimler} varsayilan={varsayilanBirim} />
          </div>
          <label className="block text-xs">
            {kartDegisti ? "Yeni esas no (henüz yoksa boş bırakın)" : "Eski esas no"}
            <input key={`${kartDegisti}`} name="dosyaNo" defaultValue={varsayilanNo} placeholder="ör. 2026/423 Esas" className={alanSinifi} />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs">
              Karar tarihi
              <input type="date" name="kararTarihi" defaultValue={d?.kararTarihi ?? ""} className={alanSinifi} />
            </label>
            <label className="block text-xs">
              Kesinleşme / tebliğ
              <input type="date" name="kesinlesmeTarihi" defaultValue={d?.kesinlesmeTarihi ?? ""} className={alanSinifi} />
            </label>
            <label className="block text-xs">
              Gönderme talebi
              <input type="date" name="gondermeTalebiTarihi" defaultValue={d?.gondermeTalebiTarihi ?? ""} className={alanSinifi} />
            </label>
          </div>
          <p className="text-xs text-white/50">
            Yeni esas no yoksa takip görevi açılır. Karar ve dilekçeyi dosyanın evrak bölümüne ekleyin.
          </p>
          <div className="flex gap-2">
            <button type="submit" disabled={bekliyor} className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[#0b1d36] disabled:opacity-50">
              {bekliyor ? "Kaydediliyor…" : "Kaydet"}
            </button>
            <button type="button" onClick={() => setForm(null)} className={dugmeSinifi}>Vazgeç</button>
          </div>
        </form>
      )}
      {hata && <p className="mt-2 text-xs text-[#ff7a70]">{hata}</p>}
      {iptaller.length > 0 && (
        <details className="mt-1 text-xs text-white/40">
          <summary className="cursor-pointer">İptal edilen kayıtlar ({iptaller.length})</summary>
          {iptaller.map((k) => (
            <p key={k.id} className="mt-1 break-words">
              <s>{tipAdi[k.tip]}: {yer(k.eskiBirim, k.eskiDosyaNo)} → {yer(k.yeniBirim, k.yeniDosyaNo)}</s>{" "}
              {k.iptal!.neden === "duzeltildi" ? "düzeltildi" : "geri alındı"}: {k.iptal!.kim}, {gun(k.iptal!.tarih)}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
