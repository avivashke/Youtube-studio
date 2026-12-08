#!/usr/bin/env bash
# One-click Linux/macOS cron setup for Wan2GP Studio Daily YouTube Autopilot
set -euo pipefail

INSTALL_DIR="${1:-$HOME/wan2gp-studio}"
DAILY_COUNT="${2:-2}"
SCHEDULE_HOURS="${3:-6}"

if [ ! -d "$INSTALL_DIR/.git" ]; then
  git clone https://github.com/avivashke/Youtube-studio.git "$INSTALL_DIR"
else
  git -C "$INSTALL_DIR" pull --ff-only
fi

cd "$INSTALL_DIR"
pip install -r requirements.txt -q

CRON_LINE="0 8 * * * cd $INSTALL_DIR && $(which python3) wan2gp/daily_autopilot.py --count $DAILY_COUNT --schedule-hours $SCHEDULE_HOURS --privacy private >> $INSTALL_DIR/logs/cron.log 2>&1"
(crontab -l 2>/dev/null | grep -v "daily_autopilot.py"; echo "$CRON_LINE") | crontab -

echo "Cron installed! Runs every day at 08:00."
echo "Notifications: create wan2gp/notify_config.json (telegram_token / telegram_chat, or callmebot_phone / callmebot_key)."
echo "Test them with: python3 wan2gp/daily_autopilot.py --notify-test"
echo "Place wan2gp/client_secret.json and run once:"
echo "  cd $INSTALL_DIR && python3 wan2gp/daily_autopilot.py --count $DAILY_COUNT --schedule-hours $SCHEDULE_HOURS --privacy private"
