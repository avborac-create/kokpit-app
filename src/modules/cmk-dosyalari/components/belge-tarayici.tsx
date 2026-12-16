"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dugme } from "@/core/ui/button";
import { Girdi } from "@/core/ui/form";
import { evrakYukle, type EvrakHedefi } from "@/modules/cmk-dosyalari/lib/evrak-actions";
import { IZINLI_UZANTILAR } from "@/modules/cmk-dosyalari/components/evrak-birakma-alani";
import { koseBul, perspektifDuzelt, tamKare, temizle, type Koseler, type Resim, type TaramaModu } from "@/modules/cmk-dosyalari/lib/tarama";

type Sayfa = { id: number; resim: Resim; url: string; koseler: Koseler; bulundu: boolean };

const EN_UZUN = 2200;
const SINIR = 3.8 * 1024 * 1024; // sunucu dosya basina 4 MB kabul eder

function tuvaleCiz(resim: Resim) {
  const tuval = document.createElement("canvas");
  tuval.width = resim.width;
  tuval.height = resim.height;
  tuval.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(resim.data), resim.width, resim.height), 0, 0);
  return tuval;
}

function sayfaYap(tuval: HTMLCanvasElement, id: number): Sayfa {
  const { data, width, height } = tuval.getContext("2d")!.getImageData(0, 0, tuval.width, tuval.height);
  const resim = { data, width, height };
  const koseler = koseBul(resim);
  return { id, resim, url: tuval.toDataURL("image/jpeg", 0.8), koseler: koseler ?? tamKare(width, height), bulundu: koseler !== null };
}

async function fotografiOku(dosya: File, id: number) {
  const bitmap = await createImageBitmap(dosya, { imageOrientation: "from-image" });
  const olcek = Math.min(1, EN_UZUN / Math.max(bitmap.width, bitmap.height));
  const tuval = document.createElement("canvas");
  tuval.width = Math.round(bitmap.width * olcek);
  tuval.height = Math.round(bitmap.height * olcek);
  tuval.getContext("2d")!.drawImage(bitmap, 0, 0, tuval.width, tuval.height);
  bitmap.close();
  return sayfaYap(tuval, id);
}

const taranmisTuval = (s: Sayfa, mod: TaramaModu, enUzun: number) => tuvaleCiz(temizle(perspektifDuzelt(s.resim, s.koseler, enUzun), mod));

async function pdfUret(sayfalar: Sayfa[], mod: TaramaModu) {
  const { PDFDocument } = await import("pdf-lib");
  // Boyut siniri asilirsa kalite ve cozunurluk kademeli dusurulur.
  for (const [enUzun, kalite] of [[2000, 0.8], [1800, 0.65], [1500, 0.6], [1200, 0.5], [1000, 0.4]]) {
    const pdf = await PDFDocument.create();
    for (const s of sayfalar) {
      const tuval = taranmisTuval(s, mod, enUzun);
      const jpg = await new Promise<Blob>((tamam, olmadi) => tuval.toBlob((b) => (b ? tamam(b) : olmadi(new Error("Sayfa işlenemedi."))), "image/jpeg", kalite));
      const resim = await pdf.embedJpg(await jpg.arrayBuffer());
      const en = tuval.width > tuval.height ? 842 : 595;
      const boy = (en * tuval.height) / tuval.width;
      pdf.addPage([en, boy]).drawImage(resim, { x: 0, y: 0, width: en, height: boy });
    }
    const bayt = await pdf.save();
    if (bayt.length <= SINIR) return new Uint8Array(bayt);
  }
  throw new Error("Belge 4 MB'a sığmadı. Sayfaları iki ayrı belge olarak kaydedin.");
}

