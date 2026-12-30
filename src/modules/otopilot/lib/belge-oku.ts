// Her tür belgeyi tarayıcıda metne çevirir (belge dışarıdaki bir servise gönderilmez).
import { goruntudenMetin } from "@/modules/dava-dosyasi/components/uyap-okuyucu";
import { tiffSayfalari } from "@/modules/otopilot/lib/actions";

export type BelgeOkuma = { metin: string; taranmis: boolean; eksikSayfa: number; okunamadi?: string };
type Ilerleme = (yazi: string) => void;

const EN_COK_OCR_SAYFA = 10;

const uzantisi = (ad: string) => ad.toLowerCase().split(".").pop() ?? "";

const xmlMetni = (xml: string) =>
  xml
    .replace(/<\/(w:p|si|row|p|div|tr)>|<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .trim();

async function zipMetni(dosya: File, yollar: RegExp): Promise<string> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await dosya.arrayBuffer());
  const parcalar = await Promise.all(zip.file(yollar).map((f) => f.async("string")));
  return parcalar.join("\n");
}

async function pdfOku(dosya: File, ilerleme: Ilerleme): Promise<BelgeOkuma> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const belge = await pdfjs.getDocument({ data: await dosya.arrayBuffer() }).promise;
  try {
    const sayfalar: string[] = [];
    let ocr = 0;
    let eksikSayfa = 0;
    for (let n = 1; n <= belge.numPages; n++) {
      ilerleme(`Sayfa ${n}/${belge.numPages} okunuyor…`);
      const sayfa = await belge.getPage(n);
      // Metin parçaları dikey konuma göre satırlara toplanır (tablo satırları bozulmasın).
      const satirlar: { y: number; parcalar: { x: number; s: string }[] }[] = [];
      for (const o of (await sayfa.getTextContent()).items) {
        if (!("str" in o) || !o.str.trim()) continue;
        const [x, y] = [o.transform[4] as number, o.transform[5] as number];
        let satir = satirlar.find((s) => Math.abs(s.y - y) < 3);
        if (!satir) satirlar.push((satir = { y, parcalar: [] }));
        satir.parcalar.push({ x, s: o.str });
      }
      let metin = satirlar
        .sort((a, b) => b.y - a.y)
        .map((s) => s.parcalar.sort((a, b) => a.x - b.x).map((p) => p.s).join(" ").replace(/\s+/g, " "))
        .join("\n");
      // Metin katmanı yoksa (taranmış sayfa) sayfanın resmi okunur.
      if (metin.replace(/\s/g, "").length < 30) {
        if (ocr >= EN_COK_OCR_SAYFA) eksikSayfa++;
        else {
          ocr++;
          const olcu = sayfa.getViewport({ scale: 1 });
          const gorunum = sayfa.getViewport({ scale: 2000 / olcu.width });
          const tuval = document.createElement("canvas");
          tuval.width = Math.round(gorunum.width);
          tuval.height = Math.round(gorunum.height);
          await sayfa.render({ canvasContext: tuval.getContext("2d")!, viewport: gorunum }).promise;
          const resim = await new Promise<Blob | null>((r) => tuval.toBlob(r, "image/png"));
          if (resim) metin = await goruntudenMetin(new File([resim], "sayfa.png", { type: "image/png" }));
        }
      }
      sayfalar.push(metin);
    }
    return { metin: sayfalar.join("\n").trim(), taranmis: ocr > 0, eksikSayfa };
  } finally {
    void belge.destroy();
  }
}

async function oku(dosya: File, ilerleme: Ilerleme): Promise<BelgeOkuma> {
  const u = uzantisi(dosya.name);
  const tamam = (metin: string, taranmis = false): BelgeOkuma => ({ metin: metin.trim(), taranmis, eksikSayfa: 0 });

  if (u === "pdf" || dosya.type === "application/pdf") return pdfOku(dosya, ilerleme);
  if (u === "tif" || u === "tiff" || dosya.type === "image/tiff") {
    const veri = new FormData();
    veri.set("dosya", dosya);
    const s = await tiffSayfalari(veri);
    if ("hata" in s) return { ...tamam(""), okunamadi: s.hata };
    const metinler: string[] = [];
    for (const [i, url] of s.sayfalar.entries()) {
      ilerleme(`Sayfa ${i + 1}/${s.sayfalar.length} okunuyor…`);
      const resim = await (await fetch(url)).blob();
      metinler.push(await goruntudenMetin(new File([resim], "sayfa.jpg", { type: resim.type })));
    }
    return { metin: metinler.join("\n").trim(), taranmis: true, eksikSayfa: s.toplam - s.sayfalar.length };
  }
  if (dosya.type.startsWith("image/")) return tamam(await goruntudenMetin(dosya), true);
  if (u === "docx") return tamam(xmlMetni(await zipMetni(dosya, /^word\/document\.xml$/)));
  if (u === "xlsx") return tamam(xmlMetni(await zipMetni(dosya, /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/)));
  if (u === "udf") {
    const xml = await zipMetni(dosya, /^content\.xml$/);
    return tamam(xml.match(/<content><!\[CDATA\[([\s\S]*?)\]\]><\/content>/)?.[1] ?? "");
  }
  if (["txt", "csv", "md", "json"].includes(u) || (dosya.type.startsWith("text/") && u !== "html")) return tamam(await dosya.text());
  if (["html", "htm", "xml", "eml"].includes(u)) return tamam(xmlMetni(await dosya.text()));
  return { ...tamam(""), okunamadi: "Bu dosya biçiminin içini okuyamıyorum." };
}

// Okuma sırayla yapılır: birkaç belge birden bırakılınca telefon belleği taşmasın.
let sira: Promise<unknown> = Promise.resolve();
export function belgeOku(dosya: File, ilerleme: Ilerleme): Promise<BelgeOkuma> {
  const is = sira.then(() => oku(dosya, ilerleme));
  sira = is.catch(() => {});
  return is;
}

// Esas numaraları: yılı 19xx/20xx olan "2026/123" kalıbı.
export const esasNumaralari = (metin: string) => [...new Set(metin.match(/\b(19|20)\d{2}\/\d{1,6}\b/g) ?? [])];
