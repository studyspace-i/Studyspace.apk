package `in`.mrharshit.studyspace.clock

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/** Bridge between the app screens (JavaScript) and the phone's own alarm engine (Kotlin). */
@CapacitorPlugin(name = "StudyClock")
class StudyClockPlugin : Plugin() {

    private fun ctx(): Context = context

    @PluginMethod
    fun getInfo(call: PluginCall) {
        val r = JSObject()
        r.put("native", true)
        r.put("lang", "kotlin")
        r.put("sdk", Build.VERSION.SDK_INT)
        call.resolve(r)
    }

    /** Replace the whole alarm list (JSON text). The phone re-arms every alarm itself. */
    @PluginMethod
    fun setAlarms(call: PluginCall) {
        try {
            val json = call.getString("alarms", "[]") ?: "[]"
            ClockScheduler.cancelAll(ctx())
            ClockStore.setAlarmsJson(ctx(), json)
            ClockScheduler.scheduleAll(ctx())
            call.resolve()
        } catch (e: Exception) { call.reject("failed") }
    }

    @PluginMethod
    fun getAlarms(call: PluginCall) {
        val r = JSObject()
        r.put("alarms", ClockStore.getAlarmsJson(ctx()))
        call.resolve(r)
    }

    /** Replace the whole timer list (JSON text). Running timers are armed and shown in the notification panel. */
    @PluginMethod
    fun setTimers(call: PluginCall) {
        try {
            val json = call.getString("timers", "[]") ?: "[]"
            val old = ClockStore.timers(ctx())
            for (i in 0 until old.length()) {
                val o: JSONObject = old.optJSONObject(i) ?: continue
                ClockScheduler.disarmTimer(ctx(), o.optInt("id", -1))
                TimerNotifier.clearTimer(ctx(), o.optInt("id", -1))
            }
            ClockStore.setTimersJson(ctx(), json)
            TimerNotifier.restore(ctx())
            call.resolve()
        } catch (e: Exception) { call.reject("failed") }
    }

    @PluginMethod
    fun getTimers(call: PluginCall) {
        val r = JSObject()
        r.put("timers", ClockStore.getTimersJson(ctx()))
        call.resolve(r)
    }

    @PluginMethod
    fun startStopwatch(call: PluginCall) {
        val start = call.getLong("start", System.currentTimeMillis()) ?: System.currentTimeMillis()
        TimerNotifier.showStopwatch(ctx(), start)
        call.resolve()
    }

    @PluginMethod
    fun stopStopwatch(call: PluginCall) {
        TimerNotifier.clearStopwatch(ctx())
        call.resolve()
    }

    /** Save a sound the user picked from their files so the alarm can play it with the app closed. */
    @PluginMethod
    fun saveSound(call: PluginCall) {
        try {
            val id = (call.getString("id", "") ?: "").replace(Regex("[^A-Za-z0-9_-]"), "")
            val data = call.getString("data", "") ?: ""
            if (id.isEmpty() || data.isEmpty()) { call.reject("empty"); return }
            val dir = File(ctx().filesDir, "sounds")
            if (!dir.exists()) dir.mkdirs()
            val bytes = Base64.decode(data, Base64.DEFAULT)
            FileOutputStream(File(dir, id)).use { it.write(bytes) }
            call.resolve()
        } catch (e: Exception) { call.reject("failed") }
    }

    @PluginMethod
    fun checkAccess(call: PluginCall) {
        val r = JSObject()
        var full = true
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                val nm = ctx().getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                full = nm != null && nm.canUseFullScreenIntent()
            } catch (ignored: Exception) { }
        }
        r.put("fullScreen", full)
        var batt = false
        try {
            val pm = ctx().getSystemService(Context.POWER_SERVICE) as? PowerManager
            batt = pm != null && pm.isIgnoringBatteryOptimizations(ctx().packageName)
        } catch (ignored: Exception) { }
        r.put("batteryUnrestricted", batt)
        call.resolve(r)
    }

    @PluginMethod
    fun openFullScreenSettings(call: PluginCall) {
        try {
            val i = Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT", Uri.parse("package:" + ctx().packageName))
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx().startActivity(i)
        } catch (e: Exception) { /* older phones don't have this screen */ }
        call.resolve()
    }

    @PluginMethod
    fun openBatterySettings(call: PluginCall) {
        try {
            val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx().packageName))
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx().startActivity(i)
        } catch (e: Exception) {
            try {
                val j = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
                j.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                ctx().startActivity(j)
            } catch (ignored: Exception) { }
        }
        call.resolve()
    }
}
