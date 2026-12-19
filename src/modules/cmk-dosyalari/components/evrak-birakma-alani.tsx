"use client";

import { useEffect, useId, useRef, useState } from "react";

export const IZINLI_UZANTILAR = ["pdf", "tif", "tiff", "jpg", "jpeg", "png", "webp", "udf", "docx"];
const AZAMI_BAYT = 4 * 1024 * 1024; // sunucu da dosya başına 4 MB kabul eder

function uzanti(ad: string) {
  return ad.toLowerCase().split(".").pop() ?? "";
}

function boyutYaz(bayt: number) {
  return bayt >= 1024 * 1024 ? `${(bayt / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bayt / 1024))} KB`;
}

// Sayfaya bırakılan dosyanın tarayıcıda açılıp çalışma ekranından çıkılmasını engeller.
// Bırakma bölgesinin kendisi olayı zaten yönetir; bölge dışına bırakılan dosya yok sayılır.
export function useSayfaBirakmaKorumasi() {
  useEffect(() => {
    const dosyaMi = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const durdur = (e: DragEvent) => {
      if (dosyaMi(e)) e.preventDefault();
    };
    window.addEventListener("dragover", durdur);
    window.addEventListener("drop", durdur);
    return () => {
      window.removeEventListener("dragover", durdur);
      window.removeEventListener("drop", durdur);
    };
  }, []);
}

// Sürükle-bırak + "Dosyaları Seç" ile çoklu evrak seçimi. Seçilen dosyalar, bulunduğu <form>'a
// `name` alanıyla gerçek bir dosya girdisi üzerinden iletilir; böylece form eylemi değişmez.
export function EvrakBirakmaAlani({
  name = "dosya",
  ipucu,
  onDegisti,
  disaridan,
}: {
  name?: string;
  ipucu?: string;
  onDegisti?: (sayi: number) => void;
  // Panelin başka bir yerine bırakılan dosyalar: anahtar her değiştiğinde dosyalar aynı doğrulamayla eklenir.
  disaridan?: { anahtar: number; dosyalar: File[] } | null;
}) {
  const [dosyalar, setDosyalar] = useState<File[]>([]);
  const [uyarilar, setUyarilar] = useState<string[]>([]);
  const [suruklenen, setSuruklenen] = useState(false);
  const girdi = useRef<HTMLInputElement>(null);
  const secici = useRef<HTMLInputElement>(null);
  const sayac = useRef(0); // dragenter/dragleave iç içe elemanlarda çift tetiklenir
  const kimlik = useId();

  useSayfaBirakmaKorumasi();

  useEffect(() => {
    const dt = new DataTransfer();
    dosyalar.forEach((d) => dt.items.add(d));
    if (girdi.current) girdi.current.files = dt.files;
    onDegisti?.(dosyalar.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dosyalar]);

  useEffect(() => {
    if (disaridan && disaridan.dosyalar.length > 0) ekle(disaridan.dosyalar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disaridan?.anahtar]);

  // Form gönderilip sıfırlanırsa (form.reset) liste de temizlensin.
  useEffect(() => {
    const form = girdi.current?.form;
    if (!form) return;
    const sifirla = () => {
      setDosyalar([]);
      setUyarilar([]);
    };
    form.addEventListener("reset", sifirla);
    return () => form.removeEventListener("reset", sifirla);
  }, []);

  function ekle(liste: FileList | File[]) {
    const yeniUyarilar: string[] = [];
    const kabul: File[] = [];
    for (const d of Array.from(liste)) {
      if (!IZINLI_UZANTILAR.includes(uzanti(d.name))) {
        yeniUyarilar.push(`"${d.name}" eklenmedi: bu dosya türü desteklenmiyor (PDF, TIF, resim ve UYAP UDF eklenebilir).`);
      } else if (d.size > AZAMI_BAYT) {
        yeniUyarilar.push(`"${d.name}" eklenmedi: ${boyutYaz(d.size)} ile 4 MB sınırını aşıyor. Daha küçük bir dosya seçin.`);
      } else if (d.size === 0) {
        yeniUyarilar.push(`"${d.name}" eklenmedi: dosya boş.`);
      } else {
        kabul.push(d);
      }
    }
    setUyarilar(yeniUyarilar);
    if (kabul.length === 0) return;
    setDosyalar((onceki) => {
      const var_ = new Set(onceki.map((d) => `${d.name}|${d.size}|${d.lastModified}`));
      return [...onceki, ...kabul.filter((d) => !var_.has(`${d.name}|${d.size}|${d.lastModified}`))];
    });
  }

  return (
    <div>
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          sayac.current++;
          setSuruklenen(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={() => {
          sayac.current = Math.max(0, sayac.current - 1);
          if (sayac.current === 0) setSuruklenen(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          sayac.current = 0;
          setSuruklenen(false);
          if (e.dataTransfer.files.length > 0) ekle(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed px-3 py-4 text-center transition-colors ${
          suruklenen ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-white/25 bg-white/[0.03]"
        }`}
      >
        <p className="text-sm font-medium text-white">{suruklenen ? "Bırakın, dosyalar eklensin" : "📎 Dosyaları buraya sürükleyin"}</p>
        <p className="mt-0.5 text-xs text-white/50">ya da</p>
        <button
          type="button"
          onClick={() => secici.current?.click()}
          className="mt-1.5 min-h-9 rounded-lg border border-white/25 bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/15"
        >
          Dosyaları Seç
        </button>
      </div>
      <input
        ref={secici}
        id={kimlik}
        type="file"
        multiple
        accept={IZINLI_UZANTILAR.map((u) => `.${u}`).join(",")}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) ekle(e.target.files);
          e.target.value = "";
        }}
      />
      {/* Forma giden gerçek alan: seçilen dosyalar buraya aktarılır */}
      <input ref={girdi} type="file" name={name} multiple className="hidden" tabIndex={-1} aria-hidden />

      {uyarilar.length > 0 && (
        <ul role="alert" className="mt-2 space-y-0.5 text-xs text-[#ffb340]">
          {uyarilar.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
      )}

      {dosyalar.length > 0 && (
        <ul className="mt-2 divide-y divide-white/[0.08] overflow-hidden rounded-lg border border-white/10 bg-black/10">
          {dosyalar.map((d, i) => (
            <li key={`${d.name}|${d.size}|${d.lastModified}`} className="flex items-center gap-2 px-2.5 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-white" title={d.name}>
                  {d.name}
                </p>
                <p className="text-[11px] text-white/45">{boyutYaz(d.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => setDosyalar((o) => o.filter((_, j) => j !== i))}
                className="h-8 w-8 shrink-0 rounded-full text-lg text-white/50 hover:bg-white/10 hover:text-[#ff7a70]"
                aria-label={`${d.name} dosyasını listeden çıkar`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1.5 text-[11px] text-white/35">{ipucu ?? "PDF, TIF, resim ve UYAP UDF yüklenebilir. Dosya başına en çok 4 MB."}</p>
    </div>
  );
}
