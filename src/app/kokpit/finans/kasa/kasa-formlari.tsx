"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alan, Etiket, Girdi, Secim } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { Dugme } from "@/core/ui/button";
import { elleDuzelt, elleEkle, elleSatiriSil } from "@/modules/tahsilat/lib/actions";
import { kasaHareketiEkle, kasaHareketiGuncelle, kasaHareketiIptal, kasaSayimiEkle, kasaSayimiIptal } from "./actions";

export type Kod = { id: string; no: number; ad: string; yon: "GIRIS" | "CIKIS"; personelMi: boolean };
export type Kisi = { id: string; adSoyad: string };
type Tur = "TAHSILAT" | "PERSONEL" | "CIKIS" | "GIRIS" | "SAYIM";
type Sonuc = { hata?: string; mesaj?: string };
export type HareketIlk = { kodId: string; tarih: string; tutar: number; aciklama: string; personelId: string; belge: string };
export type TahsilatIlk = { tarih: string; tutar: number; gonderen: string; aciklama: string };

const TURLER: { k: Tur; ad: string }[] = [
  { k: "TAHSILAT", ad: "Nakit geldi" },
  { k: "PERSONEL", ad: "Personele verildi" },
  { k: "CIKIS", ad: "Başka çıkış" },
  { k: "GIRIS", ad: "Başka giriş" },
  { k: "SAYIM", ad: "Kasayı say" },
];
const kodUyar = (t: Tur) => (k: Kod) => (t === "PERSONEL" ? k.yon === "CIKIS" && k.personelMi : t === "CIKIS" ? k.yon === "CIKIS" && !k.personelMi : k.yon === "GIRIS");
// Büronun günü: gece yarısından sonra UTC bir önceki günü verir.
const bugun = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

function HareketAlanlari({ kodlar, kisiler, ilk, on }: { kodlar: Kod[]; kisiler: Kisi[]; ilk?: HareketIlk; on: string }) {
  const [kodId, setKodId] = useState(ilk?.kodId ?? (kodlar.length === 1 ? kodlar[0].id : ""));
  const kod = kodlar.find((k) => k.id === kodId);
  return (
    <>
      <Alan>
        <Etiket htmlFor={`${on}-kod`}>Ne için</Etiket>
        <Secim id={`${on}-kod`} name="kodId" required value={kodId} onChange={(e) => setKodId(e.target.value)}>
          <option value="" disabled>
            Seçin
          </option>
          {kodlar.map((k) => (
            <option key={k.id} value={k.id}>
              {k.ad}
            </option>
          ))}
        </Secim>
      </Alan>
      {kod?.personelMi && (
        <Alan>
          <Etiket htmlFor={`${on}-personel`}>Personel</Etiket>
          <Secim id={`${on}-personel`} name="personelId" required defaultValue={ilk?.personelId ?? ""}>
            <option value="" disabled>
              Seçin
            </option>
            {kisiler.map((k) => (
              <option key={k.id} value={k.id}>
                {k.adSoyad}
              </option>
            ))}
          </Secim>
        </Alan>
      )}
      <Alan>
        <Etiket htmlFor={`${on}-tarih`}>Tarih</Etiket>
        <Girdi id={`${on}-tarih`} name="tarih" type="date" required defaultValue={ilk?.tarih ?? bugun()} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`${on}-tutar`}>Tutar</Etiket>
        <ParaGirdisi id={`${on}-tutar`} name="tutar" required defaultValue={ilk?.tutar} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`${on}-aciklama`}>Açıklama</Etiket>
        <Girdi id={`${on}-aciklama`} name="aciklama" maxLength={1000} defaultValue={ilk?.aciklama ?? ""} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`${on}-belge`}>Fiş / fatura (varsa)</Etiket>
        <Girdi id={`${on}-belge`} name="belge" list={`${on}-belgeler`} maxLength={100} defaultValue={ilk?.belge ?? ""} />
        <datalist id={`${on}-belgeler`}>
          {["Fiş", "Fatura", "Makbuz", "Belgesiz"].map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
      </Alan>
    </>
  );
}

