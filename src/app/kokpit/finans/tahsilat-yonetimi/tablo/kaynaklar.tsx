"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { Alan, Etiket, Girdi } from "@/core/ui/form";
import { bayatlariEsitle, esitlemeDurumu, kaynakEkle, kaynakEsitle, kaynakKaldir } from "@/modules/tahsilat/lib/kaynak-actions";

type Kaynak = { id: string; ad: string; sheetId: string; aktif: boolean; sonEsitleme: string | null; sonHata: string | null; satir: number; uyarilar: string[] };
const ESKIME_MS = 30 * 60 * 1000;

export function Kaynaklar({ kaynaklar, yetkili }: { kaynaklar: Kaynak[]; yetkili: boolean }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [arkada, setArkada] = useState(false);
  const [sonuc, setSonuc] = useState<{ metin: string; hata: boolean } | null>(null);
  const [formAcik, setFormAcik] = useState(false);
  const [onay, setOnay] = useState<string | null>(null);
  const denendi = useRef(false);

  // Son eşitleme yarım saatten eskiyse ekran açıkken arka planda yenilenir; liste beklemeden görünür.
  useEffect(() => {
    if (denendi.current || !kaynaklar.some((k) => k.aktif && (!k.sonEsitleme || Date.now() - Date.parse(k.sonEsitleme) > ESKIME_MS))) return;
    denendi.current = true;
    const t = setTimeout(() => {
      setArkada(true);
      bayatlariEsitle()
        .then(() => router.refresh())
        .catch(() => undefined)
        .finally(() => setArkada(false));
    }, 0);
    return () => clearTimeout(t);
  }, [kaynaklar, router]);

  const calistir = (is: () => Promise<{ hata?: string; mesaj?: string }>, bitince?: () => void) =>
    basla(async () => {
      setSonuc(null);
      const s = await is();
      setSonuc({ metin: s.hata ?? s.mesaj ?? "", hata: !!s.hata });
      setOnay(null);
      if (!s.hata) bitince?.();
      router.refresh();
    });

  const acik = formAcik || (kaynaklar.length === 0 && yetkili);
  return (
    <section className="mb-4">
      {kaynaklar.length === 0 && !yetkili && <p className="glass rounded-2xl p-4 text-sm text-white/60">Henüz bağlı liste yok. Finans yetkilisi Google Sheets bağlantısını ekleyebilir.</p>}
      {kaynaklar.length > 0 && (
        <ul className="glass divide-y divide-white/10 rounded-2xl px-4">
          {kaynaklar.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="min-w-0 flex-1 basis-56 text-white/85">
                {k.ad}
                <span className="block text-xs text-white/50">
                  {k.satir} satır ·{" "}
                  {!k.aktif
                    ? "eşitleme durduruldu"
                    : k.sonEsitleme
                      ? `son eşitleme ${new Date(k.sonEsitleme).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`
                      : "henüz eşitlenmedi"}
                  {k.aktif && arkada && " · yenileniyor…"} ·{" "}
                  <a href={`https://docs.google.com/spreadsheets/d/${k.sheetId}/edit`} target="_blank" rel="noreferrer" className="text-[var(--link)] hover:underline">
                    Sheet&apos;i aç
                  </a>
                </span>
                {k.aktif && k.sonHata && <span className="block text-xs text-[#ff9b92]">Son eşitleme yapılamadı: {k.sonHata}</span>}
                {k.uyarilar.length > 0 && (
                  <span className="block text-xs text-[#f2b04c]">
                    {k.uyarilar.join("; ")}. Kokpit&apos;teki eski satırlar korundu.
                    {yetkili && (
                      <button type="button" disabled={bekliyor} className="ml-1 underline" onClick={() => (onay === `z${k.id}` ? calistir(() => kaynakEsitle(k.id, true)) : setOnay(`z${k.id}`))}>
                        {onay === `z${k.id}` ? "Emin misiniz? Sheet'teki haline getir" : "Sheet doğruysa ona uydur"}
                      </button>
                    )}
                  </span>
                )}
              </span>
              {yetkili && (
                <span className="flex flex-wrap gap-1.5">
                  {k.aktif && (
                    <Dugme boyut="kompakt" disabled={bekliyor || arkada} onClick={() => calistir(() => kaynakEsitle(k.id))}>
                      {bekliyor ? "Bekleyin…" : "Şimdi eşitle"}
                    </Dugme>
                  )}
                  <Dugme boyut="kompakt" varyant="ikincil" disabled={bekliyor} onClick={() => calistir(() => esitlemeDurumu(k.id, !k.aktif))}>
                    {k.aktif ? "Eşitlemeyi durdur" : "Yeniden aç"}
                  </Dugme>
                  <Dugme boyut="kompakt" varyant={onay === k.id ? "tehlike" : "ikincil"} disabled={bekliyor} onBlur={() => setOnay(null)} onClick={() => (onay === k.id ? calistir(() => kaynakKaldir(k.id)) : setOnay(k.id))}>
                    {onay === k.id ? `${k.satir} satır kaldırılsın mı? Evet` : "Kaldır"}
                  </Dugme>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {sonuc && (
        <p role="status" className={`mt-2 text-sm ${sonuc.hata ? "text-[#ff9b92]" : "text-[#5fd97a]"}`}>
          {sonuc.metin}
        </p>
      )}
      {yetkili && !acik && (
        <button type="button" className="mt-2 text-xs text-[#8fd8ff] hover:underline" onClick={() => setFormAcik(true)}>
          Google Sheets listesi bağla
        </button>
      )}
      {acik && (
        <form
          className="glass mt-2 rounded-2xl p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            calistir(() => kaynakEkle(fd), () => setFormAcik(false));
          }}
        >
          <h2 className="mb-3 font-semibold text-white">Google Sheets listesi bağla</h2>
          <div className="max-w-md">
            <Alan>
              <Etiket htmlFor="tk-tur">Hangi liste</Etiket>
              <select id="tk-tur" name="tur" className="w-full rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white">
                <option value="LISTE">Tahsilat listesi</option>
                <option value="SIGORTA">Sigorta tahsilat listesi</option>
              </select>
            </Alan>
            <Alan>
              <Etiket htmlFor="tk-baglanti">Sheet bağlantısı</Etiket>
              <Girdi id="tk-baglanti" name="baglanti" type="url" required placeholder="https://docs.google.com/spreadsheets/d/…" />
            </Alan>
          </div>
          <div className="flex flex-wrap gap-2">
            <Dugme disabled={bekliyor}>{bekliyor ? "Aktarılıyor, bir dakika sürebilir…" : "Bağla ve aktar"}</Dugme>
            {kaynaklar.length > 0 && (
              <Dugme type="button" varyant="ikincil" onClick={() => setFormAcik(false)}>
                Vazgeç
              </Dugme>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
