<#
.SYNOPSIS
  מתקין ומפעיל את שולח הוואטסאפ של Wan2GP אוטומטית ברקע ב-Windows (Task Scheduler).

.DESCRIPTION
  מתקין תלויות (npm install), יוצר משימה בשם Wan2GP-WhatsApp-Sender שרצה בכל התחברות,
  ומרימה את השולח מחדש אם הוא נעצר. אחרי ההתקנה פתח http://127.0.0.1:4477/ וסרוק את הברקוד
  (או חבר לפי מספר טלפון).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1
  powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1 -Uninstall
#>
param(
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$TaskName = 'Wan2GP-WhatsApp-Sender'
$PidPath = Join-Path $Here 'sender.pid'

function Stop-ExistingSender {
  if (Test-Path $PidPath) {
    try {
      $oldPid = [int](Get-Content $PidPath -Raw).Trim()
      if ($oldPid -gt 0) {
        Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 1
      }
    } catch {}
    Remove-Item $PidPath -Force -ErrorAction SilentlyContinue
  }
  # הורגים גם שולחים ישנים שלא נרשמו בקובץ ה-PID (למשל ריצה ידנית של node sender.mjs).
  # שני תהליכים על אותה תיקיית .auth מנתקים זה את זה — ואז לא מופיע ברקוד בכלל.
  try {
    $procs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -and $_.CommandLine -match 'sender\.mjs' }
    foreach ($p in $procs) {
      Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    }
  } catch {}
}

if ($Uninstall) {
  Stop-ExistingSender
  try {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  } catch {}
  Write-Host "הוסרה ההפעלה האוטומטית של שולח הוואטסאפ ($TaskName)." -ForegroundColor Yellow
  exit 0
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Error "לא נמצא Node.js בנתיב. התקן Node.js LTS מ-https://nodejs.org ונסה שוב."
  exit 1
}
$nodeExe = $nodeCmd.Source

if (-not (Test-Path (Join-Path $Here 'node_modules'))) {
  Write-Host "מתקין תלויות (Baileys) בתיקיית whatsapp_sender..." -ForegroundColor Cyan
  Push-Location $Here
  try {
    & npm install
  } finally {
    Pop-Location
  }
}

Stop-ExistingSender

$action = New-ScheduledTaskAction -Execute $nodeExe -Argument 'sender.mjs' -WorkingDirectory $Here
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -RestartCount 999 `
  -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -MultipleInstances IgnoreNew

try {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
} catch {}

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings `
  -Description 'Wan2GP WhatsApp daily report sender (Baileys, local only)' | Out-Null
Start-ScheduledTask -TaskName $TaskName
Start-Sleep -Seconds 4

Write-Host ""
Write-Host "שולח הוואטסאפ הותקן ורץ ברקע (Task Scheduler: $TaskName)." -ForegroundColor Green
Write-Host "עכשיו פתח בדפדפן: http://127.0.0.1:4477/" -ForegroundColor Cyan
Write-Host "וסרוק את הברקוד: וואטסאפ -> הגדרות -> מכשירים מקושרים -> קישור מכשיר." -ForegroundColor White
Write-Host "בלי סריקה? חבר לפי מספר טלפון מהדף (0586735953) והזן את הקוד שמופיע בוואטסאפ." -ForegroundColor White
Write-Host "יומן ריצה: $(Join-Path $Here 'sender.log')"
Write-Host "להסרה: powershell -ExecutionPolicy Bypass -File wan2gp\whatsapp_sender\install-autostart.ps1 -Uninstall"
