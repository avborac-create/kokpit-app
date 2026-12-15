"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { CMKDosyaDurumu } from "@prisma/client";
import { CMKDurumSecici } from "@/modules/cmk-dosyalari/components/cmk-durum-secici";

export type CMKSatiri = {
  id: string;
  adSoyad: string;
  suc: string;
  birim: string;
  dosyaNo: string;
  durusma: string | null;
  durusmaZamani: number | null;
  durusmaIsareti: "yaklasiyor" | "gecmis" | null;
  durum: CMKDosyaDurumu;
  hukum: string | null;
  cezaMiktari: string | null;
  sonrakiKontrol: string | null;
  kontrolGecikti: boolean;
  smsVar: boolean;
  cmkVar: boolean;
  vurgulu: boolean;
};

// Yargi Dosyalari tablosuyla ayni desen (bkz. dava-dosyalari/dosyalar-tablosu.tsx):
// ayni baslik/hucre olculeri, tek satirlik kesilen hucreler, satira cift tiklayinca
// (dokunmatikte tek dokunus) dosya acilir, dokunmatikte sagda "ac" oku.
// Duzeltme yolu: Duzenle baglantisi + durum rozeti (geri alinabilir) satirda kalir.
const SUTUNLAR: { anahtar: string; etiket: string; genislik: number }[] = [
  { anahtar: "adSoyad", etiket: "Müvekkil", genislik: 190 },
  { anahtar: "suc", etiket: "Suç", genislik: 210 },
  { anahtar: "birim", etiket: "Birim", genislik: 220 },
  { anahtar: "dosyaNo", etiket: "Dosya No", genislik: 90 },
  { anahtar: "durusma", etiket: "Duruşma", genislik: 190 },
  { anahtar: "durum", etiket: "Durum", genislik: 160 },
  { anahtar: "hukum", etiket: "Hüküm", genislik: 100 },
  { anahtar: "cezaMiktari", etiket: "Ceza", genislik: 100 },
  { anahtar: "sonrakiKontrol", etiket: "Sonraki Kontrol", genislik: 150 },
  { anahtar: "sms", etiket: "SMS", genislik: 52 },
  { anahtar: "cmk", etiket: "CMK", genislik: 52 },
  { anahtar: "duzenle", etiket: "", genislik: 76 },
];

function Hucre({ children, metin }: { children: React.ReactNode; metin?: string }) {
  return (
    <div className="truncate" title={metin}>
      {children}
    </div>
  );
}

function Isaret({ var_ }: { var_: boolean }) {
  return <span className={var_ ? "text-[#32d74b]" : "text-white/25"}>{var_ ? "✓" : "—"}</span>;
}

