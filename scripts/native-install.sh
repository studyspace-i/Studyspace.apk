#!/usr/bin/env bash
# Adds the phone's own alarm engine, written in KOTLIN (real alarms, lock-screen ring, timer in the notification panel).
# If anything here cannot be built, scripts/native-remove.sh puts the standard Java template back (see build-apk.sh).
set -e
B=android/app/src/main
J=$B/java/in/mrharshit/studyspace
mkdir -p "$J/clock"

# 1) Kotlin sources
cp native/clock-kt/*.kt "$J/clock/"
mv "$J/clock/MainActivity.kt" "$J/MainActivity.kt"
[ -f "$J/MainActivity.java" ] && mv "$J/MainActivity.java" "$J/MainActivity.java.orig"

# 2) Kotlin in Gradle (back-ups are kept so native-remove.sh can undo everything)
cp "$B/AndroidManifest.xml" "$B/AndroidManifest.xml.orig"
cp android/build.gradle android/build.gradle.orig
cp android/app/build.gradle android/app/build.gradle.orig
python3 - <<'PY'
import re
KT = "2.0.21"
p = "android/build.gradle"; s = open(p).read()
if "kotlin-gradle-plugin" not in s:
    s = re.sub(r"(buildscript\s*\{.*?dependencies\s*\{)", r"\1\n        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:%s'" % KT, s, count=1, flags=re.S)
open(p, "w").write(s)
p = "android/app/build.gradle"; s = open(p).read()
if "kotlin-android" not in s and "org.jetbrains.kotlin.android" not in s:
    s = re.sub(r"(apply plugin: ['\"]com\.android\.application['\"])", r"\1\napply plugin: 'kotlin-android'", s, count=1)
    s += "\nandroid {\n    kotlinOptions { jvmTarget = android.compileOptions.targetCompatibility.toString() }\n}\n"
open(p, "w").write(s)
PY
grep -n "kotlin" android/build.gradle android/app/build.gradle || { echo "kotlin plugin NOT configured"; exit 1; }

# 3) permissions + components
python3 - "$B/AndroidManifest.xml" <<'PY'
import sys
p=sys.argv[1]; s=open(p).read()
perms='''    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
'''
comps='''        <activity android:name="in.mrharshit.studyspace.clock.RingActivity" android:exported="false" android:launchMode="singleInstance" android:windowSoftInputMode="adjustResize" android:taskAffinity="" android:excludeFromRecents="true" android:showWhenLocked="true" android:turnScreenOn="true" android:theme="@android:style/Theme.Material.NoActionBar" />
        <service android:name="in.mrharshit.studyspace.clock.RingService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
        <receiver android:name="in.mrharshit.studyspace.clock.AlarmReceiver" android:exported="false" />
        <receiver android:name="in.mrharshit.studyspace.clock.BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
        </receiver>
'''
s=s.replace("<application",perms+"\n    <application",1)
s=s.replace("</application>",comps+"    </application>",1)
open(p,"w").write(s)
PY
echo "native clock (Kotlin) installed"
