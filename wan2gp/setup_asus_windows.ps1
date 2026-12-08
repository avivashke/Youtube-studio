#Requires -Version 5.1
<#
.SYNOPSIS
  One-click setup for Wan2GP Studio Daily YouTube Autopilot on your always-on Asus Windows PC.
  Installs Python/FFmpeg dependencies, writes the notification config, registers a Windows
  Scheduled Task to run daily at 08:00, sends a test notification and runs a first cycle.

.EXAMPLE
  # Telegram only (recommended)
  powershell -ExecutionPolicy Bypass -File .\wan2gp\setup_asus_windows.ps1 `
    -TelegramToken "123456:AA..." -TelegramChat "987654321"

.EXAMPLE
  # CallMeBot WhatsApp (only works while CallMeBot has free slots and you have an apikey)
  powershell -ExecutionPolicy Bypass -File .\wan2gp\setup_asus_windows.ps1 `
    -WhatsAppPhone 972586735953 -WhatsAppKey 123456
#>

param(
  [string]$InstallDir = "$env:USERPROFILE\wan2gp-studio",
  [string]$RunTime = "08:00",
  [int]$DailyCount = 2,
  [double]$ScheduleHours = 6,
  [string]$Privacy = "private",
  # CallMeBot WhatsApp (free, but the bot is often "full" — see README)
  [string]$WhatsAppPhone = "",
  [string]$WhatsAppKey = "",
  # Official Meta WhatsApp Cloud API (free tier: 1000 service messages / month)
  [string]$WaCloudPhoneId = "",
  [string]$WaCloudToken = "",
  [string]$WaCloudTo = "",
  # Telegram (free, no phone limits — recommended fallback)
  [string]$TelegramToken = "",
  [string]$TelegramChat = "",
  [switch]$SkipPull
)

$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/avivashke/Youtube-studio.git"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Wan2GP Studio — Asus Always-On Autopilot Setup" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# 1. Ensure Git, Python, FFmpeg via winget if missing
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "[1/6] Installing Git..." -ForegroundColor Yellow
  winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
}
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Host "[1/6] Installing Python 3.12..." -ForegroundColor Yellow
  winget install --id Python.Python.3.12 -e --silent --accept-package-agreements --accept-source-agreements
}
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Host "[1/6] Installing FFmpeg..." -ForegroundColor Yellow
  winget install --id Gyan.FFmpeg -e --silent --accept-package-agreements --accept-source-agreements
}

# 2. Clone or update repo
if (-not (Test-Path (Join-Path $InstallDir ".git"))) {
  Write-Host "[2/6] Cloning $RepoUrl into $InstallDir..." -ForegroundColor Yellow
  git clone $RepoUrl $InstallDir
} elseif (-not $SkipPull) {
  Write-Host "[2/6] Updating existing repo in $InstallDir..." -ForegroundColor Yellow
  git -C $InstallDir pull --ff-only
} else {
  Write-Host "[2/6] Using existing repo in $InstallDir (pull skipped)." -ForegroundColor Yellow
}

Set-Location $InstallDir

# 3. Install Python dependencies
Write-Host "[3/6] Installing Python dependencies (edge-tts, Pillow, YouTube API)..." -ForegroundColor Yellow
python -m pip install --upgrade pip -q
python -m pip install -r requirements.txt -q

# 4. Write the notification config (gitignored, never committed)
Write-Host "[4/6] Writing notification config..." -ForegroundColor Yellow
$notify = @{}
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
  Write-Host "  -> No notification credentials given. The autopilot still runs; reports stay in logs\." -ForegroundColor DarkYellow
}

# 5. Register Windows Scheduled Task (runs daily, wakes the PC if sleeping)
Write-Host "[5/6] Creating Windows Scheduled Task 'Wan2GP-Daily-Autopilot' at $RunTime daily..." -ForegroundColor Yellow
$pythonPath = (Get-Command python).Source
$argsStr = "wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy"
$action = New-ScheduledTaskAction -Execute $pythonPath -Argument $argsStr -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -Daily -At $RunTime
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries `
  -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 10) -ExecutionTimeLimit (New-TimeSpan -Hours 4)
Register-ScheduledTask -TaskName "Wan2GP-Daily-Autopilot" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Write-Host "  -> Scheduled Task registered! Runs every day at $RunTime." -ForegroundColor Green
Write-Host "  Note: the PC must be powered on. To run while logged off, open Task Scheduler, set" -ForegroundColor DarkYellow
Write-Host "        'Run whether user is logged on or not' and enter the Windows password once." -ForegroundColor DarkYellow

# 6. Test notification + check YouTube OAuth
Write-Host "[6/6] Verifying notifications and YouTube auth..." -ForegroundColor Yellow
if ($notify.Count -gt 0) {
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
