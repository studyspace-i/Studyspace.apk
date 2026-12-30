# Study Space app 2.16.0

## Kotlin native engine (new)
The phone-side code is now **Kotlin** (`native/clock-kt/*.kt`), the screens stay **JavaScript** (`app-shell/`, `web/`):

| File | What it does |
|---|---|
| `MainActivity.kt` | the single Activity: Capacitor WebView + registers the Kotlin plugin |
| `StudyClockPlugin.kt` | JS <-> Kotlin bridge (`StudyClock.setAlarms / setTimers / saveSound / checkAccess ...`) |
| `ClockStore.kt` | alarms + timers kept on the phone (survive reboots / cleared web data), next-ring calculation |
| `ClockScheduler.kt` | exact `setAlarmClock` alarms (work in Doze) |
| `AlarmReceiver.kt`, `BootReceiver.kt` | wake-up + re-arm after reboot / time change |
| `RingService.kt` | foreground service: sound (rising volume), vibration, snooze limits, +1 min |
| `RingActivity.kt` | lock-screen alarm built in code: math / retype / sequence wake-up tasks |
| `TimerNotifier.kt` | ticking timer + stopwatch cards in the notification panel |

Build order (`scripts/build-apk.sh`): **Kotlin engine -> original Java engine (native/clock-java) -> standard build**.
The first one that compiles is used, so a Kotlin problem can never leave you without an APK.
`scripts/native-install.sh` adds the Kotlin Gradle plugin (2.0.21) and removes the template `MainActivity.java`; `native-remove.sh` undoes everything.
Note: `in` is a Kotlin keyword, so package lines are written `` package `in`.mrharshit.studyspace.clock ``.

## Website sync (v3.4 and later)
`web/` re-synced with the newest website: 32 pages updated, 3 new (`student/account.html`, `assets/shift-change.js`, `assets/students-view.js`).
Includes the shifts redesign (safe price changes), student shift change, new student account page, faster student list, new Aadhaar reader.
Kept app-only: `public.html`, `admin/add-student.html` (wizard + in-app camera), `photo-editor.js`, `app-cards.js`.
Student -> Profile tab now also opens *My account*; skeleton map knows the new page.