// "Belge yükle": her cihazda dosya seçici açar (PDF, UDF, TIFF, resim); seçilen dosyalar sürükle-bırak ile
// aynı yükleme akışına gider. "Kamerayla çek" (belge tarama) yalnızca dokunmatik/mobil cihazda görünür.
export function BelgeTarayici({ dosyaId, klasorler, ozel, hedef, dosyalarSecildi }: { dosyaId: string; klasorler: string[]; ozel: boolean; hedef: EvrakHedefi; dosyalarSecildi: (dosyalar: File[]) => void }) {
  const [dokunmatik, setDokunmatik] = useState(false);
  const yukleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const guncelle = () => setDokunmatik(mq.matches);
    guncelle();
    mq.addEventListener("change", guncelle);
    return () => mq.removeEventListener("change", guncelle);
  }, []);
  const [acik, setAcik] = useState(false);
  const [sayfalar, setSayfalar] = useState<Sayfa[]>([]);
  const [aktifNo, setAktifNo] = useState(0);
  const [mod, setMod] = useState<TaramaModu>("belge");
  const [onizleme, setOnizleme] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState("");
  const [hata, setHata] = useState("");
  const kameraRef = useRef<HTMLInputElement>(null);
  const galeriRef = useRef<HTMLInputElement>(null);
  const sayacRef = useRef(0);
  const aktif = sayfalar[aktifNo] ?? null;

  // Agir islemlerden once ekranin "isleniyor" yazisini cizmesine izin verir.
  const nefes = () => new Promise((r) => setTimeout(r, 30));

  async function ekle(liste: FileList | null) {
    if (!liste?.length) return;
    const dosyalar = [...liste];
    setHata("");
    setOnizleme(null);
    setMesgul("Fotoğraf işleniyor…");
    await nefes();
    try {
      const yeniler: Sayfa[] = [];
      for (const d of dosyalar) yeniler.push(await fotografiOku(d, ++sayacRef.current));
      setAktifNo(sayfalar.length);
      setSayfalar([...sayfalar, ...yeniler]);
    } catch {
      setHata("Fotoğraf okunamadı. Başka bir fotoğraf deneyin.");
    }
    setMesgul("");
  }

  function degistir(yeni: Sayfa) {
    setOnizleme(null);
    setSayfalar((l) => l.map((s) => (s.id === yeni.id ? yeni : s)));
  }

  function dondur() {
    if (!aktif) return;
    const kaynak = tuvaleCiz(aktif.resim);
    const tuval = document.createElement("canvas");
    tuval.width = kaynak.height;
    tuval.height = kaynak.width;
    const c = tuval.getContext("2d")!;
    c.translate(tuval.width, 0);
    c.rotate(Math.PI / 2);
    c.drawImage(kaynak, 0, 0);
    degistir(sayfaYap(tuval, aktif.id));
  }

  async function onizle(secilenMod: TaramaModu) {
    if (!aktif) return;
    setMesgul("Taranıyor…");
    await nefes();
    setOnizleme(taranmisTuval(aktif, secilenMod, 1400).toDataURL("image/jpeg", 0.8));
    setMesgul("");
  }

  function kapat() {
    if (sayfalar.length > 0 && !window.confirm("Taranan sayfalar kaydedilmeden kapatılsın mı?")) return;
    setSayfalar([]);
    setOnizleme(null);
    setHata("");
    setAcik(false);
  }

  async function kaydet(fd: FormData) {
    setHata("");
    setMesgul("PDF hazırlanıyor ve yükleniyor…");
    await nefes();
    try {
      const ad = String(fd.get("ad") ?? "").trim().replace(/[\\/:*?"<>|]/g, "-") || "Taranan belge";
      const pdf = await pdfUret(sayfalar, mod);
      fd.delete("ad");
      fd.set("dosya", new File([pdf], `${ad}.pdf`, { type: "application/pdf" }));
      await evrakYukle(dosyaId, fd, hedef);
      setSayfalar([]);
      setOnizleme(null);
      setAcik(false);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Yüklenemedi.");
    }
    setMesgul("");
  }

  return (
    <>
      <input
        ref={yukleRef}
        type="file"
        multiple
        accept={IZINLI_UZANTILAR.map((u) => `.${u}`).join(",")}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) dosyalarSecildi(Array.from(e.target.files));
          e.target.value = "";
        }}
      />
      <div className="mb-2 flex gap-2">
        <Dugme type="button" varyant="ikincil" onClick={() => yukleRef.current?.click()} className="w-full !bg-[var(--accent-soft)] !text-[var(--link)]">
          📎 Belge yükle
        </Dugme>
        {dokunmatik && (
          <Dugme type="button" varyant="ikincil" onClick={() => setAcik(true)} className="shrink-0">
            📷 Kamerayla çek
          </Dugme>
        )}
      </div>
      {acik &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#121419] p-3 text-[#ffffff]">
            <div className="mx-auto max-w-xl space-y-3 pb-10">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Kamerayla belge çek</h2>
                <button type="button" onClick={kapat} className="rounded-lg px-3 py-2 text-sm text-[#6db8ff]">
                  Kapat
                </button>
              </div>

              <input ref={kameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void ekle(e.target.files); e.target.value = ""; }} />
              <input ref={galeriRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void ekle(e.target.files); e.target.value = ""; }} />
              <div className="grid grid-cols-2 gap-2">
                <Dugme type="button" disabled={!!mesgul} onClick={() => kameraRef.current?.click()}>
                  {sayfalar.length ? "+ Sayfa çek" : "Kamerayla çek"}
                </Dugme>
                <Dugme type="button" varyant="ikincil" disabled={!!mesgul} onClick={() => galeriRef.current?.click()}>
                  Dosya seç
                </Dugme>
              </div>

              {mesgul && <p className="text-center text-sm text-[#6db8ff]">{mesgul}</p>}
              {hata && <p className="text-sm text-[#ff7a70]">{hata}</p>}

              {sayfalar.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {sayfalar.map((s, i) => (
                    <button key={s.id} type="button" onClick={() => { setAktifNo(i); setOnizleme(null); }} className={`rounded-full border px-3 py-1.5 text-sm ${i === aktifNo ? "border-[#6db8ff] text-[#6db8ff]" : "border-white/20 text-white/60"}`}>
                      Sayfa {i + 1}
                    </button>
                  ))}
                </div>
              )}

              {aktif && (
                <>
                  {onizleme ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={onizleme} alt="Taranmış sayfa" className="mx-auto max-h-[60vh] rounded bg-[#ffffff]" />
                  ) : (
                    <>
                      <p className="text-xs text-white/55">
                        {aktif.bulundu ? "Kenarlar otomatik bulundu. Yanlışsa yuvarlakları köşelere sürükleyin." : "Kenarlar bulunamadı; yuvarlakları belgenin köşelerine sürükleyin."}
                      </p>
                      <KoseSecici sayfa={aktif} degistir={(koseler) => degistir({ ...aktif, koseler })} />
                    </>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Dugme type="button" varyant="ikincil" boyut="kompakt" disabled={!!mesgul} onClick={() => (onizleme ? setOnizleme(null) : void onizle(mod))}>
                      {onizleme ? "Köşeleri düzelt" : "Sonucu gör"}
                    </Dugme>
                    <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={dondur}>
                      Döndür
                    </Dugme>
                    <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => degistir({ ...aktif, koseler: tamKare(aktif.resim.width, aktif.resim.height, 0) })}>
                      Tamamını al
                    </Dugme>
                    <Dugme type="button" varyant="tehlike" boyut="kompakt" onClick={() => { setSayfalar(sayfalar.filter((s) => s.id !== aktif.id)); setAktifNo(Math.max(0, aktifNo - 1)); setOnizleme(null); }}>
                      Sayfayı sil
                    </Dugme>
                  </div>

                  <div className="flex gap-1 rounded-full bg-white/[0.08] p-1">
                    {([["belge", "Temiz"], ["gri", "Siyah-beyaz"], ["renkli", "Orijinal renk"]] as const).map(([anahtar, etiket]) => (
                      <button key={anahtar} type="button" onClick={() => { setMod(anahtar); if (onizleme) void onizle(anahtar); }} className={`flex-1 rounded-full px-2 py-2 text-xs ${mod === anahtar ? "bg-[var(--accent)]" : "text-white/60"}`}>
                        {etiket}
                      </button>
                    ))}
                  </div>

                  <form className="space-y-2 border-t border-white/10 pt-3" action={kaydet}>
                    {ozel && <input type="hidden" name="ozel" value="1" />}
                    <Girdi name="ad" placeholder="Belge adı (ör. Talimat yazısı)" required />
                    <Girdi name="klasor" list="tarayici-klasorler" placeholder="Klasör (ör. İfadeler)" required />
                    <datalist id="tarayici-klasorler">
                      {klasorler.map((k) => (
                        <option key={k} value={k} />
                      ))}
                    </datalist>
                    <Girdi name="evrakTarihi" type="date" title="Belge tarihi (isteğe bağlı)" />
                    <Dugme type="submit" disabled={!!mesgul} className="w-full">
                      Dosyaya kaydet ({sayfalar.length} sayfa, tek PDF)
                    </Dugme>
                  </form>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function KoseSecici({ sayfa, degistir }: { sayfa: Sayfa; degistir: (k: Koseler) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tutulan, setTutulan] = useState<number | null>(null);
  const { width: w, height: h } = sayfa.resim;
  const r = Math.max(w, h) / 40;

  function tasi(e: React.PointerEvent) {
    const svg = svgRef.current;
    if (tutulan === null || !svg) return;
    const kutu = svg.getBoundingClientRect();
    const yeni = [...sayfa.koseler] as Koseler;
    yeni[tutulan] = {
      x: Math.max(0, Math.min(w, ((e.clientX - kutu.left) / kutu.width) * w)),
      y: Math.max(0, Math.min(h, ((e.clientY - kutu.top) / kutu.height) * h)),
    };
    degistir(yeni);
  }

  return (
    // Kenarlardaki tutamaclar kesilmesin diye cevresinde bosluk birakilir.
    <div className="px-4 py-2">
      <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="mx-auto block max-h-[60vh] max-w-full overflow-visible" style={{ aspectRatio: `${w} / ${h}`, touchAction: "none" }} onPointerMove={tasi} onPointerUp={() => setTutulan(null)} onPointerCancel={() => setTutulan(null)}>
        <image href={sayfa.url} width={w} height={h} />
        <polygon points={sayfa.koseler.map((k) => `${k.x},${k.y}`).join(" ")} fill="rgba(10,132,255,0.15)" stroke="#0a84ff" strokeWidth={r / 5} />
        {sayfa.koseler.map((k, i) => (
          <g key={i} onPointerDown={(e) => { svgRef.current?.setPointerCapture(e.pointerId); setTutulan(i); }} style={{ cursor: "grab" }}>
            {/* parmakla yakalanabilsin diye gorunenden genis alan */}
            <circle cx={k.x} cy={k.y} r={r * 2.5} fill="transparent" />
            <circle cx={k.x} cy={k.y} r={r} fill="#ffffff" stroke="#0a84ff" strokeWidth={r / 3} />
          </g>
        ))}
      </svg>
    </div>
  );
}
