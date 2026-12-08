#Requires -Version 5.1
<#
.SYNOPSIS
  One-click setup for Wan2GP Studio Daily YouTube Autopilot on your always-on Asus Windows PC.

.DESCRIPTION
  Installs Node.js / Python / FFmpeg / Git (winget), pulls the repo, installs Python and Node
  dependencies, installs the FREE WhatsApp sender (your own number -> yourself, Baileys),
  writes the notification config, registers the 08:00 Windows Scheduled Task, and verifies
  the whole notification path with a test message.

.EXAMPLE
  # Default: reports arrive in your own WhatsApp ("Message yourself"), free, no Meta account
  powershell -ExecutionPolicy Bypass -File .\wan2gp\setup_asus_windows.ps1 -WhatsAppNumber 0586735953

.EXAMPLE
  # Add Telegram as a second (backup) channel
  powershell -ExecutionPolicy Bypass -File .\wan2gp\setup_asus_windows.ps1 -WhatsAppNumber 0586735953 `
    -TelegramToken "123456:AA..." -TelegramChat "987654321"
#>

param(
  [string]$InstallDir = "$env:USERPROFILE\wan2gp-studio",
  [string]$RunTime = "08:00",
  [int]$DailyCount = 2,
  [double]$ScheduleHours = 6,
  [string]$Privacy = "private",
  # Free WhatsApp sender: your own number, used to pair the device (optional)
  [string]$WhatsAppNumber = "",
  [switch]$NoWhatsApp,
  # Optional extra channels (all free)
  [string]$TelegramToken = "",
  [string]$TelegramChat = "",
  # Legacy / optional channels
  [string]$WhatsAppPhone = "",
  [string]$WhatsAppKey = "",
  [string]$WaCloudPhoneId = "",
  [string]$WaCloudToken = "",
  [string]$WaCloudTo = "",
  [switch]$SkipPull
)

$ErrorActionPreference = "Stop"

# Guard against a paste that merges lines: -RunTime must be HH:mm and the phone must be digits.
if ($RunTime -notmatch '^\d{1,2}:\d{2}$') {
  Write-Error "Invalid -RunTime '$RunTime'. Expected HH:mm, e.g. -RunTime 08:00"
  exit 1
}
if ($WhatsAppNumber -ne "") { $WhatsAppNumber = ($WhatsAppNumber -replace '\D', '') }

$RepoUrl = "https://github.com/avivashke/Youtube-studio.git"
$SenderUrl = "http://127.0.0.1:4477/send"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Wan2GP Studio - Asus Always-On Autopilot Setup" -ForegroundColor Cyan
Write-Host "  All steps are free (no paid services)" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# 1. Ensure Git, Node.js, Python, FFmpeg via winget if missing
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "[1/7] Installing Git..." -ForegroundColor Yellow
  winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[1/7] Installing Node.js LTS..." -ForegroundColor Yellow
  winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Host "[1/7] Installing Python 3.12..." -ForegroundColor Yellow
  winget install --id Python.Python.3.12 -e --silent --accept-package-agreements --accept-source-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Host "[1/7] Installing FFmpeg..." -ForegroundColor Yellow
  winget install --id Gyan.FFmpeg -e --silent --accept-package-agreements --accept-source-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}

# 2. Clone or update the repo
if (-not (Test-Path (Join-Path $InstallDir ".git"))) {
  Write-Host "[2/7] Cloning $RepoUrl into $InstallDir..." -ForegroundColor Yellow
  git clone $RepoUrl $InstallDir
} elseif (-not $SkipPull) {
  Write-Host "[2/7] Updating existing repo in $InstallDir..." -ForegroundColor Yellow
  git -C $InstallDir pull --ff-only
} else {
  Write-Host "[2/7] Using existing repo in $InstallDir (pull skipped)." -ForegroundColor Yellow
}

Set-Location $InstallDir

# 3. Install Python dependencies
Write-Host "[3/7] Installing Python dependencies (edge-tts, Pillow, YouTube API)..." -ForegroundColor Yellow
python -m pip install --upgrade pip -q
python -m pip install -r requirements.txt -q

# 4. Install + start the free WhatsApp sender (your number -> yourself)
$useWhatsApp = -not $NoWhatsApp
if ($useWhatsApp) {
  Write-Host "[4/7] Installing the free WhatsApp sender (Baileys)..." -ForegroundColor Yellow
  $senderDir = Join-Path $InstallDir "wan2gp\whatsapp_sender"
  Push-Location $senderDir
  try {
    if (-not (Test-Path "node_modules")) { npm install }
  } finally {
    Pop-Location
  }
  if ($WhatsAppNumber -ne "") {
    # No WA_PAIR_PHONE here on purpose: asking for a pairing code makes WhatsApp stop
    # issuing QR codes, and the sender then shows no QR at all. The QR is the default;
    # pairing is opt-in from the local page (or WA_AUTO_PAIR=1).
    $envFile = Join-Path $senderDir ".env"
    if (Test-Path $envFile) {
      $kept = @(Get-Content $envFile | Where-Object { $_ -notmatch '^\s*WA_PAIR_PHONE\s*=' })
      if ($kept.Count -gt 0) {
        Set-Content -Path $envFile -Value $kept -Encoding ASCII
      } else {
        Remove-Item $envFile -Force -ErrorAction SilentlyContinue
      }
    }
  }
  powershell -ExecutionPolicy Bypass -File (Join-Path $senderDir "install-autostart.ps1")
} else {
  Write-Host "[4/7] WhatsApp sender skipped (-NoWhatsApp)." -ForegroundColor DarkYellow
}

# 5. Write the notification config (gitignored, never committed)
Write-Host "[5/7] Writing notification config..." -ForegroundColor Yellow
$notify = [ordered]@{}
if ($useWhatsApp)        { $notify["wa_local_url"]    = $SenderUrl }
if ($WhatsAppPhone -ne "") { $notify["callmebot_phone"] = $WhatsAppPhone }
if ($WhatsAppKey   -ne "") { $notify["callmebot_key"]   = $WhatsAppKey }
if ($WaCloudPhoneId -ne "") { $notify["wa_cloud_phone_id"] = $WaCloudPhoneId }
if ($WaCloudToken   -ne "") { $notify["wa_cloud_token"]   = $WaCloudToken }
if ($WaCloudTo      -ne "") { $notify["wa_cloud_to"]      = $WaCloudTo }
if ($TelegramToken  -ne "") { $notify["telegram_token"]   = $TelegramToken }
if ($TelegramChat   -ne "") { $notify["telegram_chat"]    = $TelegramChat }

$configPath = Join-Path $InstallDir "wan2gp\notify_config.json"
if ($notify.Count -gt 0) {
  $notify | ConvertTo-Json | Set-Content -Path $configPath -Encoding UTF8
  Write-Host "  -> Saved $($notify.Count) notification field(s) to wan2gp\notify_config.json" -ForegroundColor Green
} else {
  Write-Host "  -> No notification channel configured. The autopilot still runs; reports stay in logs\." -ForegroundColor DarkYellow
}

# 6. Register the daily Windows Scheduled Task (wakes the PC if sleeping)
Write-Host "[6/7] Creating Windows Scheduled Task 'Wan2GP-Daily-Autopilot' at $RunTime daily..." -ForegroundColor Yellow
$pythonPath = (Get-Command python).Source
$argsStr = "wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy"
$action = New-ScheduledTaskAction -Execute $pythonPath -Argument $argsStr -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -Daily -At $RunTime
$taskSettings = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries `
  -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 10) -ExecutionTimeLimit (New-TimeSpan -Hours 4)
