// Öneri Yolla ile gelen öneriyi GitHub'da kayıt (issue) olarak açar. Bulut oturumları veritabanını
// okuyamadığı için öneriler böylece depodan okunur; Claude saatlik kontrolle bu kayıtları işler.
// Etiket: oneri-yetkili (onay beklemeden geliştirilir) / oneri-onay-bekliyor (kullanıcı değerlendirir).
// GITHUB_ISSUE_TOKEN yoksa sessizce atlanır; hata öneri kaydını ve gönderimi bozmaz.
//
// "Yetkili gönderen": rolü YONETICI olan hesap ya da OZEL_HESAP_EPOSTALARI (virgülle ayrılmış e-posta
// listesi) içinde yer alan hesap (büro sahibinin kendi hesapları).

const DEPO = "avborac-create/kokpit-app";

export type OneriBilgisi = {
  id: string;
  metin: string;
  sayfaYolu: string;
  gonderen: string;
  gonderenEposta: string;
  gonderenRol: string;
  gorselVarMi: boolean;
};

export function yetkiliGonderenMi(rol: string, eposta: string): boolean {
  if (rol === "YONETICI") return true;
  const liste = (process.env.OZEL_HESAP_EPOSTALARI ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return liste.includes(eposta.trim().toLowerCase());
}

async function zamanAsimliIstek(url: string, init: RequestInit) {
  const denetleyici = new AbortController();
  const zamanlayici = setTimeout(() => denetleyici.abort(), 8000);
  try {
    return await fetch(url, { ...init, signal: denetleyici.signal });
  } finally {
    clearTimeout(zamanlayici);
  }
}

export async function oneriyiGelistirmeyeIlet(o: OneriBilgisi): Promise<void> {
  const yetkili = yetkiliGonderenMi(o.gonderenRol, o.gonderenEposta);
  const etiket = yetkili ? "oneri-yetkili" : "oneri-onay-bekliyor";
  const govde = [
    o.metin.slice(0, 4000),
    "",
    `Gönderen: ${o.gonderen}`,
    `Sayfa: ${o.sayfaYolu}`,
    `Ekran görüntüsü: ${o.gorselVarMi ? "var (Kokpit > Öneriler sayfasında)" : "yok"}`,
    `Öneri No: ${o.id}`,
  ].join("\n");

  const githubToken = process.env.GITHUB_ISSUE_TOKEN;
  if (githubToken) {
    try {
      const yanit = await zamanAsimliIstek(`https://api.github.com/repos/${DEPO}/issues`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: `Öneri: ${o.metin.split("\n")[0].trim().slice(0, 80)}`,
          body: govde,
          labels: ["oneri", etiket],
        }),
      });
      if (!yanit.ok) {
        console.error("Öneri GitHub kaydı açılamadı:", yanit.status);
      }
    } catch (e) {
      console.error("Öneri GitHub kaydı hatası:", e);
    }
  }
}
