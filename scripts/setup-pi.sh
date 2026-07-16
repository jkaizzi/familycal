#!/usr/bin/env bash
# Family Hub — one-shot Raspberry Pi kiosk setup.
#
#   sudo bash setup-pi.sh <hub-url> <display-token>
#   e.g. sudo bash setup-pi.sh https://your-hub.example.com abc123...
#
# Does, idempotently:
#   1. Disables every screen-blanking path (the "TV keeps timing out" fix)
#   2. Installs Chromium, cec-ctl (v4l-utils), python3
#   3. Installs the kiosk + HDMI-CEC power services pointed at your hub
set -euo pipefail

HUB_URL="${1:?usage: sudo bash setup-pi.sh <hub-url> <display-token>}"
TOKEN="${2:?usage: sudo bash setup-pi.sh <hub-url> <display-token>}"
HUB_URL="${HUB_URL%/}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KIOSK_USER="${SUDO_USER:-pi}"
KIOSK_UID="$(id -u "$KIOSK_USER")"

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo."; exit 1; }

echo "==> 1/4 Disabling screen blanking (console + desktop)"
# Desktop blanking (X11 and Wayland) via raspi-config, if present.
command -v raspi-config >/dev/null && raspi-config nonint do_blanking 1 || true
# Kernel console blanking.
CMDLINE=/boot/firmware/cmdline.txt
[ -f "$CMDLINE" ] || CMDLINE=/boot/cmdline.txt
if [ -f "$CMDLINE" ] && ! grep -q consoleblank "$CMDLINE"; then
  sed -i '1 s/$/ consoleblank=0/' "$CMDLINE"
  echo "    added consoleblank=0 to $CMDLINE"
fi
# Wayfire (Bookworm default compositor) idle/dpms off, if config exists.
WAYFIRE_INI="/home/$KIOSK_USER/.config/wayfire.ini"
if [ -f "$WAYFIRE_INI" ] && ! grep -q "dpms_timeout" "$WAYFIRE_INI"; then
  printf "\n[idle]\ndpms_timeout=-1\nscreensaver_timeout=-1\n" >> "$WAYFIRE_INI"
  echo "    disabled wayfire idle blanking"
fi
# labwc (newer Bookworm images): swayidle-style blanking is off by default,
# raspi-config handles it above.

echo "==> 2/4 Installing packages"
apt-get update -qq
apt-get install -y --no-install-recommends v4l-utils python3 >/dev/null
apt-get install -y --no-install-recommends chromium-browser >/dev/null 2>&1 \
  || apt-get install -y --no-install-recommends chromium >/dev/null

echo "==> 3/4 Installing Family Hub files"
mkdir -p /opt/family-hub
install -m 0755 "$SCRIPT_DIR/display-power.py" /opt/family-hub/
install -m 0755 "$SCRIPT_DIR/kiosk.sh" /opt/family-hub/
cat > /etc/family-hub.env <<EOF
FAMILY_HUB_URL=$HUB_URL
FAMILY_HUB_TOKEN=$TOKEN
#FAMILY_HUB_POLL_SECONDS=60
#FAMILY_HUB_CEC_DEVICE=/dev/cec0
# cec (default) | output (cut Pi HDMI signal; for CEC-deaf TVs) | both
#FAMILY_HUB_POWER_METHOD=cec
#FAMILY_HUB_HDMI_OUTPUT=HDMI-A-1
EOF
chmod 600 /etc/family-hub.env

for unit in family-hub-kiosk family-hub-display-power; do
  sed -e "s/^User=pi$/User=$KIOSK_USER/" \
      -e "s#/run/user/1000#/run/user/$KIOSK_UID#" \
      "$SCRIPT_DIR/$unit.service" > "/etc/systemd/system/$unit.service"
done

echo "==> 4/4 Enabling services"
systemctl daemon-reload
systemctl enable --now family-hub-display-power family-hub-kiosk

echo
echo "Done. Useful checks:"
echo "  journalctl -u family-hub-kiosk -f          # watch the browser"
echo "  journalctl -u family-hub-display-power -f  # watch schedule/CEC"
echo "  cec-ctl -d /dev/cec0 --to 0 --standby      # test: TV should turn off"
echo
echo "If blanking settings changed above, reboot once: sudo reboot"
