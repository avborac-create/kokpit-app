"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Girdi, Secim } from "@/core/ui/form";
import { Dugme } from "@/core/ui/button";
import { geldiGeriAl, geldiIsaretle, geriAc, gonderildiIsaretle, hatirlatmayiDegistir, iptalEt } from "../lib/actions";
import { YOL_SECENEKLERI } from "../lib/ortak";

// Talebin takip adımları: gönderildi → geldi, iptal / geri açma. Her adım izde görünür.
export function TalepTakibi({ id, durum, metin, hatirlatmaTarihi }: { id: string; durum: string; metin: string; hatirlatmaTarihi: string | null }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  const [kopyalandi, setKopyalandi] = useState(false);
  const bugun = new Date().toISOString().slice(0, 10);
  const [gTarih, setGTarih] = useState(bugun);
  const [yol, setYol] = useState("WhatsApp");
  const [hTarih, setHTarih] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 3); return d.toISOString().slice(0, 10); });
  const [yeniHat, setYeniHat] = useState(hatirlatmaTarihi ?? "");
  const [bTarih, setBTarih] = useState(bugun);
  const [banka, setBanka] = useState("");
  const [neden, setNeden] = useState("");

  const calistir = (is: () => Promise<void>) => {
    setHata("");
    basla(async () => {
      try {
        await is();
        router.refresh();
      } catch (e) {
        setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white/65">Müvekkile gidecek metin</h2>
          <Dugme boyut="kompakt" varyant="ikincil" type="button" onClick={async () => { try { await navigator.clipboard.writeText(metin); setKopyalandi(true); setTimeout(() => setKopyalandi(false), 1800); } catch { setHata("Panoya kopyalanamadı; metni elle seçip kopyalayın."); } }}>
            {kopyalandi ? "Kopyalandı ✓" : "Metni kopyala"}
          </Dugme>
        </div>
        <pre className="whitespace-pre-wrap rounded-xl bg-black/25 p-3 font-sans text-sm text-white/80">{metin}</pre>
      </div>

      {durum === "IPTAL" ? (
        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <p className="text-sm text-white/70">Bu talep iptal edildi; kayıt silinmedi.</p>
          <Dugme type="button" varyant="ikincil" disabled={bekliyor} onClick={() => calistir(() => geriAc(id))}>İptali geri al</Dugme>
        </div>
      ) : (
        <div className="glass space-y-4 rounded-2xl p-4">
          {(durum === "TASLAK" || durum === "GONDERILDI") && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-white">{durum === "TASLAK" ? "Müvekkile gönderildi mi?" : "Gönderim bilgisini yenile"}</h3>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-white/55">Tarih<Girdi type="date" value={gTarih} onChange={(e) => setGTarih(e.target.value)} /></label>
                <label className="text-xs text-white/55">Yol<Secim value={yol} onChange={(e) => setYol(e.target.value)}>{YOL_SECENEKLERI.map((y) => <option key={y}>{y}</option>)}</Secim></label>
                <label className="text-xs text-white/55">Hatırlatma günü<Girdi type="date" value={hTarih} onChange={(e) => setHTarih(e.target.value)} /></label>
                <Dugme type="button" disabled={bekliyor} onClick={() => calistir(() => gonderildiIsaretle(id, gTarih, yol, hTarih || null))}>Gönderdim ✓</Dugme>
              </div>
            </div>
          )}
          {durum === "GONDERILDI" && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-white">Hatırlatıcı</h3>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-white/55">Hatırlatma günü<Girdi type="date" value={yeniHat} onChange={(e) => setYeniHat(e.target.value)} /></label>
                <Dugme type="button" varyant="ikincil" disabled={bekliyor} onClick={() => calistir(() => hatirlatmayiDegistir(id, yeniHat || null))}>{yeniHat ? "Hatırlatmayı güncelle" : "Hatırlatmayı kaldır"}</Dugme>
              </div>
              <p className="mt-1 text-xs text-white/40">Seçilen günde, talebi isteyen kişiye görev düşer; para gelince kendiliğinden kapanır.</p>
            </div>
          )}
          {durum === "GONDERILDI" && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-white">Para geldi mi?</h3>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-white/55">Geldiği tarih<Girdi type="date" value={bTarih} onChange={(e) => setBTarih(e.target.value)} /></label>
                <label className="text-xs text-white/55">Geldiği banka<Girdi value={banka} onChange={(e) => setBanka(e.target.value)} placeholder="Ör. Vakıfbank" /></label>
                <Dugme type="button" disabled={bekliyor} onClick={() => calistir(() => geldiIsaretle(id, bTarih, banka))}>Para geldi ✓</Dugme>
              </div>
              <p className="mt-1 text-xs text-white/40">İşaretlenince hatırlatma görevi kendiliğinden kapanır.</p>
            </div>
          )}
          {durum === "GELDI" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[#32d74b]">Para geldi olarak işaretlendi.</p>
              <Dugme type="button" varyant="ikincil" boyut="kompakt" disabled={bekliyor} onClick={() => calistir(() => geldiGeriAl(id))}>“Geldi” işaretini geri al (yetkili)</Dugme>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2 border-t border-white/10 pt-3">
            <label className="min-w-[220px] flex-1 text-xs text-white/55">İptal nedeni (isteğe bağlı)<Girdi value={neden} onChange={(e) => setNeden(e.target.value)} placeholder="Ör. müvekkil vazgeçti" /></label>
            <Dugme type="button" varyant="tehlike" disabled={bekliyor} onClick={() => calistir(() => iptalEt(id, neden))}>İptal et</Dugme>
          </div>
        </div>
      )}
      {hata && <p className="text-sm text-[#ff7a70]">{hata}</p>}
    </div>
  );
}
