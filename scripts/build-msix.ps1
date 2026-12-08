param(
  [string]$IdentityName = "",
  [string]$Publisher = "",
  [string]$PublisherDisplayName = "",
  [string]$Version = "1.0.1.0",
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$DistDir = Join-Path $Root "dist-msix"
$StageDir = Join-Path $DistDir "stage"
$AssetsDir = Join-Path $StageDir "Assets"
$ManifestSrc = Join-Path $Root "packaging\msix\AppxManifest.xml"
$SourceIcon = Join-Path $Root "src-tauri\icons\128x128@2x.png"
$OutMsix = Join-Path $DistDir "Lumeen-$($Version -replace '\.\d+$','')-x64.msix"

$MakeAppx = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $MakeAppx) {
  throw "Windows SDK makeappx.exe not found under C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe"
}

if (-not $SkipBuild) {
  Write-Host "[1/3] Building Tauri release binary with embedded frontend (pnpm tauri build --no-bundle)..." -ForegroundColor Cyan
  Push-Location $Root
  try {
    pnpm tauri build --no-bundle
    if ($LASTEXITCODE -ne 0) { throw "pnpm tauri build --no-bundle failed" }
  } finally {
    Pop-Location
  }
}

Write-Host "[2/3] Staging MSIX layout & Store assets..." -ForegroundColor Cyan
if (Test-Path $StageDir) {
  Remove-Item -Recurse -Force $StageDir
}
New-Item -ItemType Directory -Force -Path $AssetsDir | Out-Null

$ReleaseDir = Join-Path $Root "src-tauri\target\release"
$ExePath = Join-Path $ReleaseDir "Lumeen.exe"
if (-not (Test-Path $ExePath)) {
  $ExePath = Join-Path $ReleaseDir "lumen.exe"
}
if (-not (Test-Path $ExePath)) {
  throw "Release executable not found in $ReleaseDir"
}
Copy-Item $ExePath (Join-Path $StageDir "Lumeen.exe") -Force

$WebView2Loader = Join-Path $ReleaseDir "WebView2Loader.dll"
if (Test-Path $WebView2Loader) {
  Copy-Item $WebView2Loader (Join-Path $StageDir "WebView2Loader.dll") -Force
}

Add-Type -AssemblyName System.Drawing
$SrcImg = [System.Drawing.Image]::FromFile($SourceIcon)
function Save-ResizedPng([int]$Width, [int]$Height, [string]$DestPath) {
  $Bmp = New-Object System.Drawing.Bitmap $Width, $Height
  $G = [System.Drawing.Graphics]::FromImage($Bmp)
  $G.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $G.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $G.Clear([System.Drawing.Color]::Transparent)
  $Side = [Math]::Min($Width, $Height)
  $Pad = [int]([Math]::Round($Side * 0.1))
  $DrawSize = $Side - ($Pad * 2)
  $X = [int](($Width - $DrawSize) / 2)
  $Y = [int](($Height - $DrawSize) / 2)
  $G.DrawImage($SrcImg, $X, $Y, $DrawSize, $DrawSize)
  $Bmp.Save($DestPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $G.Dispose()
  $Bmp.Dispose()
}

try {
  Save-ResizedPng 44 44 (Join-Path $AssetsDir "Square44x44Logo.png")
  Save-ResizedPng 50 50 (Join-Path $AssetsDir "StoreLogo.png")
  Save-ResizedPng 150 150 (Join-Path $AssetsDir "Square150x150Logo.png")
  Save-ResizedPng 310 150 (Join-Path $AssetsDir "Wide310x150Logo.png")
} finally {
  $SrcImg.Dispose()
}

[xml]$Xml = Get-Content -Path $ManifestSrc -Raw -Encoding UTF8
if ($IdentityName) { $Xml.Package.Identity.Name = $IdentityName }
if ($Publisher) { $Xml.Package.Identity.Publisher = $Publisher }
if ($PublisherDisplayName) { $Xml.Package.Properties.PublisherDisplayName = $PublisherDisplayName }
$Xml.Package.Identity.Version = $Version
$StageManifest = Join-Path $StageDir "AppxManifest.xml"
$Xml.Save($StageManifest)

Write-Host "[3/3] Packing MSIX with makeappx.exe..." -ForegroundColor Cyan
if (Test-Path $OutMsix) {
  Remove-Item -Force $OutMsix
}
& $MakeAppx pack /d $StageDir /p $OutMsix /o
if ($LASTEXITCODE -ne 0) {
  throw "makeappx.exe failed with exit code $LASTEXITCODE"
}

Write-Host "MSIX package ready: $OutMsix" -ForegroundColor Green
