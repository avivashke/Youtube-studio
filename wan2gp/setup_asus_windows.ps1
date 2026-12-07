#Requires -Version 5.1
<#
.SYNOPSIS
  One-click setup for Wan2GP Studio Daily YouTube Autopilot on your always-on Asus Windows PC.
  Installs Python/FFmpeg dependencies, registers a Windows Scheduled Task to run daily at 08:00,
  and runs an initial upload/test.
#>

param(
  [string]$InstallDir = "$env:USERPROFILE\wan2gp-studio",
  [string]$RunTime = "08:00",
  [int]$DailyCount = 2,
  [double]$ScheduleHours = 6,
  [string]$Privacy = "private",
  [string]$WhatsAppPhone = "972586735953",
  [string]$WhatsAppKey = ""
)

$ErrorActionPreference = "Stop"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Wan2GP Studio — Asus Always-On Autopilot Setup" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# 1. Ensure Git, Python, FFmpeg via winget if missing
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "[1/5] Installing Git..." -ForegroundColor Yellow
  winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
}
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Host "[1/5] Installing Python 3.12..." -ForegroundColor Yellow
  winget install --id Python.Python.3.12 -e --silent --accept-package-agreements --accept-source-agreements
}
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Write-Host "[1/5] Installing FFmpeg..." -ForegroundColor Yellow
  winget install --id Gyan.FFmpeg -e --silent --accept-package-agreements --accept-source-agreements
}

# 2. Clone or update repo
if (-not (Test-Path $InstallDir)) {
  Write-Host "[2/5] Cloning avivashke/wan2gp-studio into $InstallDir..." -ForegroundColor Yellow
  git clone https://github.com/avivashke/wan2gp-studio.git $InstallDir
} else {
  Write-Host "[2/5] Updating existing repo in $InstallDir..." -ForegroundColor Yellow
  git -C $InstallDir pull --ff-only
}

Set-Location $InstallDir

# 3. Install Python dependencies
Write-Host "[3/5] Installing Python dependencies (edge-tts, Pillow, YouTube API)..." -ForegroundColor Yellow
python -m pip install --upgrade pip -q
python -m pip install -r requirements.txt -q

# 4. Register Windows Scheduled Task (runs daily even if logged off)
Write-Host "[4/5] Creating Windows Scheduled Task 'Wan2GP-Daily-Autopilot' at $RunTime daily..." -ForegroundColor Yellow
$pythonPath = (Get-Command python).Source
$argsStr = "wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy --whatsapp-phone $WhatsAppPhone"
if ($WhatsAppKey -ne "") {
  $argsStr = "$argsStr --whatsapp-key $WhatsAppKey"
}
$action = New-ScheduledTaskAction -Execute $pythonPath -Argument $argsStr -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -Daily -At $RunTime
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries

Register-ScheduledTask -TaskName "Wan2GP-Daily-Autopilot" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Write-Host "  -> Scheduled Task registered! Runs every day at $RunTime." -ForegroundColor Green

# 5. Check for YouTube OAuth client_secret.json
$secretPath = Join-Path $InstallDir "wan2gp\client_secret.json"
if (-not (Test-Path $secretPath)) {
  Write-Host ""
  Write-Host "[5/5] ACTION NEEDED (one-time):" -ForegroundColor Magenta
  Write-Host "  Place your Google OAuth Desktop JSON file at:" -ForegroundColor White
  Write-Host "  $secretPath" -ForegroundColor Yellow
  Write-Host "  Then run your first real upload (opens browser once to sign in to YouTube):" -ForegroundColor White
  Write-Host "  python wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy" -ForegroundColor Green
} else {
  Write-Host "[5/5] Found client_secret.json! Running first real autopilot cycle now..." -ForegroundColor Green
  python wan2gp\daily_autopilot.py --count $DailyCount --schedule-hours $ScheduleHours --privacy $Privacy
}
