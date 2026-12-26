// Karsi taraf alacaginin odeme asamasi (istemci ve sunucu ortak).
export const ODEME_ASAMALARI = {
  IKO: "İcraya konulmadan ödendi",
  IKSO: "İcraya konulduktan sonra ödendi",
} as const;

export type OdemeAsamasi = keyof typeof ODEME_ASAMALARI;

export const ASAMA_KISALTMASI: Record<OdemeAsamasi, string> = { IKO: "İKÖ", IKSO: "İKSÖ" };

export function asamaMi(v: unknown): v is OdemeAsamasi {
  return v === "IKO" || v === "IKSO";
}

export function asamaKisaltmasi(v: string | null | undefined): string | null {
  return asamaMi(v) ? ASAMA_KISALTMASI[v] : null;
}

export type AlacakDuzenleme = {
  id: string;
  tahsilEdildiMi: boolean;
  tutar: number;
  aciklama: string;
  asama: string | null;
  tahsilTarihi: string | null; // yyyy-aa-gg
  dekontAd: string | null;
  sonIz: string | null;
};