export function CMKDosyalarTablosu({ satirlar }: { satirlar: CMKSatiri[] }) {
  const router = useRouter();
  const [aktifId, setAktifId] = useState<string | null>(null);
  // Duruşma sıralaması: yok (liste sırası) → yakından uzağa → uzaktan yakına → yok.
  // "Yakın" = bugünden itibaren en erken olan; geçmiş duruşmalar yaklaşanların ardından
  // (en yeni geçmiş önce) gelir. Tarihi olmayan dosyalar her iki yönde de sonda kalır.
  const [siraDurumu, setSiraDurumu] = useState<{ mod: "yakin" | "uzak"; an: number } | null>(null);
  const durusmaSirasi = siraDurumu?.mod ?? null;
  const siralanmis = useMemo(() => {
    if (!siraDurumu) return satirlar;
    const simdi = siraDurumu.an;
    const var_ = satirlar.filter((d) => d.durusmaZamani !== null);
    const yok = satirlar.filter((d) => d.durusmaZamani === null);
    const gelecek = var_.filter((d) => d.durusmaZamani! >= simdi).sort((a, b) => a.durusmaZamani! - b.durusmaZamani!);
    const gecmis = var_.filter((d) => d.durusmaZamani! < simdi).sort((a, b) => b.durusmaZamani! - a.durusmaZamani!);
    const yakindan = [...gelecek, ...gecmis];
    return [...(siraDurumu.mod === "yakin" ? yakindan : yakindan.reverse()), ...yok];
  }, [satirlar, siraDurumu]);
  const toplam = SUTUNLAR.reduce((t, s) => t + s.genislik, 0);

  function ac(e: React.MouseEvent, id: string) {
    if ((e.target as HTMLElement).closest("a,button,input,label,select,details")) return;
    if (window.getSelection()?.toString()) return;
    router.push(`/kokpit/dava-dosyalari/${id}`);
  }

  return (
    <div className="glass overflow-x-auto rounded-2xl">
      <table
        className="table-fixed text-left text-sm [@media(pointer:coarse)]:[--ac-sutun:52px]"
        style={{ width: `calc(${toplam}px + var(--ac-sutun, 0px))` }}
      >
        <colgroup>
          {SUTUNLAR.map((s) => (
            <col key={s.anahtar} style={{ width: s.genislik }} />
          ))}
          <col className="hidden [@media(pointer:coarse)]:table-column" style={{ width: 52 }} />
        </colgroup>
        <thead className="text-white/50">
          <tr>
            {SUTUNLAR.map((s, i) => (
              <th
                key={s.anahtar}
                className={`select-none whitespace-nowrap py-2 text-left text-[13px] font-medium ${i === 0 ? "pl-3 pr-2.5" : "px-2.5"}`}
              >
                {s.anahtar === "durusma" ? (
                  <button
                    type="button"
                    onClick={() => setSiraDurumu((m) => (m === null ? { mod: "yakin", an: Date.now() } : m.mod === "yakin" ? { mod: "uzak", an: m.an } : null))}
                    title={durusmaSirasi === "yakin" ? "En yakından uzağa (değiştirmek için dokunun)" : durusmaSirasi === "uzak" ? "En uzaktan yakına (sıfırlamak için dokunun)" : "Duruşma tarihine göre sırala"}
                    className={`flex items-center gap-1 whitespace-nowrap ${durusmaSirasi ? "text-white" : "hover:text-white"}`}
                  >
                    {s.etiket} <span aria-hidden="true">{durusmaSirasi === "yakin" ? "↑" : durusmaSirasi === "uzak" ? "↓" : "↕"}</span>
                  </button>
                ) : (
                  s.etiket
                )}
              </th>
            ))}
            <th className="sticky right-0 hidden w-[52px] bg-[var(--yuzey,#1c2432)] p-0 [@media(pointer:coarse)]:table-cell" />
          </tr>
        </thead>
        <tbody>
          {siralanmis.map((d) => (
            <tr
              key={d.id}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a,button,input,label,select,details")) return;
                setAktifId(d.id);
                if (window.matchMedia("(pointer: coarse)").matches) ac(e, d.id);
              }}
              onDoubleClick={(e) => {
                if (!window.matchMedia("(pointer: coarse)").matches) ac(e, d.id);
              }}
              className={`group/satir border-t border-white/[0.06] hover:bg-white/[0.04] [@media(pointer:fine)]:cursor-pointer ${d.vurgulu ? "bg-[var(--accent-soft)]" : ""} ${aktifId === d.id ? "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] shadow-[inset_3px_0_0_var(--accent)]" : ""}`}
            >
              <td className="py-1.5 pl-3 pr-2.5">
                <Hucre metin={d.adSoyad}>
                  <Link
                    href={`/kokpit/dava-dosyalari/${d.id}`}
                    className="font-medium text-[#6db8ff] underline decoration-[#6db8ff]/40 underline-offset-4 hover:decoration-[#6db8ff]"
                  >
                    {d.adSoyad}
                  </Link>
                </Hucre>
              </td>
              <td className="px-2.5 py-1.5 text-white/85">
                <Hucre metin={d.suc}>{d.suc}</Hucre>
              </td>
              <td className="px-2.5 py-1.5 text-white/60">
                <Hucre metin={d.birim}>{d.birim}</Hucre>
              </td>
              <td className="px-2.5 py-1.5 text-white/60">
                <Hucre>{d.dosyaNo}</Hucre>
              </td>
              <td className="px-2.5 py-1.5 text-white/60">
                <Hucre>
                  {d.durusma ?? "—"}
                  {d.durusmaIsareti === "yaklasiyor" && (
                    <span className="ml-2 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[#6db8ff]">Yaklaşıyor</span>
                  )}
                  {d.durusmaIsareti === "gecmis" && (
                    <span className="ml-2 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/40">Geçmiş</span>
                  )}
                </Hucre>
              </td>
              <td className="px-2.5 py-1">
                <CMKDurumSecici id={d.id} durum={d.durum} />
              </td>
              <td className="px-2.5 py-1.5 text-white/60">
                <Hucre metin={d.hukum ?? undefined}>{d.hukum ?? "—"}</Hucre>
              </td>
              <td className="px-2.5 py-1.5 text-white/60">
                <Hucre metin={d.cezaMiktari ?? undefined}>{d.cezaMiktari ?? "—"}</Hucre>
              </td>
              <td className="px-2.5 py-1.5 text-white/60">
                <Hucre>
                  {d.sonrakiKontrol ?? "—"}
                  {d.kontrolGecikti && (
                    <span className="ml-2 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] font-medium text-[#ff7a70]">Gecikti</span>
                  )}
                </Hucre>
              </td>
              <td className="px-2.5 py-1.5">
                <Isaret var_={d.smsVar} />
              </td>
              <td className="px-2.5 py-1.5">
                <Isaret var_={d.cmkVar} />
              </td>
              <td className="px-2.5 py-1.5">
                <Link href={`/kokpit/cmk-dosyalari/${d.id}/duzenle`} className="text-xs text-[var(--link)] hover:underline">
                  Düzenle
                </Link>
              </td>
              <td className="sticky right-0 hidden bg-[var(--yuzey,#1c2432)] p-0 [@media(pointer:coarse)]:table-cell">
                <div className="flex items-center justify-center px-2">
                  <button
                    type="button"
                    onClick={() => router.push(`/kokpit/dava-dosyalari/${d.id}`)}
                    aria-label="Dosyayı aç"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-white/55 active:bg-white/15 active:text-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {satirlar.length === 0 && (
            <tr>
              <td colSpan={SUTUNLAR.length + 1} className="px-4 py-8 text-center text-white/40">
                Kayıt bulunamadı.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
