package `in`.mrharshit.studyspace.clock

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

/** Arms Android "alarm clock" alarms: exact, work in Doze, show the alarm icon in the status bar. */
object ClockScheduler {
    const val KIND_ALARM = "alarm"
    const val KIND_TIMER = "timer"
    const val KIND_SNOOZE = "snooze"
    private const val RC_ALARM = 10000
    const val RC_TIMER = 9100   // + timer id
    const val RC_SNOOZE = 9002

    private fun flags(): Int {
        var f = PendingIntent.FLAG_UPDATE_CURRENT
        if (Build.VERSION.SDK_INT >= 23) f = f or PendingIntent.FLAG_IMMUTABLE
        return f
    }

    private fun opIntent(c: Context, rc: Int, kind: String, alarmId: Int): PendingIntent {
        val i = Intent(c, AlarmReceiver::class.java)
        i.action = "in.mrharshit.studyspace.clock.FIRE.$rc"
        i.putExtra("kind", kind)
        i.putExtra("alarmId", alarmId)
        return PendingIntent.getBroadcast(c, rc, i, flags())
    }

    private fun showIntent(c: Context): PendingIntent {
        val launch = c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent()
        return PendingIntent.getActivity(c, 1, launch, flags())
    }

    fun armAt(c: Context, rc: Int, kind: String, alarmId: Int, whenMs: Long) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val op = opIntent(c, rc, kind, alarmId)
        try {
            if (Build.VERSION.SDK_INT >= 21) {
                am.setAlarmClock(AlarmManager.AlarmClockInfo(whenMs, showIntent(c)), op)
            } else {
                am.set(AlarmManager.RTC_WAKEUP, whenMs, op)
            }
        } catch (e: Exception) {
            try { am.set(AlarmManager.RTC_WAKEUP, whenMs, op) } catch (ignored: Exception) { }
        }
    }

    fun disarm(c: Context, rc: Int, kind: String, alarmId: Int) {
        val am = c.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        try { am.cancel(opIntent(c, rc, kind, alarmId)) } catch (ignored: Exception) { }
    }

    /** Re-arms every enabled alarm (called after the list changes, after boot and after an alarm rings). */
    fun scheduleAll(c: Context) {
        val arr = ClockStore.alarms(c)
        val now = System.currentTimeMillis()
        for (i in 0 until arr.length()) {
            val a: JSONObject = arr.optJSONObject(i) ?: continue
            val id = a.optInt("id", -1)
            if (id < 0) continue
            val rc = RC_ALARM + id
            disarm(c, rc, KIND_ALARM, id)
            val t = ClockStore.nextTrigger(a, now)
            if (t > 0) armAt(c, rc, KIND_ALARM, id, t)
        }
    }

    fun cancelAll(c: Context) {
        val arr = ClockStore.alarms(c)
        for (i in 0 until arr.length()) {
            val a = arr.optJSONObject(i) ?: continue
            disarm(c, RC_ALARM + a.optInt("id", -1), KIND_ALARM, a.optInt("id", -1))
        }
    }

    fun snooze(c: Context, minutes: Int, alarmId: Int) {
        armAt(c, RC_SNOOZE, KIND_SNOOZE, alarmId, System.currentTimeMillis() + minutes * 60000L)
    }

    /** Arms every running timer; timers that are not running are disarmed. */
    fun scheduleTimers(c: Context) {
        val arr = ClockStore.timers(c)
        val now = System.currentTimeMillis()
        for (i in 0 until arr.length()) {
            val t = arr.optJSONObject(i) ?: continue
            val id = t.optInt("id", -1)
            if (id < 0) continue
            disarm(c, RC_TIMER + id, KIND_TIMER, id)
            if (t.optBoolean("running", false) && t.optLong("end", 0) > now) armAt(c, RC_TIMER + id, KIND_TIMER, id, t.optLong("end", 0))
        }
    }

    fun disarmTimer(c: Context, id: Int) { disarm(c, RC_TIMER + id, KIND_TIMER, id) }
}
