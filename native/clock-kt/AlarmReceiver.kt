package `in`.mrharshit.studyspace.clock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

/** Wakes up when an alarm / timer is due and starts the ringing service. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val kind = intent.getStringExtra("kind")
        val id = intent.getIntExtra("alarmId", -1)
        val s = Intent(context, RingService::class.java)
        s.action = RingService.ACTION_RING
        s.putExtra("kind", kind ?: ClockScheduler.KIND_ALARM)
        s.putExtra("alarmId", id)
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(s) else context.startService(s)
        } catch (ignored: Exception) { }

        if (ClockScheduler.KIND_ALARM == kind) {
            try {
                val o: JSONObject? = ClockStore.findAlarm(context, id)
                if (o != null) {
                    val now = System.currentTimeMillis()
                    var changed = false
                    if (o.optLong("skipTo", 0) > 0 && o.optLong("skipTo", 0) <= now) { o.remove("skipTo"); changed = true }
                    val once = "once" == ClockStore.scheduleOf(o)
                    if (once || ClockStore.nextTrigger(o, now + 60000) < 0) { o.put("on", false); changed = true }
                    if (changed) ClockStore.updateAlarm(context, o)
                }
            } catch (ignored: Exception) { }
            ClockScheduler.scheduleAll(context)
        }
        if (ClockScheduler.KIND_TIMER == kind) {
            try {
                val t: JSONObject? = ClockStore.findTimer(context, id)
                if (t != null) {
                    t.put("running", false); t.put("done", true); t.put("left", 0); t.put("end", 0)
                    ClockStore.updateTimer(context, t)
                }
            } catch (ignored: Exception) { }
            TimerNotifier.clearTimer(context, id)
        }
    }
}
