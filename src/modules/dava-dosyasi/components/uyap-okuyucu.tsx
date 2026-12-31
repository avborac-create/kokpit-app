"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { evrakYukle, type EvrakHedefi } from "@/modules/cmk-dosyalari/lib/evrak-actions";
import { bizimMi, uyapMetniniCoz } from "@/modules/dava-dosyasi/lib/uyap-oku";
import { uyapHarcamalariGeriAl, uyapHarcamalariKaydet } from "@/modules/dava-dosyasi/lib/uyap-harcama-actions";

type Tur = { id: string; etiket: string };
type Satir = { sec: boolean; tarih: string; turId: string; tutar: string; aciklama: string; odeyen: string };

// Görüntü tarayıcıda okunur (dışarı bir servise gönderilmez): büyütülür, gri ve ters renkli yapılır.
export async function goruntudenMetin(dosya: File): Promise<string> {
  const resim = await createImageBitmap(dosya);
  const olcek = Math.min(3, Math.max(1, 4600 / resim.width));
  const tuval = document.createElement("canvas");
  tuval.width = Math.round(resim.width * olcek);
  tuval.height = Math.round(resim.height * olcek);
  const c = tuval.getContext("2d")!;
  c.filter = "grayscale(1)";
  c.drawImage(resim, 0, 0, tuval.width, tuval.height);
  const veri = c.getImageData(0, 0, tuval.width, tuval.height);
  let toplam = 0;
  for (let i = 0; i < veri.data.length; i += 400) toplam += veri.data[i];
  if (toplam / (veri.data.length / 400) < 128) {
    for (let i = 0; i < veri.data.length; i += 4) veri.data[i] = veri.data[i + 1] = veri.data[i + 2] = 255 - veri.data[i];
    c.putImageData(veri, 0, 0);
  }
  const { createWorker, PSM } = await import("tesseract.js");
  const isci = await createWorker("tur");
  try {
    await isci.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    return (await isci.recognize(tuval)).data.text;
  } finally {
    await isci.terminate();
  }
}

// Listede aynı tür varsa onu, yoksa "yeni:<ad>" seçer (kaydederken listeye eklenir).
function turBul(turler: Tur[], ad: string): string {
  const kok = (s: string) => s.toLocaleLowerCase("tr-TR").split(/\s+/).map((x) => x.slice(0, 5)).join(" ");
  return turler.find((t) => kok(t.etiket) === kok(ad))?.id ?? `yeni:${ad}`;
}

