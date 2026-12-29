"use client";

export function YazdirDugmesi() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded border border-black bg-white px-4 py-2 text-sm font-semibold text-black">
      🖨 Yazdır
    </button>
  );
}
