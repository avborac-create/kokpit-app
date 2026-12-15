import JSZip from "jszip";
import type { Blok, CiktiDokumani, Parca } from "./cikti";

// Word (.docx) dosyasi, ek kutuphane olmadan el ile kurulur (jszip + OOXML).
function xml(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function kosu(p: Parca, kalinZorunlu = false): string {
  const ozellik = `${p.b || kalinZorunlu ? "<w:b/>" : ""}${p.i ? "<w:i/>" : ""}${p.u ? '<w:u w:val="single"/>' : ""}${p.v ? '<w:highlight w:val="yellow"/>' : ""}`;
  const rpr = ozellik ? `<w:rPr>${ozellik}</w:rPr>` : "";
  // Satir sonlari (\n) Word'de <w:br/> olur.
  const icerik = p.m
    .split("\n")
    .map((satir) => (satir ? `<w:t xml:space="preserve">${xml(satir)}</w:t>` : ""))
    .join("<w:br/>");
  return `<w:r>${rpr}${icerik}</w:r>`;
}

function paragraf(b: Blok): string {
  const sol = 360 + (b.girinti ?? 0) * 360;
  const ind = b.onek ? `<w:ind w:left="${sol}" w:hanging="360"/>` : b.girinti ? `<w:ind w:left="${sol}"/>` : "";
  const ara = `<w:spacing w:before="${b.bosluk ? 160 : 0}" w:after="60"/>`;
  const onek = b.onek ? `<w:r><w:t xml:space="preserve">${xml(b.onek)}</w:t></w:r><w:r><w:tab/></w:r>` : "";
  return `<w:p><w:pPr>${b.onek ? '<w:tabs><w:tab w:val="left" w:pos="' + sol + '"/></w:tabs>' : ""}${ara}${ind}</w:pPr>${onek}${b.parcalar.map((p) => kosu(p, b.kalin)).join("")}</w:p>`;
}

function baslikParagrafi(metin: string, duzey: 1 | 2): string {
  return `<w:p><w:pPr><w:pStyle w:val="Baslik${duzey}"/></w:pPr><w:r><w:t xml:space="preserve">${xml(metin)}</w:t></w:r></w:p>`;
}

const STILLER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Baslik1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="0" w:after="60"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Baslik2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="BBBBBB"/></w:pBdr><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
</w:styles>`;

export async function dokumanDocxUret(d: CiktiDokumani): Promise<Buffer> {
  const govde: string[] = [baslikParagrafi(d.baslik, 1)];
  const alt = [d.tarih ? `Duruşma: ${d.tarih}` : null, `Hazırlayan: ${d.hazirlayan}`].filter(Boolean).join("  ·  ");
  govde.push(`<w:p><w:pPr><w:spacing w:after="240"/></w:pPr><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${xml(alt)}</w:t></w:r></w:p>`);
  for (const b of d.bolumler) {
    govde.push(baslikParagrafi(b.ad + (b.ozel ? "  (yalnız hazırlayana özel)" : ""), 2));
    if (b.bloklar.length === 0) govde.push(`<w:p><w:r><w:rPr><w:color w:val="777777"/></w:rPr><w:t>(boş)</w:t></w:r></w:p>`);
    else for (const bl of b.bloklar) govde.push(paragraf(bl));
  }
  const belge = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${govde.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;

  const zip = new JSZip();
  // Klasor girdileri yazilmaz (Word daha temiz acar).
  const ekle = (ad: string, icerik: string) => zip.file(ad, icerik, { createFolders: false });
  ekle(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
  );
  ekle(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  ekle(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  );
  ekle("word/styles.xml", STILLER);
  ekle("word/document.xml", belge);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
