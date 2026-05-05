#!/bin/zsh
set -e

APP_NAME="${2:-Neutron AI}"
TARGET_DIR="${1:-$HOME/Library/Application Support/$APP_NAME}"

osascript -e "tell application \"${APP_NAME}\" to quit" >/dev/null 2>&1 || true
pkill -f "${APP_NAME}.app" >/dev/null 2>&1 || true

FILES=("onboarding.json" "tokens.json" "internal-settings.json")

echo "Clearing app data in: $TARGET_DIR"
mkdir -p "$TARGET_DIR" >/dev/null 2>&1 || true

for f in "${FILES[@]}"; do
  if [ -f "$TARGET_DIR/$f" ]; then
    rm -f "$TARGET_DIR/$f"
    echo "Removed $f"
  else
    echo "$f not found (skipped)"
  fi

done

echo "Done."
