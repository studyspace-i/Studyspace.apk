package `in`.mrharshit.studyspace.clock

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Collections
import java.util.Date
import java.util.Locale
import java.util.Random

/** The full-screen alarm / timer that appears over the lock screen. Built in code (Kotlin), no web page involved. */
@Suppress("DEPRECATION")
class RingActivity : Activity() {

    companion object {
        const val ACTION_CLOSE = "in.mrharshit.studyspace.clock.CLOSE_RING"
    }

    private var clock: TextView? = null
    private var dateTv: TextView? = null
    private lateinit var stage: FrameLayout
    private lateinit var ringView: LinearLayout
    private var tasks = JSONArray()
    private var taskIndex = 0
    private var alarmId = -1
    private var timer = false
    private val rnd = Random()
    private val handler = Handler(Looper.getMainLooper())
    private val tick = object : Runnable {
        override fun run() {
            val d = Date()
            clock?.text = SimpleDateFormat("h:mm", Locale.getDefault()).format(d)
            dateTv?.text = SimpleDateFormat("EEEE, d MMMM", Locale.getDefault()).format(d)
            handler.postDelayed(this, 1000)
        }
    }
    private val closer = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) { finish() }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density + 0.5f).toInt()

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        val label = intent.getStringExtra("label")
        val kind = intent.getStringExtra("kind")
        val canSnooze = intent.getBooleanExtra("snooze", true)
        val snoozeMin = intent.getIntExtra("snoozeMin", 5)
        alarmId = intent.getIntExtra("alarmId", -1)
        timer = ClockScheduler.KIND_TIMER == kind
        try { val t = intent.getStringExtra("tasks"); if (!t.isNullOrEmpty()) tasks = JSONArray(t) } catch (ignored: Exception) { }

        stage = FrameLayout(this)
        val bg = GradientDrawable(GradientDrawable.Orientation.TL_BR,
            if (timer) intArrayOf(0xFF0F172A.toInt(), 0xFF1E3A8A.toInt(), 0xFF0E7490.toInt()) else intArrayOf(0xFF1E1B4B.toInt(), 0xFF312E81.toInt(), 0xFF831843.toInt()))
        stage.background = bg

        ringView = LinearLayout(this)
        ringView.orientation = LinearLayout.VERTICAL
        ringView.gravity = Gravity.CENTER
        ringView.setPadding(dp(28), dp(48), dp(28), dp(40))

        val icon = TextView(this)
        icon.text = if (timer) "⏱" else "⏰"
        icon.textSize = 58f
        icon.gravity = Gravity.CENTER
        ringView.addView(icon)

        clock = TextView(this).also {
            it.setTextColor(Color.WHITE)
            it.textSize = 76f
            it.typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
            it.gravity = Gravity.CENTER
            ringView.addView(it)
        }

        dateTv = TextView(this).also {
            it.setTextColor(0xB3FFFFFF.toInt())
            it.textSize = 15f
            it.gravity = Gravity.CENTER
            ringView.addView(it)
        }

        val t = TextView(this)
        t.text = if (label.isNullOrEmpty()) (if (timer) "Timer" else "Alarm") else label
        t.setTextColor(Color.WHITE)
        t.textSize = 25f
        t.typeface = Typeface.DEFAULT_BOLD
        t.gravity = Gravity.CENTER
        t.setPadding(0, dp(26), 0, dp(6))
        ringView.addView(t)

        val m = TextView(this)
        m.text = if (timer) "Time's up!" else (if (tasks.length() > 0) "Solve a quick task to switch this off" else "Time to wake up and start studying 📚")
        m.setTextColor(0xCCFFFFFF.toInt())
        m.textSize = 16f
        m.gravity = Gravity.CENTER
        m.setPadding(0, 0, 0, dp(36))
        ringView.addView(m)

        if (timer) ringView.addView(button("+1 min", 0x33FFFFFF, Color.WHITE) { send(RingService.ACTION_ADD_MIN) })
        if (canSnooze) ringView.addView(button("Snooze $snoozeMin min", 0x33FFFFFF, Color.WHITE) { send(RingService.ACTION_SNOOZE) })
        ringView.addView(button(if (timer) "Stop" else "Dismiss", Color.WHITE, 0xFF3730A3.toInt()) {
            if (!timer && tasks.length() > 0) { taskIndex = 0; showTask() } else send(RingService.ACTION_STOP)
        })
        stage.addView(ringView, FrameLayout.LayoutParams(-1, -1))
        setContentView(stage)

        val f = IntentFilter(ACTION_CLOSE)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(closer, f, Context.RECEIVER_NOT_EXPORTED) else registerReceiver(closer, f)
        handler.post(tick)
    }

    private fun send(action: String) {
        val i = Intent(this, RingService::class.java)
        i.action = action
        try { startService(i) } catch (ignored: Exception) { }
        finish()
    }

    private fun button(text: String, bg: Int, fg: Int, l: () -> Unit): Button {
        val bt = Button(this)
        bt.text = text
        bt.setAllCaps(false)
        bt.textSize = 18f
        bt.typeface = Typeface.DEFAULT_BOLD
        bt.setTextColor(fg)
        val d = GradientDrawable()
        d.setColor(bg)
        d.cornerRadius = dp(30).toFloat()
        bt.background = d
        val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(60))
        lp.setMargins(0, dp(12), 0, 0)
        bt.layoutParams = lp
        bt.setOnClickListener { l() }
        return bt
    }

    private fun pad(text: String, size: Int, l: (() -> Unit)?): Button {
        val bt = Button(this)
        bt.text = text
        bt.setAllCaps(false)
        bt.textSize = size.toFloat()
        bt.setTextColor(Color.WHITE)
        val d = GradientDrawable()
        d.setColor(0x26FFFFFF)
        d.cornerRadius = dp(18).toFloat()
        bt.background = d
        if (l != null) bt.setOnClickListener { l() }
        return bt
    }

    private fun taskDone() {
        taskIndex++
        if (taskIndex >= tasks.length()) send(RingService.ACTION_STOP) else showTask()
    }

    private fun showTask() {
        ringView.visibility = View.GONE
        val spec: JSONObject? = tasks.optJSONObject(taskIndex)
        val type = if (spec == null) "math" else spec.optString("t", "math")
        val box = LinearLayout(this)
        box.orientation = LinearLayout.VERTICAL
        box.gravity = Gravity.CENTER_HORIZONTAL
        box.setPadding(dp(24), dp(56), dp(24), dp(24))
        box.tag = "task"
        for (i in stage.childCount - 1 downTo 0) if ("task" == stage.getChildAt(i).tag) stage.removeViewAt(i)

        val head = TextView(this)
        head.text = "Task ${taskIndex + 1} of ${tasks.length()}"
        head.setTextColor(0xB3FFFFFF.toInt())
        head.textSize = 14f
        head.gravity = Gravity.CENTER
        box.addView(head)

        when (type) {
            "retype" -> buildRetype(box, spec)
            "seq" -> buildSeq(box, spec)
            else -> buildMath(box, spec)
        }
        stage.addView(box, FrameLayout.LayoutParams(-1, -1))
    }

    private fun buildMath(box: LinearLayout, spec: JSONObject?) {
        val d = spec?.optInt("d", 1) ?: 1
        val ans: Int
        val q: String
        if (d <= 1) {
            val a = 10 + rnd.nextInt(80); val b2 = 10 + rnd.nextInt(80)
            ans = a + b2; q = "$a + $b2"
        } else if (d == 2) {
            val a = 3 + rnd.nextInt(10); val b2 = 3 + rnd.nextInt(7); val c = 5 + rnd.nextInt(40)
            ans = a * b2 + c; q = "$a × $b2 + $c"
        } else {
            val a = 12 + rnd.nextInt(18); val b2 = 3 + rnd.nextInt(7); val c = 10 + rnd.nextInt(60)
            ans = a * b2 - c; q = "$a × $b2 − $c"
        }

        val qt = TextView(this)
        qt.text = "$q = ?"
        qt.setTextColor(Color.WHITE)
        qt.textSize = 36f
        qt.typeface = Typeface.DEFAULT_BOLD
        qt.gravity = Gravity.CENTER
        qt.setPadding(0, dp(30), 0, dp(10))
        box.addView(qt)

        val typed = TextView(this)
        typed.setTextColor(0xFFC7D2FE.toInt())
        typed.textSize = 34f
        typed.gravity = Gravity.CENTER
        typed.text = "–"
        box.addView(typed)

        val sb = StringBuilder()
        val g = GridLayout(this)
        g.columnCount = 3
        val keys = arrayOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓")
        for (k in keys) {
            val bt = pad(k, 24) {
                if (k == "⌫") { if (sb.isNotEmpty()) sb.deleteCharAt(sb.length - 1) }
                else if (k == "✓") {
                    try { if (sb.toString().toInt() == ans) { taskDone(); return@pad } } catch (ignored: Exception) { }
                    sb.setLength(0)
                    typed.text = "Try again"
                    return@pad
                } else if (sb.length < 6) sb.append(k)
                typed.text = if (sb.isEmpty()) "–" else sb.toString()
            }
            val lp = GridLayout.LayoutParams()
            lp.width = dp(92); lp.height = dp(64); lp.setMargins(dp(6), dp(6), dp(6), dp(6))
            g.addView(bt, lp)
        }
        val glp = LinearLayout.LayoutParams(-2, -2)
        glp.topMargin = dp(18)
        box.addView(g, glp)
    }

    private fun buildRetype(box: LinearLayout, spec: JSONObject?) {
        val len = if (spec == null) 8 else maxOf(4, minOf(16, spec.optInt("len", 8)))
        val chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        val sb = StringBuilder()
        for (i in 0 until len) sb.append(chars[rnd.nextInt(chars.length)])
        val target = sb.toString()

        val tip = TextView(this)
        tip.text = "Type this text exactly"
        tip.setTextColor(0xCCFFFFFF.toInt())
        tip.textSize = 16f
        tip.gravity = Gravity.CENTER
        tip.setPadding(0, dp(30), 0, dp(10))
        box.addView(tip)

        val tv = TextView(this)
        tv.text = target
        tv.setTextColor(Color.WHITE)
        tv.textSize = 34f
        tv.setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
        tv.gravity = Gravity.CENTER
        tv.setPadding(0, 0, 0, dp(20))
        box.addView(tv)

        val et = EditText(this)
        et.setTextColor(Color.WHITE)
        et.textSize = 24f
        et.gravity = Gravity.CENTER
        et.setSingleLine(true)
        et.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
        val d = GradientDrawable()
        d.setColor(0x26FFFFFF)
        d.cornerRadius = dp(18).toFloat()
        et.background = d
        box.addView(et, LinearLayout.LayoutParams(-1, dp(60)))
        box.addView(button("Done", Color.WHITE, 0xFF3730A3.toInt()) {
            if (et.text.toString() == target) taskDone() else { et.setText(""); et.hint = "Try again"; et.setHintTextColor(0x99FFFFFF.toInt()) }
        })
    }

    private fun buildSeq(box: LinearLayout, spec: JSONObject?) {
        val n = if (spec == null) 5 else maxOf(3, minOf(9, spec.optInt("n", 5)))
        val tip = TextView(this)
        tip.text = "Tap the numbers in order, 1 → $n"
        tip.setTextColor(0xCCFFFFFF.toInt())
        tip.textSize = 16f
        tip.gravity = Gravity.CENTER
        tip.setPadding(0, dp(30), 0, dp(14))
        box.addView(tip)

        val nums = ArrayList<Int>()
        for (i in 1..n) nums.add(i)
        Collections.shuffle(nums, rnd)
        var next = 1
        val btns = ArrayList<Button>()
        val g = GridLayout(this)
        g.columnCount = 3
        for (v in nums) {
            val bt = pad(v.toString(), 28, null)
            bt.setOnClickListener {
                if (v == next) {
                    bt.isEnabled = false; bt.alpha = 0.35f; next++
                    if (next > n) taskDone()
                } else {
                    next = 1
                    for (o in btns) { o.isEnabled = true; o.alpha = 1f }
                }
            }
            btns.add(bt)
            val lp = GridLayout.LayoutParams()
            lp.width = dp(92); lp.height = dp(92); lp.setMargins(dp(6), dp(6), dp(6), dp(6))
            g.addView(bt, lp)
        }
        box.addView(g, LinearLayout.LayoutParams(-2, -2))
    }

    override fun onDestroy() {
        handler.removeCallbacks(tick)
        try { unregisterReceiver(closer) } catch (ignored: Exception) { }
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { /* must use the buttons */ }
}
