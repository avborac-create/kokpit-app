# Gunluk tam yedek: Windows Gorev Zamanlayici "Kokpit Tam Yedek" bunu 23:00'te calistirir. Yalniz yedek alir, veritabanina yazmaz.
# Hedefler: yerel yedekler/, D:/KOKPIT-YEDEKLERI ve Google Drive (G:\Drive'im\KOKPIT-YEDEKLERI). Drive yoksa gorev HATA verir.
$kok = Split-Path -Parent $PSScriptRoot
Set-Location $kok
New-Item -ItemType Directory -Force -Path "yedekler" | Out-Null
$tarih = Get-Date -Format "yyyy-MM-dd HH:mm"

function Bildir-Hata($mesaj, $kod) {
  Add-Content -Path "yedekler/yedek-gunlugu.txt" -Value "=== $tarih (HATA, cikis kodu $kod) ===`r`n$mesaj" -Encoding utf8
  Set-Content -Path "yedekler/YEDEK-HATASI.txt" -Value "Tarih: $tarih`r`nCikis kodu: $kod`r`n$mesaj" -Encoding utf8
  msg * /TIME:0 "Kokpit yedegi BASARISIZ ($tarih). Ayrinti: yedekler\YEDEK-HATASI.txt" 2>$null
}

$drive = Get-ChildItem "G:\" -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "Drive*" -or $_.Name -like "My Drive*" } | Select-Object -First 1
if (-not $drive) {
  # Drive calismiyorsa baslat ve 60 sn bekle
  $exe = Get-ChildItem "C:\Program Files\Google\Drive File Stream" -Filter GoogleDriveFS.exe -Recurse -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
  if ($exe) { Start-Process $exe.FullName }
  for ($i = 0; $i -lt 12 -and -not $drive; $i++) {
    Start-Sleep 5
    $drive = Get-ChildItem "G:\" -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "Drive*" -or $_.Name -like "My Drive*" } | Select-Object -First 1
  }
}
$hedefler = @("--hedef", "D:/KOKPIT-YEDEKLERI")
$driveYok = -not $drive
if (-not $driveYok) {
  $driveHedef = Join-Path $drive.FullName "KOKPIT-YEDEKLERI"
  New-Item -ItemType Directory -Force -Path $driveHedef | Out-Null
  $hedefler += @("--hedef", $driveHedef)
}

# Drive olmasa da yerel (D:) yedek ALINIR; Drive yoksa sonunda hata bildirilir.
$cikti = & node -r dotenv/config scripts/tam-yedek-al.mjs @hedefler 2>&1 | Out-String
$kod = $LASTEXITCODE
if ($driveYok -and $kod -eq 0) {
  $cikti += "`r`nUYARI: Google Drive surucusu (G:) bulunamadi; yedek yalniz yerel/D: alindi, Drive kopyasi YOK."
  $kod = 2
}
Add-Content -Path "yedekler/yedek-gunlugu.txt" -Value "=== $tarih (cikis kodu $kod) ===`r`n$cikti" -Encoding utf8
if ($kod -ne 0) {
  Bildir-Hata $cikti $kod
} else {
  Remove-Item "yedekler/YEDEK-HATASI.txt" -ErrorAction SilentlyContinue
  # Drive alani sinirli (15 GB hesap): yalniz BASARILI yedekten sonra, Drive'daki en yeni 7 tam yedegi tut, eskileri sil.
  # Yalniz "kokpit-tam-yedek-" ile baslayan klasorlere dokunur; D: ve yerel yedekler silinmez.
  $eskiler = Get-ChildItem -LiteralPath $driveHedef -Directory | Where-Object { $_.Name -like "kokpit-tam-yedek-*" -and $_.Name -notlike "*.tmp" } | Sort-Object Name -Descending | Select-Object -Skip 7
  foreach ($e in $eskiler) {
    Remove-Item -LiteralPath $e.FullName -Recurse -Force
    Add-Content -Path "yedekler/yedek-gunlugu.txt" -Value "Drive'dan eski yedek silindi: $($e.Name)" -Encoding utf8
  }
}
exit $kod
