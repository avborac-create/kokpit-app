"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bordroDegistir, bordroYukle } from "../lib/bordro-actions";
import type { Iz } from "../lib/hesap";

export type BordroKaydi = { id: string; donem: string; dosyaAd: string; kaldirildi: boolean; gecmis: Iz[] };

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const donemAdi = (d: string) => `${AYLAR[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const GIRDI = "rounded-md border border-white/20 bg-black/20 px-3 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const DUGME = "rounded-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-50";

export function Bordrolar({ kayitlar }: { kayitlar: BordroKaydi[] }) {
  const router = useRouter();
  const [donem, setDonem] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();

  const calistir = (is: () => Promise<{ hata?: string }>) =>
    basla(async () => {
      const s = await is();
      setHata(s.hata ?? "");
      if (!s.hata) router.refresh();
    });

  return (
    <section className="mb-5">
      <h2 className="mb-2 text-sm font-medium text-white/70">Bordrolar <span className="text-white/35">yalnız yönetici görür</span></h2>
      <div className="glass rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input type="month" value={donem} onChange={(e) => setDonem(e.target.value)} aria-label="Bordro ayı" className={GIRDI} />
          <label className={`${DUGME} cursor-pointer ${!donem || bekliyor ? "opacity-50" : ""}`}>
            {bekliyor ? "Yükleniyor…" : "Bordro yükle"}
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="hidden"
              disabled={!donem || bekliyor}
              onChange={(e) => {
                const dosya = e.target.files?.[0];
                e.target.value = "";
                if (!dosya) return;
                const fd = new FormData();
                fd.set("donem", donem);
                fd.set("dosya", dosya);
                calistir(() => bordroYukle(fd));
              }}
            />
          </label>
          {!donem && <span className="text-xs text-white/40">Önce ayı seçin.</span>}
        </div>
        {hata && <p className="mt-2 text-xs text-red-300">{hata}</p>}
        {kayitlar.length === 0 && <p className="mt-2 text-xs text-white/45">Henüz bordro yüklenmedi.</p>}
        {kayitlar.map((b) => (
          <div key={b.id} className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-xs">
            <b className={b.kaldirildi ? "text-white/40 line-through" : "text-white"}>{donemAdi(b.donem)}</b>
            <a href={`/api/personel-izin/bordro/${b.id}`} target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline">{b.dosyaAd}</a>
            <span className="flex-1" />
            <label className="text-white/40">
              Ayı düzelt{" "}
              <input type="month" defaultValue={b.donem} disabled={bekliyor} onBlur={(e) => e.target.value && e.target.value !== b.donem && calistir(() => bordroDegistir(b.id, { donem: e.target.value }))} className="rounded border border-white/15 bg-black/20 px-1.5 py-0.5 text-xs text-white" />
            </label>
            <button type="button" disabled={bekliyor} className={DUGME} onClick={() => calistir(() => bordroDegistir(b.id, { kaldirildi: !b.kaldirildi }))}>{b.kaldirildi ? "Geri al" : "Kaldır"}</button>
            <span className="w-full text-[11px] text-white/35">{b.gecmis.at(-1) ? `${b.gecmis.at(-1)!.kim}: ${b.gecmis.at(-1)!.ozet}, ${new Date(b.gecmis.at(-1)!.t).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })}` : ""}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
