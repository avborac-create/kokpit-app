"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Dugme } from "@/core/ui/button";
import { evrakSil, evrakYukle } from "@/modules/cmk-dosyalari/lib/evrak-actions";
import { UyapOkuyucu } from "@/modules/dava-dosyasi/components/uyap-okuyucu";
import { uyapMetniniCoz } from "@/modules/dava-dosyasi/lib/uyap-oku";
import { otopilotDosyaBul, type BulunanDosya } from "@/modules/otopilot/lib/actions";
import { belgeOku, esasNumaralari, type BelgeOkuma } from "@/modules/otopilot/lib/belge-oku";

type Tur = { id: string; etiket: string };
const EN_BUYUK_EVRAK = 4 * 1024 * 1024;

// Belge yolu: her tür belge okunur, ilgili dosya tespit edilir ve KULLANICI ONAYLAYINCA işlem yapılır.
// UYAP ödeme ekranıysa masraf satırları mevcut okuyucuyla, değilse belge dosyanın evrakına eklenir.
export function BelgeYolu({ belge, topluOnay }: { belge: File; topluOnay: number }) {
  const [okuma, setOkuma] = useState<BelgeOkuma | null>(null);
  const [ilerleme, setIlerleme] = useState("Okunuyor…");
  const [dosyalar, setDosyalar] = useState<BulunanDosya[]>([]);
  const [turler, setTurler] = useState<Tur[]>([]);
  const [secilen, setSecilen] = useState<BulunanDosya | null>(null);
  const [onayli, setOnayli] = useState(false);
  const [aranan, setAranan] = useState("");
  const [bulunamadi, setBulunamadi] = useState(false);
  const [mesaj, setMesaj] = useState("");
  const [eklenen, setEklenen] = useState<string[]>([]);
  const [bekliyor, basla] = useTransition();
  const basladi = useRef(false);

  async function bul(numaralar: string[]) {
    const s = await otopilotDosyaBul(numaralar);
    if ("hata" in s) {
      setMesaj(s.hata);
      return [];
    }
    setTurler(s.turler);
    setDosyalar(s.dosyalar);
    setSecilen(s.dosyalar.length === 1 ? s.dosyalar[0] : null);
    setOnayli(false);
    return s.dosyalar;
  }

  useEffect(() => {
    if (basladi.current) return;
    basladi.current = true;
    (async () => {
      let sonuc: BelgeOkuma;
      try {
        sonuc = await belgeOku(belge, setIlerleme);
      } catch {
        sonuc = { metin: "", taranmis: false, eksikSayfa: 0, okunamadi: "Belge açılamadı (bozuk ya da şifreli olabilir)." };
      }
      try {
        await bul(esasNumaralari(sonuc.metin));
      } catch {
        setMesaj("Dosya araması yapılamadı; esas numarasıyla aşağıdan arayın.");
      }
      setOkuma(sonuc);
    })();
  });

  const odemeEkrani = okuma ? uyapMetniniCoz(okuma.metin).satirlar.length > 0 : false;

  function evrakaEkle() {
    if (!secilen) return;
    setMesaj("");
    basla(async () => {
      try {
        const veri = new FormData();
        veri.set("klasor", "Diğer");
        veri.set("dosya", belge);
        setEklenen(await evrakYukle(secilen.id, veri, "dava"));
      } catch {
        setMesaj("Belge eklenemedi; yeniden deneyin.");
      }
    });
  }

  function geriAl() {
    if (!secilen) return;
    basla(async () => {
      try {
        for (const id of eklenen) await evrakSil(secilen.id, id, "dava");
        setEklenen([]);
        setMesaj("Geri alındı; belge dosyadan kaldırıldı.");
      } catch {
        setMesaj("Geri alınamadı; dosyanın Evraklar sekmesinden silebilirsiniz.");
      }
    });
  }

  // "Tümünü onayla": yalnız tek dosya tespit edilmiş (ya da seçilmiş) belgeler onaylanır.
  const gorulenOnay = useRef(topluOnay);
  useEffect(() => {
    if (gorulenOnay.current === topluOnay) return;
    gorulenOnay.current = topluOnay;
    if (!okuma || !secilen) return;
    queueMicrotask(() => {
      setOnayli(true);
      if (!odemeEkrani && eklenen.length === 0 && belge.size <= EN_BUYUK_EVRAK) evrakaEkle();
    });
  });

  const dugme = "rounded-full border border-white/15 px-3 py-1.5 hover:bg-white/10";

  return (
    <div className="mt-3 glass rounded-2xl p-4 text-sm text-white/80">
      <p className="truncate font-medium text-white" title={belge.name}>{belge.name}</p>
      {!okuma ? (
        <p className="mt-1 text-white/60" role="status">{ilerleme}</p>
      ) : (
        <>
          {okuma.okunamadi ? (
            <p className="mt-1 text-[#f2b84b]">{okuma.okunamadi} Yine de dosyanın evrakına ekleyebilirsiniz.</p>
          ) : (
            <p className="mt-1 text-[#5fd38d]">
              {odemeEkrani ? "Okudum: UYAP ödeme bilgisi." : okuma.metin ? `Okudum${okuma.taranmis ? " (taranmış görüntüden)" : ""}.` : "Belgede okunabilir yazı bulamadım."}
              {okuma.eksikSayfa > 0 && <span className="text-[#f2b84b]"> Son {okuma.eksikSayfa} sayfa okunmadı.</span>}
            </p>
          )}
          {okuma.metin && (
            <details className="mt-1 text-xs text-white/55">
              <summary className="cursor-pointer">Okunan metni göster</summary>
              <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-white/[0.05] p-2">{okuma.metin.slice(0, 5000)}</pre>
            </details>
          )}

          <div className="mt-3">
            <div className="mb-1">{dosyalar.length === 1 ? "Tespit ettiğim dosya:" : dosyalar.length > 1 ? "Birden çok dosya uyuyor; hangisi?" : "Dosyayı tespit edemedim; esas numarasıyla arayın."}</div>
            {dosyalar.map((d) => (
              <label key={d.id} className="flex items-center gap-2 py-1">
                {dosyalar.length > 1 && <input type="radio" checked={secilen?.id === d.id} disabled={eklenen.length > 0} onChange={() => { setSecilen(d); setOnayli(false); }} className="accent-[#0a84ff]" />}
                <span>{d.etiket}{d.muvekkiller.length ? ` · ${d.muvekkiller.join(", ")}` : ""}</span>
              </label>
            ))}
            {secilen && !onayli && (
              <Dugme type="button" onClick={() => setOnayli(true)}>Evet, bu dosya</Dugme>
            )}
            {eklenen.length === 0 && (
              <form
                className="mt-2 flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBulunamadi(false);
                  setMesaj("");
                  setBulunamadi((await bul([aranan])).length === 0);
                }}
              >
                <input value={aranan} onChange={(e) => setAranan(e.target.value)} placeholder={secilen ? "Yanlışsa esas no yazın" : "Esas no (ör. 2026/123)"} aria-label="Esas no" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-white" />
                <button type="submit" className={dugme}>Ara</button>
              </form>
            )}
            {bulunamadi && <p className="mt-2 text-xs text-[#f2b84b]">Bu numarayla dosya bulunamadı.</p>}
          </div>

          {secilen && onayli && !odemeEkrani && eklenen.length === 0 && (
            <div className="mt-3">
              {belge.size > EN_BUYUK_EVRAK ? (
                <p className="text-[#f2b84b]">Belge 4 MB&#39;tan büyük olduğu için evraka eklenemiyor; küçültüp yeniden bırakın.</p>
              ) : (
                <Dugme type="button" disabled={bekliyor} onClick={evrakaEkle}>{bekliyor ? "Ekleniyor…" : "Dosyanın evrakına ekle"}</Dugme>
              )}
            </div>
          )}
          {secilen && eklenen.length > 0 && (
            <p className="mt-3 text-[#5fd38d]">
              Evraka eklendi.{" "}
              <Link href={`/kokpit/dava-dosyalari/${secilen.id}?sekme=evrak`} className="text-[var(--link)] underline">Aç</Link>{" · "}
              <button type="button" disabled={bekliyor} onClick={geriAl} className="text-[var(--link)] underline">Geri al</button>
            </p>
          )}
          {mesaj && <p role="status" className="mt-2 text-xs text-white/70">{mesaj}</p>}
        </>
      )}
      {secilen && onayli && odemeEkrani && (
        <div className="mt-3">
          <UyapOkuyucu key={secilen.id} dosyaId={secilen.id} hedef="dava" turler={turler} muvekkiller={secilen.muvekkiller} baslangicGoruntusu={belge} baslangicMetni={okuma!.metin} />
        </div>
      )}
    </div>
  );
}
