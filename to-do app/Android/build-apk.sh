#!/bin/bash
set -euo pipefail

project_dir="$(cd "$(dirname "$0")" && pwd)"
: "${ANDROID_SDK_ROOT:?Set ANDROID_SDK_ROOT to an SDK with platform 35 and Build Tools 35.0.0.}"
: "${JAVA_HOME:?Set JAVA_HOME to JDK 17.}"

tools="$ANDROID_SDK_ROOT/build-tools/35.0.0"
platform="$ANDROID_SDK_ROOT/platforms/android-35/android.jar"
signing_dir="${PLANNER_SIGNING_DIR:-$HOME/Library/Application Support/My Planner Android Signing}"
output_dir="${PLANNER_APK_OUTPUT:-$project_dir/release}"
work="$(mktemp -d "${TMPDIR:-/tmp}/my-planner-apk.XXXXXX")"

mkdir -p "$work/generated" "$work/classes" "$work/dex" "$output_dir"
"$tools/aapt2" compile --dir "$project_dir/res" -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest "$project_dir/AndroidManifest.xml" \
    --java "$work/generated" -o "$work/unlinked.apk" "$work/resources.zip"

sources=("$project_dir"/src/local/hafta/planner/*.java "$work/generated/local/hafta/planner/R.java")
"$JAVA_HOME/bin/javac" --release 8 -classpath "$platform" -d "$work/classes" "${sources[@]}"
"$JAVA_HOME/bin/jar" cf "$work/classes.jar" -C "$work/classes" .
"$tools/d8" --release --min-api 26 --lib "$platform" --output "$work/dex" "$work/classes.jar"
(
    cd "$work/dex"
    zip -q -0 "$work/unlinked.apk" classes*.dex
)
"$tools/zipalign" -P 16 -f 4 "$work/unlinked.apk" "$work/aligned.apk"

(
    umask 077
    mkdir -p "$signing_dir"
    if [[ ! -f "$signing_dir/planner.p12" ]]; then
        if [[ ! -f "$signing_dir/password" ]]; then
            openssl rand -hex 32 > "$signing_dir/password"
        fi
        "$JAVA_HOME/bin/keytool" -genkeypair -storetype PKCS12 -keystore "$signing_dir/planner.p12" \
            -storepass:file "$signing_dir/password" -alias my-planner -keyalg RSA -keysize 3072 \
            -validity 10000 -dname "CN=My Planner Android Release"
    fi
)

"$tools/apksigner" sign --ks "$signing_dir/planner.p12" --ks-key-alias my-planner \
    --ks-pass "file:$signing_dir/password" --out "$work/My-Planner.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$work/My-Planner.apk"
"$tools/zipalign" -c -P 16 4 "$work/My-Planner.apk"
mv "$work/My-Planner.apk" "$output_dir/My-Planner.apk"
(
    cd "$output_dir"
    shasum -a 256 My-Planner.apk > My-Planner.apk.sha256
)
