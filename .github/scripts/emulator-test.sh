#!/usr/bin/env bash
# Runs inside the Android emulator job: installs the released APK, launches it and saves logs.
set -u
OUT="$GITHUB_WORKSPACE/emulator-out"
mkdir -p "$OUT"

curl -fsSL -o "$OUT/app.apk" "https://github.com/samkhan12/open_business/releases/latest/download/idrisian-bros.apk" \
  || { echo "could not download APK" > "$OUT/summary.txt"; exit 0; }

{
  echo "device: $(adb shell getprop ro.product.model) / Android $(adb shell getprop ro.build.version.release) (API $(adb shell getprop ro.build.version.sdk))"
  echo "apk size: $(stat -c %s "$OUT/app.apk")"
  echo "--- install"
  adb install -r "$OUT/app.apk" 2>&1
  echo "--- packages with chrome/browser"
  adb shell pm list packages 2>/dev/null | grep -Ei "chrome|webview|browser" || true
} > "$OUT/summary.txt" 2>&1

adb logcat -c
adb shell monkey -p com.idrisianbros.app -c android.intent.category.LAUNCHER 1 >> "$OUT/summary.txt" 2>&1
sleep 25
{
  echo "--- pid after launch (empty means the app is not running)"
  adb shell pidof com.idrisianbros.app || echo "not running"
  echo "--- top activity"
  adb shell dumpsys activity activities 2>/dev/null | grep -E "mResumedActivity|topResumedActivity" | head -3
} >> "$OUT/summary.txt" 2>&1

adb logcat -d > "$OUT/logcat-full.txt" 2>&1
grep -E "AndroidRuntime|FATAL|idrisianbros|ActivityTaskManager.*(Displayed|START)" "$OUT/logcat-full.txt" | head -150 > "$OUT/logcat-app.txt"
grep -n -A40 "FATAL EXCEPTION" "$OUT/logcat-full.txt" | head -120 > "$OUT/crash.txt"
exit 0
# retest 1796570585
# retest 1796570897
