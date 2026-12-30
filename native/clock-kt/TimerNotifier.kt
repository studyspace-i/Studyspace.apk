package `in`.mrharshit.studyspace.clock

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/** The timer / stopwatch card in the notification panel: it keeps counting by itself, even when the app is closed. */
object TimerNotifier {
    const val CH = "studyclock_timer"
    const val ID_TIMER = 7101
    const val ID_WATCH = 7102
    const val ID_TIMER_BASE = 7200

    private fun flags(): Int {
        var f = PendingIntent.FLAG_UPDATE_CURRENT
        if (Build.VERSION.SDK_INT >= 23) f = f or PendingIntent.FLAG_IMMUTABLE
        return f
    }

    internal fun ensureChannel(c: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        if (nm.getNotificationChannel(CH) != null) return
        val ch = NotificationChannel(CH, "Timer and stopwatch", NotificationManager.IMPORTANCE_LOW)
        ch.description = "Shows your running timer or stopwatch"
        ch.setShowBadge(false)
        ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        nm.createNotificationChannel(ch)
    }

    private fun smallIcon(c: Context): Int {
        val id = c.resources.getIdentifier("ic_stat_notify", "drawable", c.packageName)
        return if (id != 0) id else c.applicationInfo.icon
    }

    private fun openApp(c: Context): PendingIntent {
        val launch = c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent()
        return PendingIntent.getActivity(c, 2, launch, flags())
    }

    @Suppress("DEPRECATION")
    private fun builder(c: Context): Notification.Builder =
        if (Build.VERSION.SDK_INT >= 26) Notification.Builder(c, CH) else Notification.Builder(c)

    /** Countdown that ticks in the notification panel (also on the lock screen). One card per timer. */
    fun showTimer(c: Context, id: Int, endMillis: Long, label: String?, running: Boolean, leftMillis: Long) {
        ensureChannel(c)
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val b = builder(c)
        b.setSmallIcon(smallIcon(c))
        b.setContentTitle(if (label.isNullOrEmpty()) "Timer" else label)
        b.setOngoing(true)
        b.setOnlyAlertOnce(true)
        b.setCategory(Notification.CATEGORY_PROGRESS)
        b.setVisibility(Notification.VISIBILITY_PUBLIC)
        b.setContentIntent(openApp(c))
        if (running) {
            b.setContentText("Time left")
            b.setWhen(endMillis)
            b.setShowWhen(true)
            b.setUsesChronometer(true)
            if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true)
        } else {
            val s = maxOf(0L, leftMillis / 1000)
            b.setContentText("Paused · " + (s / 60) + ":" + (if (s % 60 < 10) "0" else "") + (s % 60) + " left")
            b.setShowWhen(false)
        }
        val i = Intent(c, RingService::class.java)
        i.action = RingService.ACTION_CANCEL_TIMER
        i.putExtra("timerId", id)
        b.addAction(0, "Cancel", PendingIntent.getService(c, 3100 + id, i, flags()))
        nm.notify(ID_TIMER_BASE + id, b.build())
    }

    fun showStopwatch(c: Context, startMillis: Long) {
        ensureChannel(c)
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val b = builder(c)
        b.setSmallIcon(smallIcon(c))
        b.setContentTitle("Stopwatch")
        b.setContentText("Running")
        b.setOngoing(true)
        b.setOnlyAlertOnce(true)
        b.setWhen(startMillis)
        b.setShowWhen(true)
        b.setUsesChronometer(true)
        b.setCategory(Notification.CATEGORY_PROGRESS)
        b.setVisibility(Notification.VISIBILITY_PUBLIC)
        b.setContentIntent(openApp(c))
        nm.notify(ID_WATCH, b.build())
    }

    fun clearTimer(c: Context, id: Int) {
        (c.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(ID_TIMER_BASE + id)
    }

    fun clearStopwatch(c: Context) {
        (c.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(ID_WATCH)
    }

    /** Re-draw every timer card from the stored list (after a reboot or when the app syncs). */
    fun restore(c: Context) {
        try {
            val arr = ClockStore.timers(c)
            val now = System.currentTimeMillis()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optInt("id", -1)
                if (id < 0) continue
                if (o.optBoolean("running", false) && o.optLong("end", 0) > now) showTimer(c, id, o.optLong("end", 0), o.optString("label", ""), true, 0)
                else if (!o.optBoolean("running", false) && o.optBoolean("show", false) && o.optLong("left", 0) > 0) showTimer(c, id, 0, o.optString("label", ""), false, o.optLong("left", 0))
                else clearTimer(c, id)
            }
            ClockScheduler.scheduleTimers(c)
        } catch (ignored: Exception) { }
    }
}
