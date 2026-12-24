// Kisinin bas harfli, kisiye gore sabit renkli yuvarlagi.
const RENKLER = ["#8fd8ff", "#f2b04c", "#45d483", "#d89cf2", "#ff9a8f", "#9fb4ff"];
export function Avatar({ ad }: { ad: string }) {
  const parcalar = ad.trim().split(/\s+/).filter(Boolean);
  const bas = (parcalar.length > 1 ? parcalar[0].charAt(0) + parcalar[parcalar.length - 1].charAt(0) : parcalar[0]?.charAt(0) || "?").toLocaleUpperCase("tr-TR");
  let h = 0;
  for (const c of ad) h = (h * 31 + c.charCodeAt(0)) % RENKLER.length;
  return (
    <span className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold tracking-tight text-[#10161c]" style={{ background: RENKLER[h] }}>
      {bas}
    </span>
  );
}
