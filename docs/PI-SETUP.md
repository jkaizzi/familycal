# Raspberry Pi + TV Setup

How to turn a Raspberry Pi (400 or any Pi with HDMI) into the Family Hub
wall display, including TV power control and the fix for the display
"timing out."

## What you're building

- The Pi boots straight into Chromium kiosk mode showing
  `https://<your-hub>/display?token=…` full-screen.
- A small service polls the hub's schedule (`Settings → Display` in admin)
  once a minute and turns the TV on/off via HDMI-CEC — or by cutting the
  Pi's HDMI signal for TVs that ignore CEC.
- Nothing on the Pi ever needs a login; the token URL is the only auth.

## One-shot setup

On the Pi (Raspberry Pi OS with desktop, 64-bit recommended):

```bash
git clone https://github.com/<you>/family-hub.git
cd family-hub/scripts
sudo bash setup-pi.sh https://your-hub.example.com <display-token>
sudo reboot
```

The display token and full kiosk URL are shown in **Settings → Display**.
The script is idempotent — re-run it after `git pull` to update.

### What the script does

1. **Disables every screen-blanking path.** This is the fix for the TV
   "timing out": Raspberry Pi OS blanks HDMI output after ~10 idle minutes
   by default, and a kiosk never receives input, so the TV loses signal.
   The script disables desktop blanking (`raspi-config`), kernel console
   blanking (`consoleblank=0`), Wayfire idle/DPMS timeouts, and the kiosk
   launcher additionally runs `xset s off / -dpms` where applicable.
2. Installs Chromium (package name varies by OS release), `cec-ctl`
   (v4l-utils), and Python 3.
3. Writes `/etc/family-hub.env` (hub URL + token) and installs two systemd
   services:
   - `family-hub-kiosk` — Chromium full-screen, auto-restarts if it crashes.
   - `family-hub-display-power` — polls `/api/display-schedule`, issues
     power commands **only on state change** (your TV remote keeps working
     in between).

## Controlling the TV power (HDMI)

Two methods, set in `/etc/family-hub.env` via `FAMILY_HUB_POWER_METHOD`:

| Method | How it works | When to use |
|---|---|---|
| `cec` (default) | Sends HDMI-CEC `image-view-on` / `standby` to the TV | TV supports CEC (Toshiba: "CE-Link"/"Regza Link" — enable it in TV settings) |
| `output` | Turns the Pi's own HDMI signal off/on (`wlr-randr`, falls back to `vcgencmd`) | TV ignores CEC; most TVs auto-sleep shortly after losing signal |
| `both` | Does both | Belt and braces |

After editing the env file: `sudo systemctl restart family-hub-display-power`.

Test CEC support manually:

```bash
cec-ctl -d /dev/cec0 --playback            # register on the CEC bus
cec-ctl -d /dev/cec0 --to 0 --standby      # TV should turn off
cec-ctl -d /dev/cec0 --to 0 --image-view-on  # TV should turn on
```

The on/off windows themselves live in the hub: **Settings → Display →
On/off schedule** (default 06:30–08:30 and 15:00–20:00). The Pi picks up
changes within a minute.

## Troubleshooting

| Symptom | Check |
|---|---|
| TV shows "no signal" after ~10 min | Blanking not fully disabled — re-run `setup-pi.sh` and reboot; verify with `raspi-config` → Display → Screen Blanking = off |
| TV never turns on/off on schedule | `journalctl -u family-hub-display-power -f` — look for `cec failed`; try the manual CEC test above; if the TV is CEC-deaf, switch to `FAMILY_HUB_POWER_METHOD=output` |
| Browser shows an error page | `journalctl -u family-hub-kiosk -f`; check the URL/token in `/etc/family-hub.env` |
| Edges of the UI are cut off | TV overscan — set the TV's picture size to "Just scan"/"Screen fit"/"Native" (TV setting, not Pi) |
| Stale UI after a deploy | The page reloads itself nightly at 3:30 AM; to force it now: `sudo systemctl restart family-hub-kiosk` |
| Everything froze | `sudo systemctl restart family-hub-kiosk` — and check power supply; undervoltage causes ghost crashes |

## Reference

Service files and scripts live in [`scripts/`](../scripts/): `setup-pi.sh`
(installer), `kiosk.sh` (browser launcher), `display-power.py` (power
control), and the two `.service` units. `scripts/README.md` additionally
covers hosting the app itself on the Pi instead of Render.
