// Yapboz "seçenek listesi" kutusunun veritabanında JSON olarak duran seçeneklerini okur.
export function secenekDizisi(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
