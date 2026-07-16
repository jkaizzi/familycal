#!/usr/bin/env python3
"""Family Hub display power control for Raspberry Pi.

Polls the hub's /api/display-schedule endpoint once a minute and switches the
TV on/off over HDMI-CEC. CEC commands are issued only on state CHANGE, so the
TV stays controllable with its remote in between.

Requires: v4l-utils (cec-ctl) and the kernel CEC device (/dev/cec0).
Configure via /etc/family-hub.env (see display-power.service).
"""

import json
import os
import subprocess
import sys
import time
import urllib.request

HUB_URL = os.environ.get("FAMILY_HUB_URL", "http://localhost:3000")
TOKEN = os.environ.get("FAMILY_HUB_TOKEN", "")
POLL_SECONDS = int(os.environ.get("FAMILY_HUB_POLL_SECONDS", "60"))
CEC_DEVICE = os.environ.get("FAMILY_HUB_CEC_DEVICE", "/dev/cec0")
# cec    = tell the TV to power on/standby over HDMI-CEC (default)
# output = turn the Pi's HDMI signal itself on/off (wlr-randr / vcgencmd);
#          useful when the TV ignores CEC. Needs WAYLAND_DISPLAY +
#          XDG_RUNTIME_DIR in the unit when using wlr-randr.
# both   = do both
POWER_METHOD = os.environ.get("FAMILY_HUB_POWER_METHOD", "cec")
HDMI_OUTPUT = os.environ.get("FAMILY_HUB_HDMI_OUTPUT", "HDMI-A-1")


def log(msg: str) -> None:
    print(msg, flush=True)


def fetch_should_be_on() -> bool | None:
    url = f"{HUB_URL}/api/display-schedule?token={TOKEN}"
    try:
        with urllib.request.urlopen(url, timeout=10) as res:
            data = json.loads(res.read())
            return bool(data["shouldBeOnNow"])
    except Exception as e:  # network blip: keep current state, retry next poll
        log(f"poll failed: {e}")
        return None


def cec(*args: str) -> None:
    cmd = ["cec-ctl", "-d", CEC_DEVICE, *args]
    try:
        subprocess.run(cmd, check=True, capture_output=True, timeout=15)
        log(f"cec: {' '.join(args)}")
    except Exception as e:
        log(f"cec failed ({' '.join(args)}): {e}")


def hdmi_output(on: bool) -> None:
    """Cut/restore the Pi's own HDMI signal (fallback for CEC-deaf TVs)."""
    state = "--on" if on else "--off"
    for cmd in (
        ["wlr-randr", "--output", HDMI_OUTPUT, state],  # Wayland (Bookworm)
        ["vcgencmd", "display_power", "1" if on else "0"],  # legacy/X11
    ):
        try:
            subprocess.run(cmd, check=True, capture_output=True, timeout=15)
            log(f"hdmi: {' '.join(cmd)}")
            return
        except Exception:
            continue
    log("hdmi: no working output-control method (wlr-randr/vcgencmd)")


def tv_on() -> None:
    if POWER_METHOD in ("cec", "both"):
        cec("--to", "0", "--image-view-on")
        cec("--to", "0", "--active-source", "phys-addr=1.0.0.0")
    if POWER_METHOD in ("output", "both"):
        hdmi_output(True)


def tv_off() -> None:
    if POWER_METHOD in ("cec", "both"):
        cec("--to", "0", "--standby")
    if POWER_METHOD in ("output", "both"):
        hdmi_output(False)


def main() -> None:
    if not TOKEN:
        log("FAMILY_HUB_TOKEN is not set; see /etc/family-hub.env")
        sys.exit(1)

    # Register as a playback device once at startup.
    cec("--playback")

    last_state: bool | None = None
    while True:
        should_be_on = fetch_should_be_on()
        if should_be_on is not None and should_be_on != last_state:
            log(f"state change: {'ON' if should_be_on else 'OFF'}")
            if should_be_on:
                tv_on()
            else:
                tv_off()
            last_state = should_be_on
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    main()
