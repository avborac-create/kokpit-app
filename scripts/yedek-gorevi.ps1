# Windows Gorev Zamanlayici ("Kokpit Tam Yedek", her gun 23:00) bu betigi calistirir.
# Yedegi alir, ciktiyi yedekler/yedek-gunlugu.txt'ye ekler; hata olursa YEDEK-HATASI.txt yazar ve uyari penceresi gosterir.
$ErrorActionPreference = "Continue"
$kok = Split-Path -Parent $PSScriptRoot
Set-Location $kok
New-Item -ItemType Directory -Force -Path "yedekler" | Out-Null
$cikti = & node -r dotenv/config scripts/tam-yedek-al.mjs --hedef "D:/KOKPIT-YEDEKLERI" 2>&1 | Out-String
$kod = $LASTEXITCODE
$tarih = Get-Date -Format "yyyy-MM-dd HH:mm"
Add-Content -Path "yedekler/yedek-gunlugu.txt" -Value "[$tarih] cikis=$kod`n$cikti"
if ($kod -ne 0) {
  Set-Content -Path "yedekler/YEDEK-HATASI.txt" -Value "[$tarih] Yedek BASARISIZ (cikis=$kod)`n$cikti"
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show("Kokpit yedegi basarisiz oldu. Ayrinti: yedekler\YEDEK-HATASI.txt", "Kokpit Yedek", "OK", "Warning") | Out-Null
} elseif (Test-Path "yedekler/YEDEK-HATASI.txt") {
  Remove-Item "yedekler/YEDEK-HATASI.txt"
}
exit $kod