Register-ScheduledTask -TaskName "Wan2GP-Daily-Autopilot" -Action $action -Trigger $trigger -Settings $taskSettings -Force | Out-Null
Write-Host "  -> Scheduled Task registered! Runs every day at $RunTime." -ForegroundColor Green
Write-Host "  Note: the PC must be powered on. To run while logged off, open Task Scheduler, set" -ForegroundColor DarkYellow
Write-Host "        'Run whether user is logged on or not' and enter the Windows password once." -ForegroundColor DarkYellow

# 7. Test notification + check YouTube OAuth
Write-Host "[7/7] Verifying notifications and YouTube auth..." -ForegroundColor Yellow
if ($useWhatsApp) {
  Write-Host ""
  Write-Host "ACTION NEEDED (one-time): link your WhatsApp to the sender." -ForegroundColor Magenta
  Write-Host "  1. Open http://127.0.0.1:4477/ in the browser on this PC." -ForegroundColor White
  Write-Host "  2. WhatsApp -> Settings -> Linked devices -> Link a device, and scan the QR." -ForegroundColor White
  if ($WhatsAppNumber -ne "") {
    Write-Host "     (or type $WhatsAppNumber on that page and use 'Link with phone number')" -ForegroundColor White
  }
  Write-Host "  3. Re-run: python wan2gp\daily_autopilot.py --notify-test" -ForegroundColor Green
}
if ($notify.Count -gt 0 -and -not $useWhatsApp) {
  python wan2gp\daily_autopilot.py --notify-test
  if ($LASTEXITCODE -ne 0) {
    Write-Host "  -> Test notification FAILED. Check the credentials above." -ForegroundColor Red
  }
}

$secretPath = Join-Path $InstallDir "wan2gp\client_secret.json"
if (-not (Test-Path $secretPath)) {
  Write-Host ""
  Write-Host "ACTION NEEDED (one-time):" -ForegroundColor Magenta
  Write-Host "  Put your Google OAuth Desktop JSON file at:" -ForegroundColor White
  Write-Host "  $secretPath" -ForegroundColor Yellow
  Write-Host "  Then run the first cycle manually (opens the browser ONCE to approve YouTube upload):" -ForegroundColor White
  Write-Host "  python wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy --dry-run" -ForegroundColor Green
} elseif (Test-Path (Join-Path $InstallDir "wan2gp\token.json")) {
  Write-Host "  -> YouTube OAuth already authorized (wan2gp\token.json found)." -ForegroundColor Green
} else {
  Write-Host "  -> First run will open the browser once to authorize uploads. Do it now:" -ForegroundColor Green
  python wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy
}
