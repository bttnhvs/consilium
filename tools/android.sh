#!/usr/bin/env bash
# The Android app from the command line. See "Android app" in README.md.
set -euo pipefail
cd "$(dirname "$0")/.."

export JAVA_HOME="${JAVA_HOME:-$HOME/.jdks/temurin-21}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
APK=apps/web/android/app/build/outputs/apk/debug/app-debug.apk

build() {
  pnpm exec cap sync android
  (cd apps/web/android && ./gradlew --console=plain -q assembleDebug)
  # A new version of the health plugin must not widen what the app can ask for.
  local tool health
  tool=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/aapt2
  health=$("$tool" dump permissions "$APK" |
    grep -o 'android\.permission\.health\.[A-Z0-9_]*' | sort | xargs)
  local expected='android.permission.health.READ_BLOOD_PRESSURE android.permission.health.READ_BODY_FAT android.permission.health.READ_HEART_RATE android.permission.health.READ_SLEEP android.permission.health.READ_STEPS android.permission.health.READ_WEIGHT'
  if [ "$health" != "$expected" ]; then
    echo "Unexpected health permissions: $health" >&2
    exit 1
  fi
  echo "Built $APK"
}

# The phone's localhost:4320 becomes this machine's, over the adb connection:
# the server stays closed to the network.
link() {
  "$ADB" reverse tcp:4320 tcp:4320
}

case "${1:-}" in
  build) build ;;
  pair) "$ADB" pair "$2" ;;                  # address:port, then the code
  connect) "$ADB" connect "$2" && link ;;    # address:port
  install) build && "$ADB" install -r "$APK" && link ;;
  *)
    echo "Usage: pnpm android build | pair <address:port> | connect <address:port> | install" >&2
    exit 2
    ;;
esac