function TahsilatAlanlari({ hesapId, ilk, on }: { hesapId: string; ilk?: TahsilatIlk; on: string }) {
  return (
    <>
      <input type="hidden" name="hesapId" value={hesapId} />
      <Alan>
        <Etiket htmlFor={`${on}-gonderen`}>Kimden geldi</Etiket>
        <Girdi id={`${on}-gonderen`} name="gonderen" required maxLength={200} defaultValue={ilk?.gonderen} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`${on}-tarih`}>Tarih</Etiket>
        <Girdi id={`${on}-tarih`} name="tarih" type="date" required defaultValue={ilk?.tarih ?? bugun()} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`${on}-tutar`}>Tutar</Etiket>
        <ParaGirdisi id={`${on}-tutar`} name="tutar" required defaultValue={ilk?.tutar} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`${on}-aciklama`}>Açıklama (ne için)</Etiket>
        <Girdi id={`${on}-aciklama`} name="aciklama" maxLength={1000} defaultValue={ilk?.aciklama} />
      </Alan>
    </>
  );
}

export function KasaGirisi({ kodlar, kisiler, nakitHesapId, bakiye, sayimVar }: { kodlar: Kod[]; kisiler: Kisi[]; nakitHesapId: string | null; bakiye: number; sayimVar: boolean }) {
  const router = useRouter();
  const [tur, setTur] = useState<Tur | null>(null);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const [bekliyor, basla] = useTransition();
  return (
    <section className="mb-4">
      <div className="flex flex-wrap gap-2">
        {TURLER.filter((t) => t.k !== "TAHSILAT" || nakitHesapId).map((t) => (
          <Dugme
            key={t.k}
            type="button"
            varyant={tur === t.k || (t.k === "SAYIM" && !sayimVar && !tur) ? "birincil" : "ikincil"}
            aria-expanded={tur === t.k}
            onClick={() => {
              setSonuc(null);
              setTur(tur === t.k ? null : t.k);
            }}
          >
            {t.ad}
          </Dugme>
        ))}
      </div>
      {sonuc?.mesaj && (
        <p role="status" className="mt-2 text-sm text-[#5fd97a]">
          {sonuc.mesaj}
        </p>
      )}
      {tur && (
        <form
          key={tur}
          className="glass mt-3 rounded-2xl p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            basla(async () => {
              const s = await (tur === "TAHSILAT" ? elleEkle(fd) : tur === "SAYIM" ? kasaSayimiEkle(fd) : kasaHareketiEkle(fd));
              setSonuc(s.hata ? s : { mesaj: tur === "TAHSILAT" ? "Nakit eklendi. Tahsilat Tablosu'nda da görünüyor; dosyasına Gelen Paralar'dan işlenir." : s.mesaj });
              if (!s.hata) {
                setTur(null);
                router.refresh();
              }
            });
          }}
        >
          <div className="max-w-md">
            {tur === "TAHSILAT" && nakitHesapId && <TahsilatAlanlari hesapId={nakitHesapId} on="kg" />}
            {(tur === "PERSONEL" || tur === "CIKIS" || tur === "GIRIS") && <HareketAlanlari kodlar={kodlar.filter(kodUyar(tur))} kisiler={kisiler} on="kg" />}
            {tur === "SAYIM" && (
              <>
                <p className="mb-3 text-sm text-white/65">
                  {sayimVar ? `Kasada ${bakiye.toLocaleString("tr-TR")} TL olmalı. Sayıp elinizdeki tutarı yazın; fark kaydedilir.` : "Kasadaki nakdi sayıp yazın. Bakiye bu sayımdan yürümeye başlar."}
                </p>
                <Alan>
                  <Etiket htmlFor="kg-tarih">Tarih</Etiket>
                  <Girdi id="kg-tarih" name="tarih" type="date" required defaultValue={bugun()} />
                </Alan>
                <Alan>
                  <Etiket htmlFor="kg-sayilan">Sayılan nakit</Etiket>
                  <ParaGirdisi id="kg-sayilan" name="sayilan" required />
                </Alan>
                <Alan>
                  <Etiket htmlFor="kg-not">Not</Etiket>
                  <Girdi id="kg-not" name="aciklama" maxLength={500} />
                </Alan>
              </>
            )}
          </div>
          {sonuc?.hata && (
            <p role="alert" className="mb-3 text-sm text-[#ff9b92]">
              {sonuc.hata}
            </p>
          )}
          <div className="flex gap-2">
            <Dugme disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Dugme>
            <Dugme type="button" varyant="ikincil" onClick={() => setTur(null)}>
              Vazgeç
            </Dugme>
          </div>
        </form>
      )}
    </section>
  );
}

