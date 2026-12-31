"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Girdi, Secim } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { Dugme } from "@/core/ui/button";
import { GRUPLAR } from "@/modules/buro-gider/sabitler";
import { excel2026Aktar, gecenAyiGetir, giderIptalGeriAl, giderKaydet, kalemAktifYap, kalemEkle } from "./actions";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });

export type Iz = { islem: string; eski: number | null; yeni: number | null; kim: string; tarih: string };
export type Satir = {
  kalemId: string;
  ad: string;
  kanal: string | null;
  aktif: boolean;
  kayitId: string | null;
  tutar: number | null;
  durum: string | null; // GIRILDI | BEKLIYOR | IPTAL | null
  aciklama: string | null;
  izler: Iz[];
};

const ISLEM: Record<string, string> = { OLUSTUR: "Girildi", DUZELT: "Düzeltildi", IPTAL: "İptal edildi", GERI_AL: "Geri alındı", BEKLEMEYE_AL: "Beklemeye alındı" };

function useIs() {
  const router = useRouter();
  const [bekle, baslat] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  function calistir(f: () => Promise<{ hata?: string; mesaj?: string }>, sonra?: () => void) {
    baslat(async () => {
      const s = await f();
      setHata(s.hata ?? null);
      setMesaj(s.mesaj ?? null);
      if (!s.hata) {
        sonra?.();
        router.refresh();
      }
    });
  }
  return { bekle, hata, mesaj, calistir };
}

export function GiderSatiri({ s, yil, ay }: { s: Satir; yil: number; ay: number }) {
  const [duzenle, setDuzenle] = useState(false);
  const [gecmis, setGecmis] = useState(false);
  const { bekle, hata, calistir } = useIs();
  const iptal = s.durum === "IPTAL";
  return (
    <div className={`border-b border-white/[0.06] py-1.5 ${s.aktif ? "" : "opacity-50"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-48">
          <span className={`text-sm ${iptal ? "text-white/40 line-through" : "text-white"}`}>{s.ad}</span>
          {s.kanal && <span className="ml-2 rounded bg-white/[0.07] px-1.5 py-0.5 text-[11px] text-white/55">{s.kanal}</span>}
          {s.durum === "BEKLIYOR" && <span className="ml-2 rounded bg-[#f2b04c]/20 px-1.5 py-0.5 text-[11px] text-[#f2b04c]">Tutar bekleniyor</span>}
          {iptal && <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-white/60">İptal</span>}
        </div>
        <span className="w-28 text-right text-sm tabular-nums text-white">{s.tutar === null ? "-" : para.format(s.tutar)}</span>
        <button type="button" onClick={() => setDuzenle((x) => !x)} className="text-xs text-[var(--accent)] hover:underline">
          {s.kayitId ? "Düzelt" : "Gir"}
        </button>
        {s.kayitId && (
          <button type="button" disabled={bekle} onClick={() => calistir(() => giderIptalGeriAl(s.kayitId!, !iptal))} className="text-xs text-white/50 hover:text-white">
            {iptal ? "Geri al" : "İptal"}
          </button>
        )}
        {s.izler.length > 0 && (
          <button type="button" onClick={() => setGecmis((x) => !x)} className="text-xs text-white/40 hover:text-white/70">
            Geçmiş ({s.izler.length})
          </button>
        )}
      </div>
      {s.aciklama && !duzenle && <p className="text-[11px] text-white/40">{s.aciklama}</p>}
      {duzenle && (
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          action={(fd) => calistir(() => giderKaydet(s.kalemId, yil, ay, fd), () => setDuzenle(false))}
        >
          <div className="w-36">
            <ParaGirdisi name="tutar" defaultValue={s.tutar ?? undefined} />
          </div>
          <div className="min-w-0 flex-1 basis-40">
            <Girdi name="aciklama" placeholder="Açıklama (isteğe bağlı)" defaultValue={s.aciklama ?? ""} />
          </div>
          <Dugme type="submit" boyut="kompakt" disabled={bekle}>
            Kaydet
          </Dugme>
          <p className="basis-full text-[11px] text-white/40">Tutarı bilmiyorsanız boş bırakıp kaydedin: kalem &quot;tutar bekleniyor&quot; olarak üstte görünür, tutar girilince kapanır.</p>
        </form>
      )}
      {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
      {gecmis && (
        <ul className="mt-1 space-y-0.5 text-[11px] text-white/45">
          {s.izler.map((z, i) => (
            <li key={i}>
              {z.tarih} · {z.kim} · {ISLEM[z.islem] ?? z.islem}
              {z.eski !== null || z.yeni !== null ? ` (${z.eski === null ? "-" : para.format(z.eski)} → ${z.yeni === null ? "-" : para.format(z.yeni)})` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AracCubugu({ yil, ay, kalemSayisi }: { yil: number; ay: number; kalemSayisi: number }) {
  const { bekle, hata, mesaj, calistir } = useIs();
  const [ekle, setEkle] = useState(false);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Dugme varyant="ikincil" boyut="kompakt" disabled={bekle} onClick={() => calistir(() => gecenAyiGetir(yil, ay))}>
        Geçen ayın tutarlarını getir
      </Dugme>
      <Dugme varyant="ikincil" boyut="kompakt" onClick={() => setEkle((x) => !x)}>
        Yeni gider kalemi
      </Dugme>
      {kalemSayisi === 0 && (
        <Dugme boyut="kompakt" disabled={bekle} onClick={() => calistir(() => excel2026Aktar())}>
          2026 Excel verisini aktar
        </Dugme>
      )}
      {mesaj && <span className="text-xs text-[#32d74b]">{mesaj}</span>}
      {hata && <span className="text-xs text-[#ff7a70]">{hata}</span>}
      {ekle && (
        <form className="glass flex basis-full flex-wrap items-end gap-2 rounded-xl p-3" action={(fd) => calistir(() => kalemEkle(fd), () => setEkle(false))}>
          <div className="min-w-0 flex-1 basis-48">
            <Girdi name="ad" required placeholder="Kalem adı (ör. Büro temizlik)" />
          </div>
          <Secim name="grup" required defaultValue="SABIT" className="w-56">
            {GRUPLAR.map((g) => (
              <option key={g.k} value={g.k}>
                {g.ad}
              </option>
            ))}
          </Secim>
          <div className="w-32">
            <Girdi name="kanal" placeholder="Kanal (QNB, elden)" />
          </div>
          <Dugme type="submit" boyut="kompakt" disabled={bekle}>
            Ekle
          </Dugme>
        </form>
      )}
    </div>
  );
}

export function KalemGizle({ id, aktif }: { id: string; aktif: boolean }) {
  const { bekle, calistir } = useIs();
  return (
    <button type="button" disabled={bekle} onClick={() => calistir(() => kalemAktifYap(id, !aktif))} className="text-[11px] text-white/35 hover:text-white/70">
      {aktif ? "Kalemi gizle" : "Kalemi göster"}
    </button>
  );
}
