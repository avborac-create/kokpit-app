// Yonetici onerilerini dogrudan bir Claude Code oturumuna cevirir.
// Claude Code "rutin" (routine) API tetikleyicisine istek atar; adres ve anahtar ortam degiskenindedir:
//   CLAUDE_OTURUM_URL    : rutinin "fire" adresi
//   CLAUDE_OTURUM_TOKEN  : rutine ozel API anahtari (kodda/depoda TUTULMAZ)
//   CLAUDE_OTURUM_BETA   : (istege bagli) anthropic-beta basligi degeri
// Ayarli degilse ya da istek basarisizsa oneri kaybolmaz: Gelistirmeler panosunda "Talep" olarak kalir.

export type OturumSonucu = { baslatildi: boolean; not: string };

export async function claudeOturumuBaslat(metin: string): Promise<OturumSonucu> {
  const url = process.env.CLAUDE_OTURUM_URL;
  const token = process.env.CLAUDE_OTURUM_TOKEN;
  if (!url || !token) return { baslatildi: false, not: "Oturum bağlantısı kurulu değil (CLAUDE_OTURUM_URL/TOKEN)." };
  try {
    const beta = process.env.CLAUDE_OTURUM_BETA;
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...(beta ? { "anthropic-beta": beta, "anthropic-version": "2023-06-01" } : {}) },
      body: JSON.stringify({ text: metin }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return { baslatildi: false, not: `Oturum başlatılamadı (HTTP ${r.status}).` };
    return { baslatildi: true, not: "Claude oturumu başlatıldı." };
  } catch {
    return { baslatildi: false, not: "Oturum servisine ulaşılamadı." };
  }
}

export function oturumTalimati(o: { metin: string; tur: string | null; oge: string | null; sayfaYolu: string; gonderen: string }): string {
  return [
    "Kokpit uygulaması (avborac-create/kokpit-app) için YÖNETİCİ önerisi — doğrudan geliştir.",
    `Gönderen: ${o.gonderen} (yönetici). Tür: ${o.tur ?? "belirtilmedi"}. Sayfa: ${o.sayfaYolu}. Seçilen ekran öğesi: ${o.oge ?? "belirtilmedi"}.`,
    "",
    "İstek:",
    o.metin,
    "",
    "Kurallar: CLAUDE.md'ye uy. tsc + eslint + next build temizse yerelde commit et; canlı dala (claude/kokpit-app-architecture-yjhn7s) PUSH ETME. Gönderenin hata payı/geri alma güvenliklerini (düzeltme, iptal, iz) koy. Sonucu Türkçe, teknik olmayan dille özetle ve önizleme/test için ne gerektiğini yaz.",
  ].join("\n");
}
