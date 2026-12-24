"use client";

import { useEffect, useRef, useState } from "react";
import { goruntudenMetin, UyapOkuyucu } from "@/modules/dava-dosyasi/components/uyap-okuyucu";
import { uyapMetniniCoz } from "@/modules/dava-dosyasi/lib/uyap-oku";
import { otopilotDosyaBul, type BulunanDosya } from "@/modules/otopilot/lib/actions";

type Tur = { id: string; etiket: string };

// Görüntü yolu: UYAP "Tah./Red. Bilgileri" ekranı tanınır, dosya bulunur ve masraf girişi
// Harcamalar'daki mevcut okuyucuyla yapılır (ikinci bir kayıt yolu açılmaz).
export function GoruntuYolu({ goruntu }: { goruntu: File }) {
  const [durum, setDurum] = useState<"okunuyor" | "tanindi" | "taninmadi" | "hata">("okunuyor");
  const [dosyalar, setDosyalar] = useState<BulunanDosya[]>([]);
  const [turler, setTurler] = useState<Tur[]>([]);
  const [secilen, setSecilen] = useState<BulunanDosya | null>(null);
  const [aranan, setAranan] = useState("");
  const [bulunamadi, setBulunamadi] = useState(false);
  const basladi = useRef(false);

  useEffect(() => {
    if (basladi.current) return;
    basladi.current = true;
    (async () => {
      try {
        const metin = await goruntudenMetin(goruntu);
        if (uyapMetniniCoz(metin).satirlar.length === 0) return setDurum("taninmadi");
        const s = await otopilotDosyaBul(metin.match(/\b(19|20)\d{2}\/\d{1,6}\b/g) ?? []);
        if ("hata" in s) return setDurum("hata");
        setDosyalar(s.dosyalar);
        setTurler(s.turler);
        if (s.dosyalar.length === 1) setSecilen(s.dosyalar[0]);
        setDurum("tanindi");
      } catch {
        setDurum("hata");
      }
    })();
  }, [goruntu]);

  async function ara() {
    setBulunamadi(false);
    const s = await otopilotDosyaBul([aranan]);
    if ("hata" in s) return setDurum("hata");
    setDosyalar(s.dosyalar);
    setTurler(s.turler);
    setSecilen(s.dosyalar.length === 1 ? s.dosyalar[0] : null);
    setBulunamadi(s.dosyalar.length === 0);
  }

  if (durum === "okunuyor") return <p className="mt-3 text-sm text-white/60">Görüntü okunuyor… (ilk seferde biraz sürer)</p>;
  if (durum === "hata") return <p role="alert" className="mt-3 text-sm text-[#ff7a70]">Görüntü okunamadı. İnternet bağlantısını kontrol edip yeniden deneyin.</p>;
  if (durum === "taninmadi")
    return <p role="alert" className="mt-3 rounded-lg bg-white/[0.06] px-3 py-2 text-sm text-white/80">Bu görüntüyü tanıyamadım; hiçbir şey kaydedilmedi. Tanıdığım ekran: UYAP “Tah./Red. Bilgileri”.</p>;

  return (
    <div className="mt-3 space-y-3">
      <p className="text-sm text-[#5fd38d]">Tanıdım: UYAP ödeme ekranı görüntüsü.</p>
      <div className="glass rounded-2xl p-4 text-sm text-white/80">
        <div className="mb-2">Hangi dosyanın masrafı?</div>
        {dosyalar.map((d) => (
          <label key={d.id} className="flex items-center gap-2 py-1">
            <input type="radio" name="otopilot-dosya" checked={secilen?.id === d.id} onChange={() => setSecilen(d)} className="accent-[#0a84ff]" />
            <span>{d.etiket}{d.muvekkiller.length ? ` · ${d.muvekkiller.join(", ")}` : ""}</span>
          </label>
        ))}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ara();
          }}
        >
          <input value={aranan} onChange={(e) => setAranan(e.target.value)} placeholder="Esas no (ör. 2026/123)" aria-label="Esas no" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-white" />
          <button type="submit" className="rounded-full border border-white/15 px-3 py-1.5 hover:bg-white/10">Ara</button>
        </form>
        {bulunamadi && <p className="mt-2 text-xs text-[#f2b84b]">Bu numarayla dosya bulunamadı.</p>}
      </div>
      {secilen && <UyapOkuyucu key={secilen.id} dosyaId={secilen.id} hedef="dava" turler={turler} muvekkiller={secilen.muvekkiller} baslangicGoruntusu={goruntu} />}
    </div>
  );
}
