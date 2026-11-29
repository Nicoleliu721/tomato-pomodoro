#!/bin/bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_PATH="$PROJECT_DIR/dist/番茄钟.app"
ELECTRON_APP="$PROJECT_DIR/node_modules/electron/dist/Electron.app"

if [ ! -d "$ELECTRON_APP" ]; then
  echo "Electron binary not found. Run: npm install" >&2
  exit 1
fi

rm -rf "$APP_PATH"
mkdir -p "$PROJECT_DIR/dist"
cp -R "$ELECTRON_APP" "$APP_PATH"
mkdir -p "$APP_PATH/Contents/Resources/app"

cp "$PROJECT_DIR/main.js" \
   "$PROJECT_DIR/preload.js" \
   "$PROJECT_DIR/index.html" \
   "$PROJECT_DIR/style.css" \
   "$PROJECT_DIR/renderer.js" \
   "$APP_PATH/Contents/Resources/app/"

cat > "$APP_PATH/Contents/Resources/app/package.json" <<'EOF'
{
  "name": "tomato-pomodoro",
  "version": "1.0.0",
  "main": "main.js"
}
EOF

rm -f "$APP_PATH/Contents/Resources/default_app.asar"

/usr/libexec/PlistBuddy -c "Set :CFBundleName 番茄钟" "$APP_PATH/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName 番茄钟" "$APP_PATH/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier com.local.tomatopomodoro" "$APP_PATH/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Delete :ElectronAsarIntegrity" "$APP_PATH/Contents/Info.plist" 2>/dev/null || true

codesign --force --deep --sign - "$APP_PATH"

echo "Built macOS app: $APP_PATH"
