"use client";

import { useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { Alan, Etiket, Girdi, Secim } from "@/core/ui/form";
import { ODEME_ASAMALARI } from "@/modules/dava-dosyasi/lib/odeme-asamasi";

// Odeme durumu + tarih + dekont alanlari (yeni kayit ve duzeltme ortak).
export function OdemeAlanlari({
  onEk,
  durum: ilkDurum = "",
  tarih = "",
  dekontAd = null,
}: {
  onEk: string;
  durum?: string;
  tarih?: string;
  dekontAd?: string | null;
}) {
  const [durum, setDurum] = useState(ilkDurum);
  const [belge, setBelge] = useState<{ url: string; ad: string; tur: string } | null>(null);
  const [mesaj, setMesaj] = useState("");

  const gizli = useRef<HTMLInputElement>(null);

  // Form gonderildikten sonra sifirlanir: onceki dekont yeni kayda tasinmasin.
  useEffect(() => {
    const form = gizli.current?.form;
    if (!form) return;
    const sifirla = () => {
      setDurum(ilkDurum);
      setBelge(null);
      setMesaj("");
    };
    form.addEventListener("reset", sifirla);
    return () => form.removeEventListener("reset", sifirla);
  }, [ilkDurum]);

  async function yukle(d: File, alan: HTMLInputElement) {
    // Yukleme bitmeden form gonderilemesin.
    alan.setCustomValidity("Dekont yükleniyor, birkaç saniye bekleyin.");
    setMesaj("Yükleniyor…");
    try {
      const s = await upload(`isler/dekont/${crypto.randomUUID()}-${d.name}`, d, {
        access: "private",
        handleUploadUrl: "/api/isler/blob-upload",
      });
      setBelge({ url: s.url, ad: d.name, tur: d.type });
      setMesaj("Dekont hazır; kaydedince eklenir.");
    } catch (e) {
      setMesaj("Yüklenemedi: " + (e instanceof Error ? e.message : "bilinmeyen hata"));
    } finally {
      alan.setCustomValidity("");
    }
  }

  return (
    <>
      <input type="hidden" ref={gizli} />
      <Alan>
        <Etiket htmlFor={`${onEk}-durum`}>Ödeme durumu</Etiket>
        <Secim id={`${onEk}-durum`} name="odemeDurumu" value={durum} onChange={(e) => setDurum(e.target.value)}>
          <option value="">Bekliyor</option>
          <option value="IKO">İKÖ — {ODEME_ASAMALARI.IKO}</option>
          <option value="IKSO">İKSÖ — {ODEME_ASAMALARI.IKSO}</option>
          {ilkDurum === "ODENDI" && <option value="ODENDI">Ödendi (aşama seçilmedi)</option>}
        </Secim>
      </Alan>
      {durum !== "" && (
        <>
          <Alan>
            <Etiket htmlFor={`${onEk}-tarih`}>Ödeme tarihi</Etiket>
            <Girdi id={`${onEk}-tarih`} type="date" name="tahsilTarihi" defaultValue={tarih || new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })} />
          </Alan>
          <Alan>
            <Etiket htmlFor={`${onEk}-dekont`}>{dekontAd ? "Dekontu değiştir" : "Dekont"}</Etiket>
            <Girdi
              id={`${onEk}-dekont`}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const d = e.target.files?.[0];
                if (d) void yukle(d, e.target);
              }}
            />
            {mesaj && <span className="text-xs text-white/55">{mesaj}</span>}
          </Alan>
          <input type="hidden" name="dekontUrl" value={belge?.url ?? ""} />
          <input type="hidden" name="dekontAd" value={belge?.ad ?? ""} />
          <input type="hidden" name="dekontTur" value={belge?.tur ?? ""} />
        </>
      )}
    </>
  );
}
