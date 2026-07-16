#!/usr/bin/env bash
# Family Hub kiosk launcher: finds the Chromium binary (name varies across
# Raspberry Pi OS releases) and disables every idle-blanking path first.
set -u

# Belt and braces: stop X/Wayland session blanking if the tools exist.
command -v xset >/dev/null 2>&1 && {
  xset s off || true
  xset s noblank || true
  xset -dpms || true
}

BROWSER="$(command -v chromium-browser || command -v chromium || true)"
if [ -z "$BROWSER" ]; then
  echo "No chromium binary found (tried chromium-browser, chromium)" >&2
  exit 1
fi

exec "$BROWSER" \
  --kiosk \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --disable-features=TranslateUI \
  --check-for-update-interval=31536000 \
  --autoplay-policy=no-user-gesture-required \
  --force-device-scale-factor=1 \
  "${FAMILY_HUB_URL}/display?token=${FAMILY_HUB_TOKEN}"
