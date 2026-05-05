#!/bin/zsh
set -e

BUNDLE_ID="${1:-com.neutron.app}"
APP_NAME="${2:-Neutron AI}"

osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
pkill -f "${APP_NAME}.app" >/dev/null 2>&1 || true

services=("Accessibility" "ScreenCapture" "ListenEvent" "AppleEvents" "Microphone" "Camera")
for s in "${services[@]}"; do
  tccutil reset "$s" "$BUNDLE_ID" >/dev/null 2>&1 || true
done

DB="$HOME/Library/Application Support/com.apple.TCC/TCC.db"
if [ -f "$DB" ] && command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" "DELETE FROM access WHERE client='$BUNDLE_ID' AND service IN ('kTCCServiceAccessibility','kTCCServiceScreenCapture','kTCCServiceListenEvent','kTCCServiceAppleEvents','kTCCServiceMicrophone','kTCCServiceCamera','Accessibility','ScreenCapture','ListenEvent','AppleEvents','Microphone','Camera');" || true
  sqlite3 "$DB" "DELETE FROM access_overrides WHERE client='$BUNDLE_ID';" || true
fi

killall tccd >/dev/null 2>&1 || true

echo "Reset complete for $BUNDLE_ID"
