package `in`.mrharshit.studyspace.clock

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Vibrator
import org.json.JSONObject
import java.io.File

/** Plays the alarm sound, vibrates and shows the full-screen alarm until the user stops it. */
@Suppress("DEPRECATION")
class RingService : Service() {

    companion object {
        const val ACTION_RING = "in.mrharshit.studyspace.clock.RING"
        const val ACTION_STOP = "in.mrharshit.studyspace.clock.STOP"
        const val ACTION_SNOOZE = "in.mrharshit.studyspace.clock.SNOOZE"
        const val ACTION_CANCEL_TIMER = "in.mrharshit.studyspace.clock.CANCEL_TIMER"
        const val ACTION_ADD_MIN = "in.mrharshit.studyspace.clock.ADD_MIN"
        private val SNOOZED = HashMap<Int, Int>()
        private const val CH = "studyclock_ring"
        private const val NID = 7001
    }

    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private val handler = Handler(Looper.getMainLooper())
    private var alarmId = -1
    private var kind: String = ClockScheduler.KIND_ALARM
    private var label = ""
    private var snoozeMin = 5
    private var riseSec = 0
    private var vol = 1f
    private var tasks = ""
    private var delAfter = false

    private val riser = object : Runnable {
        override fun run() {
            val p = player
            if (p == null || riseSec <= 0) return
            vol = minOf(1f, vol + 1f / maxOf(1, riseSec))
            try { p.setVolume(vol, vol) } catch (ignored: Exception) { }
            if (vol < 1f) handler.postDelayed(this, 1000)
        }
    }
    private val autoStop = Runnable { stopRinging(true) }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val act = intent?.action
        if (ACTION_STOP == act) { finishAlarm(); SNOOZED.remove(alarmId); stopRinging(false); return START_NOT_STICKY }
        if (ACTION_SNOOZE == act) {
            val n = SNOOZED[alarmId]
            SNOOZED[alarmId] = if (n == null) 1 else n + 1
            ClockScheduler.snooze(this, if (snoozeMin <= 0) 5 else snoozeMin, alarmId)
            stopRinging(false)
            return START_NOT_STICKY
        }
        if (ACTION_ADD_MIN == act) {
            try {
                val t = ClockStore.findTimer(this, alarmId)
                if (t != null) {
                    val end = System.currentTimeMillis() + 60000L
                    t.put("running", true); t.put("done", false); t.put("end", end); t.put("left", 60000L); t.put("dur", 60000L); t.put("show", true)
                    ClockStore.updateTimer(this, t)
                    ClockScheduler.armAt(this, ClockScheduler.RC_TIMER + alarmId, ClockScheduler.KIND_TIMER, alarmId, end)
                    TimerNotifier.showTimer(this, alarmId, end, t.optString("label", ""), true, 0)
                }
            } catch (ignored: Exception) { }
            stopRinging(false)
            return START_NOT_STICKY
        }
        if (ACTION_CANCEL_TIMER == act) {
            val tid = intent?.getIntExtra("timerId", -1) ?: -1
            ClockScheduler.disarmTimer(this, tid)
            try {
                val t = ClockStore.findTimer(this, tid)
                if (t != null) { t.put("running", false); t.put("done", false); t.put("show", false); t.put("left", t.optLong("dur", 0)); t.put("end", 0); ClockStore.updateTimer(this, t) }
            } catch (ignored: Exception) { }
            TimerNotifier.clearTimer(this, tid)
            if (player == null) stopSelf()
            return START_NOT_STICKY
        }
        if (intent != null) {
            kind = intent.getStringExtra("kind") ?: ClockScheduler.KIND_ALARM
            alarmId = intent.getIntExtra("alarmId", -1)
        }
        var sound = "chime"
        var vibrate = true
        label = ""
        var canSnooze = true
        var important = false
        riseSec = 0; tasks = ""; delAfter = false; vol = 1f
        if (ClockScheduler.KIND_TIMER == kind) {
            val t = ClockStore.findTimer(this, alarmId)
            label = if (t == null) "Timer" else t.optString("label", "Timer")
            sound = if (t == null) "bell" else t.optString("sound", "bell")
            vibrate = t == null || t.optBoolean("vibrate", true)
            riseSec = t?.optInt("rise", 0) ?: 0
            canSnooze = false
        } else {
            val a = ClockStore.findAlarm(this, alarmId)
            if (a != null) {
                label = a.optString("label", "Alarm")
                sound = a.optString("sound", "chime")
                vibrate = a.optBoolean("vibrate", true)
                canSnooze = a.optBoolean("snooze", true)
                snoozeMin = a.optInt("snoozeMin", 5)
                important = a.optBoolean("important", false)
                riseSec = a.optInt("rise", 0)
                delAfter = a.optBoolean("del", false)
                val tk = a.optJSONArray("tasks")
                if (tk != null && tk.length() > 0) tasks = tk.toString()
                val max = a.optInt("maxSnooze", 0)
                val used = SNOOZED[alarmId]
                if (max > 0 && used != null && used >= max) canSnooze = false
                if (important) { canSnooze = false; vibrate = true; if (tasks.isEmpty()) tasks = "[{\"t\":\"math\",\"n\":1,\"d\":2}]" }
                if (a.optBoolean("auto", false) && label.isEmpty()) label = "Your shift is starting"
            }
        }
        if (label.isEmpty()) label = if (ClockScheduler.KIND_TIMER == kind) "Timer" else "Alarm"
        startForeground(NID, buildNotification(canSnooze))
        startSound(sound)
        if (riseSec > 0 && player != null) { vol = 0.05f; try { player?.setVolume(vol, vol) } catch (ignored: Exception) { }; handler.removeCallbacks(riser); handler.postDelayed(riser, 1000) }
        if (vibrate) startVibration()
        handler.removeCallbacks(autoStop)
        handler.postDelayed(autoStop, (if (important) 10 * 60 else 90) * 1000L)
        return START_NOT_STICKY
    }

    private fun piFlags(): Int {
        var f = PendingIntent.FLAG_UPDATE_CURRENT
        if (Build.VERSION.SDK_INT >= 23) f = f or PendingIntent.FLAG_IMMUTABLE
        return f
    }

    private fun buildNotification(canSnooze: Boolean): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        if (Build.VERSION.SDK_INT >= 26 && nm != null && nm.getNotificationChannel(CH) == null) {
            val ch = NotificationChannel(CH, "Alarm ringing", NotificationManager.IMPORTANCE_HIGH)
            ch.setSound(null, null)
            ch.enableVibration(false)
            ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            nm.createNotificationChannel(ch)
        }
        val full = Intent(this, RingActivity::class.java)
        full.putExtra("label", label)
        full.putExtra("kind", kind)
        full.putExtra("snooze", canSnooze)
        full.putExtra("snoozeMin", snoozeMin)
        full.putExtra("tasks", tasks)
        full.putExtra("alarmId", alarmId)
        full.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        val fullPi = PendingIntent.getActivity(this, 11, full, piFlags())
        val stop = Intent(this, RingService::class.java); stop.action = ACTION_STOP
        val snz = Intent(this, RingService::class.java); snz.action = ACTION_SNOOZE
        val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CH) else Notification.Builder(this)
        val icon = resources.getIdentifier("ic_stat_notify", "drawable", packageName)
        b.setSmallIcon(if (icon != 0) icon else applicationInfo.icon)
        b.setContentTitle(if (ClockScheduler.KIND_TIMER == kind) "$label ⏱" else "$label ⏰")
        b.setContentText(if (ClockScheduler.KIND_TIMER == kind) "Time's up!" else "Tap to open · swipe to stop")
        b.setOngoing(true)
        b.setAutoCancel(false)
        b.setCategory(Notification.CATEGORY_ALARM)
        b.setPriority(Notification.PRIORITY_MAX)
        b.setVisibility(Notification.VISIBILITY_PUBLIC)
        b.setFullScreenIntent(fullPi, true)
        b.setContentIntent(fullPi)
        if (tasks.isEmpty()) b.addAction(0, "Stop", PendingIntent.getService(this, 12, stop, piFlags()))
        if (ClockScheduler.KIND_TIMER == kind) {
            val add = Intent(this, RingService::class.java); add.action = ACTION_ADD_MIN
            b.addAction(0, "+1 min", PendingIntent.getService(this, 14, add, piFlags()))
        }
        if (canSnooze) b.addAction(0, "Snooze", PendingIntent.getService(this, 13, snz, piFlags()))
        return b.build()
    }

    private fun startSound(sound: String?) {
        try {
            val p = MediaPlayer()
            player = p
            var uri: Uri? = null
            if (sound != null && sound.startsWith("file:")) {
                val f = File(File(filesDir, "sounds"), sound.substring(5).replace(Regex("[^A-Za-z0-9_-]"), ""))
                if (f.exists()) uri = Uri.fromFile(f)
            } else if (sound != null && sound != "default") {
                val res = resources.getIdentifier("alarm_$sound", "raw", packageName)
                if (res != 0) uri = Uri.parse("android.resource://$packageName/$res")
            }
            if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            p.setDataSource(this, uri!!)
            p.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
            p.isLooping = true
            p.prepare()
            p.start()
        } catch (e: Exception) {
            try { player?.release() } catch (ignored: Exception) { }
            player = null
        }
    }

    private fun startVibration() {
        try {
            vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            vibrator?.vibrate(longArrayOf(0, 600, 400), 0)
        } catch (ignored: Exception) { }
    }

    /** Dismissed: delete one-time alarms the user asked to auto-delete. */
    private fun finishAlarm() {
        if (ClockScheduler.KIND_TIMER == kind || !delAfter) return
        try {
            val a: JSONObject? = ClockStore.findAlarm(this, alarmId)
            if (a != null && ("once" == ClockStore.scheduleOf(a) || ClockStore.nextTrigger(a, System.currentTimeMillis()) < 0)) {
                ClockStore.removeAlarm(this, alarmId)
                ClockScheduler.disarm(this, 10000 + alarmId, ClockScheduler.KIND_ALARM, alarmId)
            }
        } catch (ignored: Exception) { }
    }

    @Suppress("UNUSED_PARAMETER")
    private fun stopRinging(missed: Boolean) {
        handler.removeCallbacks(autoStop)
        handler.removeCallbacks(riser)
        try { player?.let { it.stop(); it.release() } } catch (ignored: Exception) { }
        player = null
        try { vibrator?.cancel() } catch (ignored: Exception) { }
        val close = Intent(RingActivity.ACTION_CLOSE)
        close.setPackage(packageName)
        sendBroadcast(close)
        stopForeground(true)
        (getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(NID)
        stopSelf()
    }

    override fun onDestroy() {
        handler.removeCallbacks(autoStop)
        try { player?.release() } catch (ignored: Exception) { }
        super.onDestroy()
    }
}
