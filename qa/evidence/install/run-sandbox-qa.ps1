$ErrorActionPreference = "Continue"
$outDir = "C:\LumenQA\evidence\install"
$logFile = Join-Path $outDir "sandbox-install-report.txt"
$setupSrc = "C:\LumenBundle\Lumen_1.0.0_x64-setup.exe"
$flagFile = Join-Path $outDir "sandbox-done.flag"
Remove-Item $flagFile -Force -ErrorAction SilentlyContinue

function Log($msg) {
  $ts = (Get-Date).ToString("HH:mm:ss.fff")
  "[$ts] $msg" | Out-File -FilePath $logFile -Append -Encoding utf8
}

"=== LUMEN PHASE 2 SANDBOX INSTALL AUDIT ===" | Out-File -FilePath $logFile -Encoding utf8
Log "OS: $([System.Environment]::OSVersion.VersionString)"
Log "Setup source exists: $(Test-Path $setupSrc)"

# 1. Pre-install clean state
Log "--- PRE-INSTALL STATE ---"
Log "APPDATA\Lumen exists: $(Test-Path "$env:APPDATA\Lumen")"
Log "LOCALAPPDATA\Lumen exists: $(Test-Path "$env:LOCALAPPDATA\Lumen")"
$runKeyPre = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -ErrorAction SilentlyContinue).Lumen
Log "HKCU Run Lumen pre-install: $runKeyPre"

# 2. Silent NSIS install
Log "--- INSTALLING NSIS SETUP (/S) ---"
$p = Start-Process -FilePath $setupSrc -ArgumentList "/S" -Wait -PassThru
Log "Installer exit code: $($p.ExitCode)"
Start-Sleep -Seconds 2

$exeCandidates = @(
  "$env:LOCALAPPDATA\Lumen\lumen.exe",
  "$env:LOCALAPPDATA\Programs\Lumen\lumen.exe",
  "$env:ProgramFiles\Lumen\lumen.exe"
)
$installedExe = $exeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $installedExe) {
  $found = Get-ChildItem "$env:LOCALAPPDATA" -Recurse -Filter "lumen.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { $installedExe = $found.FullName }
}
Log "Installed exe: $installedExe"
if ($installedExe) {
  $installDir = Split-Path $installedExe -Parent
  Log "Install dir files: $((Get-ChildItem $installDir | Select-Object -ExpandProperty Name) -join ', ')"
}

# Check Start Menu shortcut
$startShortcut = Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs" -Recurse -Filter "*Lumen*" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName
Log "Start Menu shortcuts: $($startShortcut -join ', ')"

# 3. First launch & inspect defaults
if ($installedExe) {
  Log "--- FIRST LAUNCH (UNCONSENTED) ---"
  $proc = Start-Process -FilePath $installedExe -PassThru
  Start-Sleep -Seconds 12

  $lumenProcs = Get-Process -Name "lumen","msedgewebview2" -ErrorAction SilentlyContinue | Select-Object Name, Id, @{N='WS_MB';E={[math]::Round($_.WorkingSet64/1MB,2)}}, Threads, HandleCount
  Log "Running processes after 12s:"
  foreach ($lp in $lumenProcs) {
    Log "  $($lp.Name) (PID $($lp.Id)): WS=$($lp.WS_MB)MB | Handles=$($lp.HandleCount)"
  }

  $runKeyPost = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -ErrorAction SilentlyContinue).Lumen
  Log "HKCU Run Lumen after first launch: $runKeyPost"

  $settingsPath = "$env:APPDATA\Lumen\settings.json"
  Log "settings.json exists: $(Test-Path $settingsPath)"
  if (Test-Path $settingsPath) {
    Log "settings.json content:"
    Get-Content $settingsPath | Out-File -FilePath $logFile -Append -Encoding utf8
  }

  $appDataFiles = Get-ChildItem "$env:APPDATA\Lumen" -Recurse -ErrorAction SilentlyContinue | Select-Object FullName, Length
  Log "APPDATA\Lumen files:"
  foreach ($f in $appDataFiles) { Log "  $($f.FullName) ($($f.Length) bytes)" }

  $lumenLog = "$env:APPDATA\Lumen\logs\lumen.log"
  if (Test-Path $lumenLog) {
    Log "lumen.log excerpt (first 40 lines):"
    Get-Content $lumenLog -TotalCount 40 | Out-File -FilePath $logFile -Append -Encoding utf8
  }

  # Network connections by lumen/webview PIDs
  $pids = ($lumenProcs | Select-Object -ExpandProperty Id)
  $conns = Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { $pids -contains $_.OwningProcess -and $_.RemoteAddress -ne "0.0.0.0" -and $_.RemoteAddress -ne "::" -and $_.RemoteAddress -ne "127.0.0.1" }
  Log "Outbound non-loopback TCP connections: $(($conns | Measure-Object).Count)"
  foreach ($c in $conns) { Log "  $($c.OwningProcess) -> $($c.RemoteAddress):$($c.RemotePort) ($($c.State))" }

  # Screenshot in Sandbox
  try {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
    $gfx = [System.Drawing.Graphics]::FromImage($bmp)
    $gfx.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
    $bmp.Save((Join-Path $outDir "sandbox-first-run.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $gfx.Dispose()
    $bmp.Dispose()
    Log "Saved sandbox-first-run.png ($($bounds.Width)x$($bounds.Height))"
  } catch {
    Log "Screenshot failed: $_"
  }

  # 4. Uninstall test
  Log "--- UNINSTALL TEST (/S) ---"
  Stop-Process -Name "lumen" -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  $uninstaller = Get-ChildItem (Split-Path $installedExe -Parent) -Filter "*uninstall*" -ErrorAction SilentlyContinue | Select-Object -First 1
  Log "Uninstaller found: $($uninstaller.FullName)"
  if ($uninstaller) {
    $up = Start-Process -FilePath $uninstaller.FullName -ArgumentList "/S" -Wait -PassThru
    Log "Uninstaller exit code: $($up.ExitCode)"
    Start-Sleep -Seconds 2
  }
  $runKeyAfter = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -ErrorAction SilentlyContinue).Lumen
  Log "HKCU Run Lumen after uninstall: '$runKeyAfter'"
  Log "Install exe still exists: $(Test-Path $installedExe)"
  Log "APPDATA\Lumen still exists (expected after silent /S since prompt is skipped): $(Test-Path "$env:APPDATA\Lumen")"
}

Log "=== SANDBOX AUDIT COMPLETE ==="
"done" | Out-File -FilePath $flagFile -Encoding utf8
