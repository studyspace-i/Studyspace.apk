package `in`.mrharshit.studyspace.clock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** After a reboot, app update or clock change: put every alarm and the timer back. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        ClockScheduler.scheduleAll(context)
        TimerNotifier.restore(context)
    }
}
