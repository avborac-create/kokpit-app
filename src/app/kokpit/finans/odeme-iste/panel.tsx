"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { YOL_ADLARI } from "@/modules/dava-dosyasi/lib/hesap-ozeti-yollari";

export type PanelSatiri = {
  id: string;
  ad: string;
  telefonVar: boolean;
  epostaVar: boolean;
  istendi: boolean;
  geldi: boolean;
  banka: string | null;
  istenmeTarihi: string | null;
  yol: string | null;
  tutar: number;
  acikAdet: number;
  acikToplam: number;
  bekleyenGun: number | null;
};

type Filtre = "bekleyen" | "geldi" | "istenmeyen" | "hepsi";
const FILTRELER: { anahtar: Filtre; ad: string }[] = [
  { anahtar: "bekleyen", ad: "İstendi, gelmedi" },
  { anahtar: "geldi", ad: "Geldi" },
  { anahtar: "istenmeyen", ad: "Hiç istenmeyen" },
  { anahtar: "hepsi", ad: "Tümü" },
];

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const tarih = (s: string | null) => (s ? s.split("-").reverse().join(".") : "");
const kucukHarf = (s: string) => s.toLocaleLowerCase("tr");

function Rozet({ renk, children }: { renk: "kirmizi" | "yesil" | "sari" | "gri"; children: React.ReactNode }) {
  const stil = {
    kirmizi: "bg-[#ff453a]/15 text-[#ff7a70]",
    yesil: "bg-[#32d74b]/15 text-[#32d74b]",
    sari: "bg-[#ffd60a]/15 text-[#ffd60a]",
    gri: "bg-white/10 text-white/55",
  }[renk];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stil}`}>{children}</span>;
}

export function OdemeIstePaneli({ satirlar }: { satirlar: PanelSatiri[] }) {
  const [filtre, setFiltre] = useState<Filtre>("bekleyen");
  const [arama, setArama] = useState("");

  const sayilar = useMemo(
    () => ({
      bekleyen: satirlar.filter((s) => s.istendi && !s.geldi).length,
      geldi: satirlar.filter((s) => s.istendi && s.geldi).length,
      istenmeyen: satirlar.filter((s) => !s.istendi).length,
      hepsi: satirlar.length,
    }),
    [satirlar],
  );
  const bekleyenToplam = useMemo(() => satirlar.reduce((t, s) => t + s.acikToplam, 0), [satirlar]);

  const liste = useMemo(() => {
    const q = kucukHarf(arama.trim());
    return satirlar
      .filter((s) => (filtre === "hepsi" ? true : filtre === "bekleyen" ? s.istendi && !s.geldi : filtre === "geldi" ? s.istendi && s.geldi : !s.istendi))
      .filter((s) => !q || kucukHarf(s.ad).includes(q))
      .sort((a, b) => (filtre === "bekleyen" ? (b.bekleyenGun ?? 0) - (a.bekleyenGun ?? 0) : 0));
  }, [satirlar, filtre, arama]);

  return (
    <div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-white/50">Gelmesi beklenen</p>
          <p className="text-xl font-semibold text-white">{para.format(bekleyenToplam)}</p>
          <p className="text-xs text-white/45">{sayilar.bekleyen} müvekkil</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-white/50">Parası gelen</p>
          <p className="text-xl font-semibold text-[#32d74b]">{sayilar.geldi}</p>
          <p className="text-xs text-white/45">müvekkil</p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="text-xs text-white/50">Hiç istenmeyen</p>
          <p className="text-xl font-semibold text-white">{sayilar.istenmeyen}</p>
          <p className="text-xs text-white/45">müvekkil</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex flex-wrap rounded-full border border-white/10 bg-white/[0.05] p-1">
          {FILTRELER.map((f) => (
            <button
              key={f.anahtar}
              type="button"
              onClick={() => setFiltre(f.anahtar)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${filtre === f.anahtar ? "bg-white text-[#1d1d1f] shadow" : "text-white/65 hover:text-white"}`}
            >
              {f.ad} <span className="ml-1 text-xs opacity-60">{sayilar[f.anahtar]}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-52 flex-1">
          <input
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder="Müvekkil ara…"
            className={`w-full rounded-full border bg-white/[0.06] px-4 py-2.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#0a84ff] ${arama ? "border-[#0a84ff]" : "border-white/10"}`}
          />
          {arama && (
            <button type="button" onClick={() => setArama("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-[#0a84ff]/20 px-2.5 py-1 text-xs font-semibold text-[#6db8ff]">
              Temizle ×
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.035]">
        {liste.length === 0 && <p className="p-6 text-center text-sm text-white/45">Bu görünümde müvekkil yok.</p>}
        {liste.map((s) => (
          <Link
            key={s.id}
            href={`/kokpit/finans/musteri-iliskileri/${s.id}/odeme-talebi`}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/[0.06] px-5 py-3.5 transition last:border-b-0 hover:bg-white/[0.05]"
          >
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate text-[15px] font-semibold text-white">{s.ad}</p>
              <p className="mt-0.5 text-xs text-white/40">
                {s.istendi ? `${tarih(s.istenmeTarihi)}${s.yol ? ` · ${YOL_ADLARI[s.yol] ?? s.yol}` : ""}` : "Henüz ödeme istenmedi"}
                {!s.telefonVar && !s.epostaVar && " · iletişim bilgisi yok"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {s.istendi ? <Rozet renk="sari">İstendi</Rozet> : <Rozet renk="kirmizi">İstenmedi</Rozet>}
              {s.geldi ? <Rozet renk="yesil">Geldi{s.banka ? ` (${s.banka})` : ""}</Rozet> : <Rozet renk={s.istendi ? "kirmizi" : "gri"}>Gelmedi</Rozet>}
              {s.bekleyenGun !== null && s.bekleyenGun > 0 && <Rozet renk="gri">{s.bekleyenGun} gündür</Rozet>}
            </div>
            <p className="w-32 shrink-0 text-right text-sm font-semibold text-white/85">
              {s.acikAdet > 0 ? para.format(s.acikToplam) : s.istendi ? para.format(s.tutar) : ""}
            </p>
            <span className="text-sm font-medium text-[#6db8ff]">{s.istendi && !s.geldi ? "Aç ›" : "Ödeme iste ›"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
