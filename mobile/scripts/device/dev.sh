#!/usr/bin/env bash
# mobile/scripts/device/dev.sh
# ─────────────────────────────────────────────────────────────
# On-device test helpers for Atlas Dev (com.benbarshai.atlas.dev). In Git Bash:
#   source mobile/scripts/device/dev.sh
# The phone is Ben's personal phone. Every capture and every input first checks that the
# screen is awake and unlocked and that the focused window belongs to Atlas Dev; otherwise
# nothing is captured or sent (this also rejects the notification shade and other apps).
# Nothing here ever targets Atlas (com.benbarshai.atlas, the Capacitor build).
# Screenshots go to mobile/.device-shots/ (gitignored). Coordinates in the examples are for
# Ben's phone: 1080x2340 px at 450 dpi.
# ─────────────────────────────────────────────────────────────
# Windows-style paths (pwd -W in Git Bash): Git Bash's automatic /c/... conversion breaks on
# this folder's apostrophe ("Ben's Learning") when the path is handed to node.
DEVICE_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && { pwd -W 2>/dev/null || pwd; })
MOBILE_DIR=$(cd "$DEVICE_DIR/../.." && { pwd -W 2>/dev/null || pwd; })
ADB="$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe"   # the real SDK path, never the C:\AndroidSdk junction
PKG=com.benbarshai.atlas.dev
SHOTS="$MOBILE_DIR/.device-shots"
mkdir -p "$SHOTS"

adb_() { timeout 25 "$ADB" "$@"; }

# 0 only when the screen is awake, unlocked, and the focused window belongs to Atlas Dev.
# Works with the Android 16 and 17 dumpsys formats.
fg() {
  local win focus wake
  win=$(adb_ shell dumpsys window 2>/dev/null)
  focus=$(printf '%s\n' "$win" | grep -m1 "mCurrentFocus=")
  wake=$(adb_ shell dumpsys power 2>/dev/null | grep -m1 -o "mWakefulness=[A-Za-z]*")
  [ "$wake" = "mWakefulness=Awake" ] || { echo "SCREEN-NOT-AWAKE ($wake) - nothing captured or sent"; return 1; }
  printf '%s\n' "$win" | grep -q "isKeyguardShowing=true" && { echo "LOCKED - nothing captured or sent"; return 1; }
  case "$focus" in
    *"$PKG/"*) return 0;;
    *) echo "NOT-ATLAS-DEV-IN-FOCUS - nothing captured or sent"; return 1;;
  esac
}

shot()  { fg || return 1; adb_ exec-out screencap -p > "$SHOTS/$1.png" && echo "saved .device-shots/$1.png"; }
tap()   { fg || return 1; adb_ shell input tap "$1" "$2"; }
swipe() { fg || return 1; adb_ shell input swipe "$1" "$2" "$3" "$4" "${5:-300}"; }
key()   { fg || return 1; adb_ shell input keyevent "$1"; }   # 4 = back, 66 = enter
text()  { fg || return 1; adb_ shell input text "$1"; }

# Types a value from mobile/.env.local (for example DEV_TEST_PASSWORD) into the focused
# field. The value is never printed.
type_secret() {
  fg || return 1
  local v
  v=$(grep "^$1=" "$MOBILE_DIR/.env.local" | cut -d= -f2- | tr -d '\r')
  [ -n "$v" ] || { echo "no value for $1"; return 1; }
  v=${v//\'/\'\\\'\'}   # single quotes, escaped for the device shell
  v=${v// /%s}          # `input text` takes %s for a space
  adb_ shell "input text '$v'" >/dev/null && echo "typed $1 (value not shown)"
}

# Opens a link in Atlas Dev only, for example
#   open_dev "exp+atlas://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"
#   open_dev "atlas-dev://workouts/1"
open_dev() { adb_ shell am start -a android.intent.action.VIEW -d "$1" "$PKG" >/dev/null && echo "opened $1"; }

# The JS log of Atlas Dev (clear first with: adb_ logcat -c).
jslog() { adb_ logcat -d -s ReactNativeJS:V ReactNative:V 2>/dev/null | tail -n "${1:-40}"; }

# Crops horizontal strips of a screenshot into one small image (cheaper to review):
#   strips in.png out.png "x,y,w,h" ["x,y,w,h" ...]
strips() { node "$DEVICE_DIR/strips.cjs" "$@"; }

# Screenshot reduced to the page title strip and the tab bar strip.
tabshot() {
  shot "$1" >/dev/null || return 1
  strips "$SHOTS/$1.png" "$SHOTS/$1-strips.png" "0,330,1080,250" "0,2010,1080,200"
}

# Ben asked that the phone stay awake during tests. Atlas Dev already holds the screen on
# while it is in front (dev builds); awake_on covers installs and relaunches. It saves the
# original settings once; awake_off restores them. Always run awake_off before ending.
awake_on() {
  local f="$SHOTS/.phone-settings"
  [ -f "$f" ] || printf '%s %s\n' \
    "$(adb_ shell settings get system screen_off_timeout | tr -d '\r')" \
    "$(adb_ shell settings get global stay_on_while_plugged_in | tr -d '\r')" > "$f"
  adb_ shell settings put system screen_off_timeout 600000
  adb_ shell settings put global stay_on_while_plugged_in 7
  echo "awake on (originals saved: $(cat "$f"))"
}
awake_off() {
  local f="$SHOTS/.phone-settings" t s
  [ -f "$f" ] || { echo "no saved settings, nothing to restore"; return 1; }
  read -r t s < "$f"
  adb_ shell settings put system screen_off_timeout "$t"
  adb_ shell settings put global stay_on_while_plugged_in "$s"
  rm -f "$f"
  echo "restored: timeout=$(adb_ shell settings get system screen_off_timeout | tr -d '\r') stay_on=$(adb_ shell settings get global stay_on_while_plugged_in | tr -d '\r')"
}