// Satırın altında açılan düzeltme/silme. Tahsilat satırı Tahsilat Tablosu'ndaki kaydı, diğerleri kasa hareketini değiştirir.
export function SatirDuzelt({ id, kodlar, kisiler, hareket, tahsilat, hesapId }: { id: string; kodlar?: Kod[]; kisiler?: Kisi[]; hareket?: HareketIlk; tahsilat?: TahsilatIlk; hesapId?: string }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [onay, setOnay] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const calistir = (is: () => Promise<Sonuc>) =>
    basla(async () => {
      const s = await is();
      setHata(s.hata ?? "");
      if (!s.hata) {
        setAcik(false);
        router.refresh();
      }
    });
  if (!acik)
    return (
      <button type="button" className="text-xs text-[#6db8ff] hover:underline" onClick={() => setAcik(true)}>
        Düzelt
      </button>
    );
  const kod = hareket && kodlar?.find((k) => k.id === hareket.kodId);
  return (
    <form
      className="mt-2 max-w-md rounded-xl border border-white/15 p-3 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        calistir(() => (tahsilat ? elleDuzelt(id, fd) : kasaHareketiGuncelle(id, fd)));
      }}
    >
      {tahsilat && hesapId && <TahsilatAlanlari hesapId={hesapId} ilk={tahsilat} on={`d${id}`} />}
      {hareket && <HareketAlanlari kodlar={(kodlar ?? []).filter((k) => !kod || k.yon === kod.yon)} kisiler={kisiler ?? []} ilk={hareket} on={`d${id}`} />}
      {hata && (
        <p role="alert" className="mb-2 text-sm text-[#ff9b92]">
          {hata}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Dugme boyut="kompakt" disabled={bekliyor}>
          {bekliyor ? "Bekleyin…" : "Kaydet"}
        </Dugme>
        <Dugme boyut="kompakt" type="button" varyant="ikincil" onClick={() => setAcik(false)}>
          Vazgeç
        </Dugme>
        <Dugme boyut="kompakt" type="button" varyant={onay ? "tehlike" : "ikincil"} disabled={bekliyor} onBlur={() => setOnay(false)} onClick={() => (onay ? calistir(() => (tahsilat ? elleSatiriSil(id) : kasaHareketiIptal(id, true))) : setOnay(true))}>
          {onay ? "Silinsin mi? Evet" : "Sil"}
        </Dugme>
      </div>
    </form>
  );
}

export function GeriAlDugmesi({ id, tur, iptalMi }: { id: string; tur: "HAREKET" | "SAYIM"; iptalMi: boolean }) {
  const router = useRouter();
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={bekliyor}
        className="text-xs text-[#6db8ff] hover:underline disabled:opacity-50"
        onClick={() =>
          basla(async () => {
            const s = await (tur === "SAYIM" ? kasaSayimiIptal(id, !iptalMi) : kasaHareketiIptal(id, !iptalMi));
            setHata(s.hata ?? "");
            router.refresh();
          })
        }
      >
        {tur === "HAREKET" ? "Geri getir" : iptalMi ? "Yeniden geçerli yap" : "Sayımı geri al"}
      </button>
      {hata && <span className="ml-2 text-xs text-[#ff9b92]">{hata}</span>}
    </>
  );
}
