import Link from "next/link";
import { notFound } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { talepGetir } from "@/modules/odeme-talebi/lib/queries";
import { DURUM_ADLARI, talepMetni, talepNo, tarihYaz, tlYaz, toplamHesapla } from "@/modules/odeme-talebi/lib/ortak";
import { TalepTakibi } from "@/modules/odeme-talebi/components/talep-takibi";

export const dynamic = "force-dynamic";

const DURUM_STILI: Record<string, string> = {
  TASLAK: "bg-white/10 text-white/60",
  GONDERILDI: "bg-[#ffd60a]/15 text-[#ffd60a]",
  GELDI: "bg-[#32d74b]/15 text-[#32d74b]",
  IPTAL: "bg-[#ff453a]/15 text-[#ff7a70]",
};

export default async function OdemeTalebiDetaySayfasi({ params }: { params: Promise<{ id: string }> }) {
  if (!(await mevcutKullanici())) return null;
  const { id } = await params;
  const t = await talepGetir(id);
  if (!t) notFound();
  const toplam = toplamHesapla(t.kalemler);
  const metin = talepMetni({ konu: t.konu, kalemler: t.kalemler, hesapMetni: t.hesapMetni });

  return (
    <div className="max-w-4xl pt-3">
      <Link href={`/kokpit/musteriler/${t.musteriId}`} className="text-sm text-[#6db8ff] hover:underline">‹ {t.musteriAdi}</Link>
      <div className="mb-4 mt-1 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          {talepNo(t.no, t.talepTarihi)} <span className="text-base font-normal text-white/50">· Müvekkil Ödeme Talebi</span>
        </h1>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${DURUM_STILI[t.durum] ?? ""}`}>
            {DURUM_ADLARI[t.durum]}
            {t.durum === "GONDERILDI" && t.gonderimTarihi ? ` · ${tarihYaz(t.gonderimTarihi)} · ${t.gonderimYolu}` : ""}
            {t.durum === "GELDI" ? ` · ${tarihYaz(t.geldiTarihi)} · ${t.geldiBanka}` : ""}
          </span>
          {t.durum !== "IPTAL" && <Link href={`/kokpit/odeme-talebi/${id}/duzelt`} className="text-sm text-[#6db8ff] hover:underline">Düzelt</Link>}
        </div>
      </div>

      <div className="glass mb-4 rounded-2xl p-4">
        <p className="mb-3 text-sm text-white/60">
          Tarih: <b className="text-white/85">{tarihYaz(t.talepTarihi)}</b>
          {t.istenenKisi && <> · Kimden istendi: <b className="text-white/85">{t.istenenKisi}</b></>}
          {t.isteyenAdi && <> · Kim istedi: <b className="text-white/85">{t.isteyenAdi}</b></>}
          {t.hatirlatmaTarihi && t.durum === "GONDERILDI" && <> · Hatırlatma: <b className="text-[#ffd60a]">{tarihYaz(t.hatirlatmaTarihi)}</b></>}
          {t.karsiTaraf && <> · Karşı taraf: <b className="text-white/85">{t.karsiTaraf}</b></>}
          {t.konu && <> · Konu: <b className="text-white/85">{t.konu}</b></>}
        </p>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-white/45"><th className="py-1 font-medium">Dosya türü</th><th className="font-medium">Masraf çeşidi</th><th className="font-medium">Dosya no</th><th className="font-medium">İade</th><th className="text-right font-medium">Tutar</th></tr></thead>
          <tbody>
            {t.kalemler.map((k, i) => (
              <tr key={i} className="border-t border-white/10">
                <td className="py-1.5 text-white/85">{k.dosyaTuru}</td><td className="text-white/70">{k.masrafCesidi}</td>
                <td className="text-white/55">{k.dosyaNo || "Henüz yok"}</td>
                <td className={k.iadeVar ? "text-[#32d74b]" : "text-white/45"}>{k.iadeVar ? "Var" : "Yok"}</td>
                <td className="text-right text-white/85">{tlYaz(k.tutar)} ₺</td>
              </tr>
            ))}
            <tr className="border-t border-white/20"><td colSpan={4} className="py-2 text-right font-semibold text-white/70">YEKÜN</td><td className="text-right text-base font-semibold text-white">{tlYaz(toplam)} ₺</td></tr>
          </tbody>
        </table>
      </div>

      <TalepTakibi id={id} durum={t.durum} metin={metin} hatirlatmaTarihi={t.hatirlatmaTarihi} />

      <div className="mt-6">
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-white/55">İşlem izi</h2>
        <ul className="space-y-0.5 text-xs text-white/45">
          {t.izler.map((i, n) => (
            <li key={n}>{new Date(i.tarih).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} · {i.kim} · {i.ozet}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
