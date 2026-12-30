#!/usr/bin/env bash
# Safety net: takes the Kotlin alarm engine out again (the app then uses the standard notification alarms).
B=android/app/src/main
J=$B/java/in/mrharshit/studyspace
rm -f "$J/MainActivity.kt"
[ -f "$J/MainActivity.java.orig" ] && mv "$J/MainActivity.java.orig" "$J/MainActivity.java"
[ -f "$B/AndroidManifest.xml.orig" ] && mv "$B/AndroidManifest.xml.orig" "$B/AndroidManifest.xml"
[ -f android/build.gradle.orig ] && mv android/build.gradle.orig android/build.gradle
[ -f android/app/build.gradle.orig ] && mv android/app/build.gradle.orig android/app/build.gradle
rm -rf "$J/clock"
echo "native clock removed"
