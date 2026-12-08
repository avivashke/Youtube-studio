#!/usr/bin/env bash
# macOS/Linux: מפעיל את שולח הוואטסאפ אוטומטית בכל עליית מחשב ומשאיר אותו רץ.
# התקנה:  bash wan2gp/whatsapp_sender/install-autostart.sh
# הסרה:   bash wan2gp/whatsapp_sender/install-autostart.sh --uninstall
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
LABEL="com.wan2gp.whatsapp-sender"

if [ "$(uname -s)" != "Darwin" ]; then
  echo "בלינוקס הרץ ידנית או הוסף ל-crontab עם @reboot:"
  echo "  cd $HERE && node sender.mjs >> sender.log 2>&1"
  exit 0
fi

PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
UID_NUM=$(id -u)

if [ "${1:-}" = "--uninstall" ]; then
  launchctl bootout "gui/$UID_NUM/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "הוסרה ההפעלה האוטומטית של שולח הוואטסאפ."
  exit 0
fi

NODE_BIN=$(command -v node || true)
if [ -z "$NODE_BIN" ]; then
  echo "לא נמצא node בנתיב. התקן Node.js LTS ונסה שוב." >&2
  exit 1
fi
if [ ! -d "$HERE/node_modules" ]; then
  echo "חסרות תלויות. הרץ קודם: cd \"$HERE\" && npm install" >&2
  exit 1
fi

if [ -f "$HERE/sender.pid" ]; then
  kill "$(cat "$HERE/sender.pid")" 2>/dev/null || true
  sleep 1
  rm -f "$HERE/sender.pid"
fi

mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/caffeinate</string>
    <string>-s</string>
    <string>$NODE_BIN</string>
    <string>sender.mjs</string>
  </array>
  <key>WorkingDirectory</key><string>$HERE</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$HERE/sender.out</string>
  <key>StandardErrorPath</key><string>$HERE/sender.err</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$UID_NUM/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$UID_NUM" "$PLIST"
launchctl kickstart -k "gui/$UID_NUM/$LABEL"

echo "השולח יופעל אוטומטית בכל עליית מחשב."
echo "דף החיבור: http://127.0.0.1:4477/ · לוג: $HERE/sender.log"