// `baslangicGoruntusu`: görüntü başka bir ekranda (Otopilot) seçildiyse doğrudan okunur.
export function UyapOkuyucu({ dosyaId, hedef, turler, muvekkiller, baslangicGoruntusu, baslangicMetni }: { dosyaId: string; hedef: EvrakHedefi; turler: Tur[]; muvekkiller: string[]; baslangicGoruntusu?: File; baslangicMetni?: string }) {
  const router = useRouter();
  const [satirlar, setSatirlar] = useState<Satir[] | null>(null);
  const [durum, setDurum] = useState<{ yazi: string; idler?: string[] } | null>(null);
  const [okunuyor, setOkunuyor] = useState(false);
  const [uyari, setUyari] = useState("");
  const [goruntu, setGoruntu] = useState<File | null>(null);
  const [bekliyor, basla] = useTransition();

  // `hazirMetin`: belge (PDF vb.) başka yerde okunduysa yeniden okunmaz.
  async function oku(dosya: File, hazirMetin?: string) {
    setOkunuyor(true);
    setDurum(null);
    setSatirlar(null);
    setUyari("");
    try {
      const { satirlar: bulunan, toplamHarc } = uyapMetniniCoz(hazirMetin ?? (await goruntudenMetin(dosya)));
      if (bulunan.length === 0) return setDurum({ yazi: "Ödeme satırı okunamadı. UYAP “Tah./Red. Bilgileri” ekranının net görüntüsünü deneyin." });
      const harc = bulunan.filter((s) => !s.avansMi).reduce((t, s) => t + s.tutar, 0);
      if (toplamHarc !== null && Math.abs(harc - toplamHarc) > 0.001) setUyari("Okunan harçlar ekrandaki toplamla tutmuyor; tutarları kontrol edin.");
      setGoruntu(dosya);
      setSatirlar(
        bulunan.map((s) => ({ sec: bizimMi(s.odeyen, muvekkiller), tarih: s.tarih, turId: turBul(turler, s.ad), tutar: s.tutar.toFixed(2).replace(".", ","), aciklama: `${s.ad} · Makbuz ${s.makbuz}`, odeyen: s.odeyen })),
      );
    } catch {
      setDurum({ yazi: "Görüntü okunamadı. İnternet bağlantısını kontrol edip yeniden deneyin." });
    } finally {
      setOkunuyor(false);
    }
  }

  const okunanRef = useRef<File | null>(null);
  useEffect(() => {
    if (!baslangicGoruntusu || okunanRef.current === baslangicGoruntusu) return;
    okunanRef.current = baslangicGoruntusu;
    queueMicrotask(() => void oku(baslangicGoruntusu, baslangicMetni));
  });

  const degis = (i: number, yama: Partial<Satir>) => setSatirlar((l) => l && l.map((s, j) => (j === i ? { ...s, ...yama } : s)));
  const secili = satirlar?.filter((s) => s.sec) ?? [];

  const kaydet = () =>
    basla(async () => {
      const s = await uyapHarcamalariKaydet(dosyaId, secili.map((x) => ({ tarih: x.tarih, turId: x.turId, tutar: Number(x.tutar.replace(/\./g, "").replace(",", ".")), aciklama: x.aciklama })));
      if ("hata" in s) return setDurum({ yazi: s.hata });
      if (goruntu && s.idler.length > 0) {
        const fd = new FormData();
        fd.set("klasor", "Harcama Belgeleri");
        fd.set("dosya", goruntu);
        await evrakYukle(dosyaId, fd, hedef).catch(() => {});
      }
      setSatirlar(null);
      setDurum({ yazi: `${s.idler.length} harcama kaydedildi${s.atlanan ? `, ${s.atlanan} tanesi zaten vardı` : ""}.`, idler: s.idler });
      router.refresh();
    });

  const alan = "rounded-md border border-white/15 bg-white/[0.06] px-2 py-1 text-sm text-white [color-scheme:dark]";

  return (
    <div
      className="glass rounded-2xl p-4"
      onPaste={(e) => {
        const d = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
        if (d) oku(d);
      }}
    >
      <h2 className="mb-2 text-base font-semibold text-white">UYAP ekranından gir</h2>
      <label
        tabIndex={0}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const d = e.dataTransfer.files[0];
          if (d) oku(d);
        }}
        className="block cursor-pointer rounded-xl border-2 border-dashed border-white/20 p-3 text-center text-sm text-white/70 hover:border-[var(--link)]"
      >
        {okunuyor ? "Okunuyor… (ilk seferde biraz sürer)" : "Ekran görüntüsünü yapıştırın, sürükleyin ya da seçin"}
        <input
          type="file"
          accept="image/*"
          data-uyap
          className="sr-only"
          disabled={okunuyor}
          onChange={(e) => {
            const d = e.target.files?.[0];
            if (d) oku(d);
            e.target.value = "";
          }}
        />
      </label>
      {uyari && satirlar && <p className="mt-2 text-xs text-[#ffd60a]">{uyari}</p>}
      {satirlar && (
        <div className="mt-2 flex flex-col gap-2">
          {satirlar.map((s, i) => (
            <div key={i} className={`rounded-xl border p-2 ${s.sec ? "border-[var(--link)]/50" : "border-white/10 opacity-60"}`}>
              <label className="flex items-center gap-2 text-sm text-white">
                <input type="checkbox" checked={s.sec} onChange={(e) => degis(i, { sec: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
                <span className="min-w-0 flex-1 truncate" title={s.odeyen}>{s.odeyen}</span>
              </label>
              <input aria-label="Açıklama" value={s.aciklama} onChange={(e) => degis(i, { aciklama: e.target.value })} className={`${alan} mt-1 w-full`} />
              <div className="mt-1 flex gap-1">
                <input type="date" aria-label="Tarih" value={s.tarih} onChange={(e) => degis(i, { tarih: e.target.value })} className={`${alan} min-w-0 flex-1`} />
                <input aria-label="Tutar" inputMode="decimal" value={s.tutar} onChange={(e) => degis(i, { tutar: e.target.value })} className={`${alan} w-24 text-right`} />
              </div>
              <select aria-label="Tür" value={s.turId} onChange={(e) => degis(i, { turId: e.target.value })} className={`${alan} mt-1 w-full`}>
                {s.turId.startsWith("yeni:") && <option value={s.turId}>Yeni tür olarak ekle: {s.turId.slice(5)}</option>}
                {turler.map((t) => <option key={t.id} value={t.id}>{t.etiket}</option>)}
              </select>
            </div>
          ))}
          <div className="flex gap-2">
            <Dugme type="button" disabled={bekliyor || secili.length === 0 || secili.some((s) => !s.turId)} onClick={kaydet}>{bekliyor ? "Kaydediliyor…" : `${secili.length} harcamayı kaydet`}</Dugme>
            <Dugme type="button" varyant="ikincil" onClick={() => setSatirlar(null)}>Vazgeç</Dugme>
          </div>
        </div>
      )}
      {durum && (
        <p role="status" className="mt-2 text-sm text-white/70">
          {durum.yazi}{" "}
          {durum.idler && durum.idler.length > 0 && (
            <button
              type="button"
              disabled={bekliyor}
              onClick={() => basla(async () => { await uyapHarcamalariGeriAl(dosyaId, durum.idler!); setDurum({ yazi: "Geri alındı." }); router.refresh(); })}
              className="text-[var(--link)] underline"
            >
              Geri al
            </button>
          )}
        </p>
      )}
    </div>
  );
}
