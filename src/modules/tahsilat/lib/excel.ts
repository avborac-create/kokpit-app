import type { Worksheet } from "exceljs";
import type { Hucre } from "./oku";

// Çalışma sayfasını düz tabloya çevirir; formüllü hücrede hesaplanmış değer alınır.
export function exceldenTablo(ws: Worksheet): Hucre[][] {
  const satirlar: Hucre[][] = [];
  ws.eachRow({ includeEmpty: true }, (row) => {
    const s: Hucre[] = [];
    row.eachCell({ includeEmpty: true }, (c, i) => {
      let v: unknown = c.value;
      if (v && typeof v === "object" && !(v instanceof Date)) v = "result" in v ? (v as { result?: unknown }).result : c.text;
      s[i - 1] = typeof v === "string" || typeof v === "number" || v instanceof Date ? v : v == null ? null : String(v);
    });
    satirlar.push(Array.from(s, (x) => x ?? null));
  });
  return satirlar;
}
