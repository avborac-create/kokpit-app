type Liste = "HIZLI" | "SIK";

// Ayrim (22 Ara kullanici karari): Hizli Dosya = turuncu simsek, Sik Kullanilan = mavi yildiz.
export const LISTE_SIMGESI: Record<Liste, { simge: string; renk: string }> = {
  HIZLI: { simge: "⚡", renk: "text-[#ff9f43]" },
  SIK: { simge: "★", renk: "text-[#5ab0ff]" },
};
