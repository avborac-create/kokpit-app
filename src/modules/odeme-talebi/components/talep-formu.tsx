"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alan, Etiket, Girdi, Secim } from "@/core/ui/form";
import { Dugme } from "@/core/ui/button";
import { gonderildiIsaretle, talepDuzelt, talepOlustur } from "../lib/actions";
import { KALEM_ONERILERI, YOL_SECENEKLERI, tlYaz, toplamHesapla, type TalepGirdisi, type TalepKalemiGirdisi } from "../lib/ortak";

export type HesapSecenegi = { id: string; etiket: string; metin: string };

const bos = (): TalepKalemiGirdisi => ({ dosyaTuru: "", masrafCesidi: "", dosyaNo: "", iadeVar: false, tutar: 0 });

// Dosyadan bağımsız "Müvekkil Ödeme Talebi" formu (yeni talep ya da mevcut talebin düzeltilmesi).
export function TalepFormu({
  musteriId,
  musteriAdi,
  hesaplar,
  kullanicilar,
  irtibatlar,
  varsayilanIsteyenId,
  duzeltilecek,
}: {
  musteriId: string;
  musteriAdi: string;
  hesaplar: HesapSecenegi[];
  kullanicilar: { id: string; ad: string }[];
  irtibatlar: string[];
  varsayilanIsteyenId: string;
  duzeltilecek?: { id: string; deger: Omit<TalepGirdisi, "musteriId"> };
}) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  const [tarih, setTarih] = useState(duzeltilecek?.deger.talepTarihi ?? new Date().toISOString().slice(0, 10));
  const [karsiTaraf, setKarsiTaraf] = useState(duzeltilecek?.deger.karsiTaraf ?? "");
  const [konu, setKonu] = useState(duzeltilecek?.deger.konu ?? "");
  const [istenenKisi, setIstenenKisi] = useState(duzeltilecek?.deger.istenenKisi ?? "");
  const [isteyenId, setIsteyenId] = useState(duzeltilecek?.deger.isteyenId || varsayilanIsteyenId);
  const [zatenGonderildi, setZatenGonderildi] = useState(false);
  const [gTarih, setGTarih] = useState(new Date().toISOString().slice(0, 10));
  const [yol, setYol] = useState<string>("WhatsApp");
  const [hTarih, setHTarih] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 3); return d.toISOString().slice(0, 10); });
  const [hesapMetni, setHesapMetni] = useState(duzeltilecek?.deger.hesapMetni ?? hesaplar[0]?.metin ?? "");
  const [kalemler, setKalemler] = useState<TalepKalemiGirdisi[]>(duzeltilecek?.deger.kalemler.length ? duzeltilecek.deger.kalemler : [bos()]);

  const guncelle = (i: number, p: Partial<TalepKalemiGirdisi>) => setKalemler((l) => l.map((k, j) => (j === i ? { ...k, ...p } : k)));
  const yekun = toplamHesapla(kalemler);

  function kaydet() {
    setHata("");
    const girdi: TalepGirdisi = { musteriId, talepTarihi: tarih, karsiTaraf, konu, hesapMetni, istenenKisi, isteyenId, kalemler };
    basla(async () => {
      try {
        const id = duzeltilecek ? (await talepDuzelt(duzeltilecek.id, girdi), duzeltilecek.id) : await talepOlustur(girdi);
        if (!duzeltilecek && zatenGonderildi) await gonderildiIsaretle(id, gTarih, yol, hTarih || null);
        router.push(`/kokpit/odeme-talebi/${id}`);
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
      }
    });
  }

  return (
    <div className="glass rounded-2xl p-5">
      <div className="grid gap-x-4 sm:grid-cols-3">
        <Alan><Etiket>Müvekkil</Etiket><Girdi value={musteriAdi} readOnly /></Alan>
        <Alan><Etiket htmlFor="ot-tarih">Talep tarihi</Etiket><Girdi id="ot-tarih" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} /></Alan>
        <Alan><Etiket htmlFor="ot-karsi">Karşı taraf(lar)</Etiket><Girdi id="ot-karsi" value={karsiTaraf} onChange={(e) => setKarsiTaraf(e.target.value)} placeholder="Birden fazlaysa virgülle ayırın" /></Alan>
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Alan>
          <Etiket htmlFor="ot-kisi">Kimden istendi (müvekkil adına ilgilenen kişi)</Etiket>
          <Girdi id="ot-kisi" list="ot-irtibat" value={istenenKisi} onChange={(e) => setIstenenKisi(e.target.value)} placeholder="Ör. müvekkilin yetkilisi ya da muhasebe sorumlusu" />
          <datalist id="ot-irtibat">{irtibatlar.map((x) => <option key={x} value={x} />)}</datalist>
        </Alan>
        <Alan>
          <Etiket htmlFor="ot-isteyen">Kim istiyor (büro)</Etiket>
          <Secim id="ot-isteyen" value={isteyenId} onChange={(e) => setIsteyenId(e.target.value)}>
            {kullanicilar.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </Secim>
        </Alan>
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Alan><Etiket htmlFor="ot-konu">Konu (dekont açıklamasına da gider)</Etiket><Girdi id="ot-konu" value={konu} onChange={(e) => setKonu(e.target.value)} placeholder="Ör. 108.000 TL bedelli çekin karşılıksız çek dava masrafı" /></Alan>
        <Alan>
          <Etiket htmlFor="ot-hesap">Ödeme hesabı</Etiket>
          {hesaplar.length > 0 ? (
            <Secim id="ot-hesap" value={hesapMetni} onChange={(e) => setHesapMetni(e.target.value)}>
              {hesaplar.map((h) => <option key={h.id} value={h.metin}>{h.etiket}</option>)}
              {!hesaplar.some((h) => h.metin === hesapMetni) && hesapMetni && <option value={hesapMetni}>{hesapMetni.split("\n")[0]}</option>}
            </Secim>
          ) : (
            <Girdi id="ot-hesap" value={hesapMetni} onChange={(e) => setHesapMetni(e.target.value)} placeholder="Alıcı, banka, IBAN" />
          )}
        </Alan>
      </div>

      <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-white/60">Kalemler</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-white/45">
              <th className="px-1 py-1 font-medium">Dosya türü</th><th className="px-1 py-1 font-medium">Masraf çeşidi</th><th className="px-1 py-1 font-medium">Dosya no</th>
              <th className="px-1 py-1 font-medium">İade</th><th className="px-1 py-1 text-right font-medium">Tutar (₺)</th><th />
            </tr>
          </thead>
          <tbody>
            {kalemler.map((k, i) => (
              <tr key={i}>
                <td className="p-1"><Girdi list="ot-dosya-turu" value={k.dosyaTuru} onChange={(e) => guncelle(i, { dosyaTuru: e.target.value })} aria-label="Dosya türü" /></td>
                <td className="p-1"><Girdi list="ot-masraf-cesidi" value={k.masrafCesidi} onChange={(e) => guncelle(i, { masrafCesidi: e.target.value })} aria-label="Masraf çeşidi" /></td>
                <td className="p-1"><Girdi value={k.dosyaNo} onChange={(e) => guncelle(i, { dosyaNo: e.target.value })} placeholder="Henüz yok" aria-label="Dosya no" /></td>
                <td className="p-1">
                  <Secim value={k.iadeVar ? "var" : "yok"} onChange={(e) => guncelle(i, { iadeVar: e.target.value === "var" })} aria-label="İade imkanı">
                    <option value="yok">Yok</option><option value="var">Var (iade edilir)</option>
                  </Secim>
                </td>
                <td className="p-1"><Girdi type="number" min="0" step="0.01" className="text-right" value={k.tutar || ""} onChange={(e) => guncelle(i, { tutar: Number(e.target.value) })} aria-label="Tutar" /></td>
                <td className="p-1"><button type="button" onClick={() => setKalemler((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : l))} className="px-2 text-white/40 hover:text-[#ff7a70]" aria-label="Kalemi çıkar">✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <datalist id="ot-dosya-turu">{KALEM_ONERILERI.dosyaTuru.map((x) => <option key={x} value={x} />)}</datalist>
      <datalist id="ot-masraf-cesidi">{KALEM_ONERILERI.masrafCesidi.map((x) => <option key={x} value={x} />)}</datalist>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => setKalemler((l) => [...l, bos()])}>＋ Kalem ekle</Dugme>
        <p className="text-sm text-white/70">YEKÜN: <b className="text-base text-white">{tlYaz(yekun)} ₺</b></p>
      </div>

      {!duzeltilecek && (
        <div className="mt-4 rounded-xl border border-white/10 p-3">
          <label className="flex items-center gap-2 text-sm text-white/80">
            <input type="checkbox" checked={zatenGonderildi} onChange={(e) => setZatenGonderildi(e.target.checked)} />
            Müvekkile zaten gönderdim (geçmiş kaydı)
          </label>
          {zatenGonderildi && (
            <div className="mt-2 grid gap-x-4 sm:grid-cols-3">
              <Alan><Etiket htmlFor="ot-g-tarih">Gönderim tarihi</Etiket><Girdi id="ot-g-tarih" type="date" value={gTarih} onChange={(e) => setGTarih(e.target.value)} /></Alan>
              <Alan><Etiket htmlFor="ot-yol">Yol</Etiket><Secim id="ot-yol" value={yol} onChange={(e) => setYol(e.target.value)}>{YOL_SECENEKLERI.map((y) => <option key={y}>{y}</option>)}</Secim></Alan>
              <Alan><Etiket htmlFor="ot-h-tarih">Hatırlatma günü</Etiket><Girdi id="ot-h-tarih" type="date" value={hTarih} onChange={(e) => setHTarih(e.target.value)} /></Alan>
            </div>
          )}
        </div>
      )}
      {hata && <p className="mt-3 text-sm text-[#ff7a70]">{hata}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Dugme type="button" varyant="ikincil" onClick={() => router.back()}>Vazgeç</Dugme>
        <Dugme type="button" onClick={kaydet} disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : duzeltilecek ? "Düzeltmeyi kaydet" : "Talebi oluştur"}</Dugme>
      </div>
    </div>
  );
}
