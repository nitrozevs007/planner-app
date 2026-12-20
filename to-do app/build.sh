#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "$0")" && pwd)"
build="$root/.build"
app="$root/Hafta.app"
sdk="$(xcrun --show-sdk-path)"

# The macOS 27 Command Line Tools lack the plugin for SwiftUI's new State macro.
if [[ "$sdk" == */CommandLineTools/* && -d "$(dirname "$sdk")/MacOSX26.sdk" ]]; then
    sdk="$(dirname "$sdk")/MacOSX26.sdk"
fi

mkdir -p "$build" "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$root/Resources/Info.plist" "$app/Contents/Info.plist"

xcrun swiftc -module-cache-path "$build/module-cache" "$root/Resources/MakeIcon.swift" -o "$build/make-icon"
"$build/make-icon" "$app/Contents/Resources/Hafta.icns"

xcrun swiftc -swift-version 6 -sdk "$sdk" -target "$(uname -m)-apple-macosx14.0" -O \
    -module-cache-path "$build/module-cache" "$root"/Sources/*.swift -o "$app/Contents/MacOS/Hafta"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
printf '%s\n' "$app"
