# Raspberry Pi kiosk setup

Turns a Raspberry Pi 400 + TV into the Family Hub display: Chromium in kiosk
mode showing `/display`, and automatic TV power on/off over HDMI-CEC following
the schedule you set in **Settings → Display**. The Pi can also host the app
itself (§0) so the whole hub is one box.

## Quick setup (recommended)

One command does everything below — disables all screen blanking (the fix for
"the TV keeps timing out / losing signal"), installs Chromium + cec-ctl, and
enables the kiosk + power services:

```bash
git clone https://github.com/<you>/family-hub.git && cd family-hub/scripts
sudo bash setup-pi.sh https://<your-hub-url> <display-token>
sudo reboot
```

The display token (and full kiosk URL) is in **Settings → Display**. Re-run
the script any time; it's idempotent.

**If your TV ignores CEC** (won't turn on/off on schedule), switch the power
method to cutting the Pi's HDMI signal instead: in `/etc/family-hub.env` set
`FAMILY_HUB_POWER_METHOD=output` (or `both`), then
`sudo systemctl restart family-hub-display-power`. Most TVs sleep on their own
shortly after losing signal.

## 0. Hosting the app on the Pi itself (optional but recommended)

```bash
# Node 22 (ARM64)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Get the code onto the Pi (from your dev machine):
#   rsync -av --exclude node_modules --exclude .next --exclude data/runtime \
#     ./ pi@raspberrypi.local:/home/pi/family-hub/
mkdir -p /home/pi/family-hub && cd /home/pi/family-hub

npm install                       # native modules (sharp, prisma) build for ARM here
npm run build                     # one-time; ~5-10 min on a Pi 400
```

**Bring your data with you:** copy `data/runtime/` (SQLite DB + photos) from
your dev machine into `/home/pi/family-hub/data/runtime/`. That carries over
all settings, the display token, uploaded photos, *and the stored Google
Calendar tokens* — no sign-in needed on the Pi. Starting fresh instead:
`npm run db:push && npm run db:seed`.

Copy `.env` too (same values work; keep `AUTH_URL=http://localhost:3001`).

```bash
sudo cp scripts/family-hub-app.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now family-hub-app
curl http://localhost:3001/api/display-schedule   # 401 = up and guarding
```

**Admin access once it lives on the Pi:** Google OAuth only allows
`localhost` redirect URIs over plain HTTP, so from another machine either
(a) SSH-tunnel — `ssh -L 3001:localhost:3001 pi@raspberrypi.local`, then use
`http://localhost:3001/admin` in your laptop browser (OAuth works, since the
browser sees localhost), or (b) install Tailscale on the Pi and your phone,
run `tailscale cert`, add the `https://….ts.net/api/auth/callback/google`
redirect URI in Google Console, and set `AUTH_URL` to the ts.net URL — that
gives phone-friendly admin from anywhere. The TV display and the already-
connected calendars work regardless; tokens are in the database.

## 1. Prerequisites on the Pi

```bash
sudo apt update
sudo apt install -y chromium-browser v4l-utils python3
```

Use Raspberry Pi OS **with desktop** (Chromium needs X/Wayland). Make sure the
Pi is connected to the TV's HDMI port with CEC enabled (TV settings — often
called Anynet+ (Samsung), Bravia Sync (Sony), Simplink (LG), or CEC).

Check CEC works:

```bash
cec-ctl -d /dev/cec0 --playback           # register as a playback device
cec-ctl -d /dev/cec0 --to 0 --standby     # TV should turn off
cec-ctl -d /dev/cec0 --to 0 --image-view-on  # TV should turn on
```

## 2. Install the files

```bash
sudo mkdir -p /opt/family-hub
sudo cp display-power.py /opt/family-hub/
sudo cp family-hub.env.example /etc/family-hub.env
sudo nano /etc/family-hub.env   # set FAMILY_HUB_URL and FAMILY_HUB_TOKEN
```

The token and full kiosk URL are shown (with a copy button) in the admin UI
under **Settings → Display**.

## 3. Enable the services

```bash
sudo cp family-hub-display-power.service /etc/systemd/system/
sudo cp family-hub-kiosk.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now family-hub-display-power family-hub-kiosk
```

- `family-hub-display-power` polls `/api/display-schedule` every minute and
  issues CEC on/standby **only on state change** — your TV remote still works
  in between.
- `family-hub-kiosk` launches Chromium fullscreen at boot and restarts it if
  it ever crashes. The page itself reloads every night at 3:30 AM to keep
  Chromium's memory fresh.

## 4. Recommended Pi housekeeping

- Disable screen blanking: `raspi-config` → Display Options → Screen Blanking → Off.
- Hide the mouse pointer at boot is unnecessary — the page hides the cursor
  after 3 seconds of inactivity.
- If your user isn't `pi`, adjust `User=` in both unit files and the
  `XDG_RUNTIME_DIR` uid.

## Troubleshooting

- `journalctl -u family-hub-display-power -f` — watch schedule polling and CEC.
- `journalctl -u family-hub-kiosk -f` — watch Chromium.
- If the TV switches inputs but won't turn on, try
  `cec-ctl --to 0 --active-source phys-addr=1.0.0.0` with your actual HDMI
  physical address (see `cec-ctl -d /dev/cec0 -S`), and set it in
  `display-power.py` if needed.
