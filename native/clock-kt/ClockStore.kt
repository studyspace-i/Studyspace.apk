package `in`.mrharshit.studyspace.clock

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/** Keeps alarms and timers on the phone (survives app restarts, reboots and cleared web data). */
object ClockStore {
    private const val PREFS = "studyclock"

    private fun sp(c: Context): SharedPreferences = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Synchronized fun getAlarmsJson(c: Context): String = sp(c).getString("alarms", "[]") ?: "[]"
    @Synchronized fun setAlarmsJson(c: Context, json: String) { sp(c).edit().putString("alarms", json).apply() }

    @Synchronized fun getTimersJson(c: Context): String = sp(c).getString("timers", "[]") ?: "[]"
    @Synchronized fun setTimersJson(c: Context, json: String) { sp(c).edit().putString("timers", json).apply() }

    fun alarms(c: Context): JSONArray = try { JSONArray(getAlarmsJson(c)) } catch (e: Exception) { JSONArray() }
    fun timers(c: Context): JSONArray = try { JSONArray(getTimersJson(c)) } catch (e: Exception) { JSONArray() }

    private fun key(c: Calendar): String =
        String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))

    fun scheduleOf(a: JSONObject): String {
        val s = a.optString("sched", "")
        if (s.isNotEmpty()) return s
        if (a.optBoolean("once", false)) return "once"
        val d = a.optJSONArray("days")
        return if (d == null || d.length() == 0) "daily" else "weekly"
    }

    private fun dayOk(a: JSONObject, sched: String, c: Calendar): Boolean {
        val dow = c.get(Calendar.DAY_OF_WEEK) - 1
        val k = key(c)
        val days = a.optJSONArray("days")
        val daysSet = days != null && days.length() > 0
        var inDays = false
        if (daysSet) for (i in 0 until days!!.length()) if (days.optInt(i, -1) == dow) inDays = true
        return when (sched) {
            "weekly" -> !daysSet || inDays
            "dates" -> {
                val ds = a.optJSONArray("dates") ?: return false
                for (i in 0 until ds.length()) if (k == ds.optString(i)) return true
                false
            }
            "range" -> {
                val f = a.optString("from", "")
                val t = a.optString("to", "")
                if (f.isNotEmpty() && k < f) return false
                if (t.isNotEmpty() && k > t) return false
                !daysSet || inDays
            }
            else -> true   // once, daily
        }
    }

    /** Next time (ms) this alarm should ring, or -1. Handles once / daily / weekly / specific dates / date range, and "skip next". */
    fun nextTrigger(a: JSONObject, now: Long): Long {
        try {
            if (!a.optBoolean("on", true)) return -1
            val p = a.optString("time", "06:00").split(":")
            val hh = p[0].toInt()
            val mm = p[1].toInt()
            val sched = scheduleOf(a)
            val min = maxOf(now + 1000, a.optLong("skipTo", 0) + 1000)
            val span = if (sched == "daily" || sched == "weekly" || sched == "once") 9 else 800
            for (add in 0 until span) {
                val c = Calendar.getInstance()
                c.timeInMillis = now
                c.add(Calendar.DAY_OF_YEAR, add)
                c.set(Calendar.HOUR_OF_DAY, hh)
                c.set(Calendar.MINUTE, mm)
                c.set(Calendar.SECOND, 0)
                c.set(Calendar.MILLISECOND, 0)
                if (c.timeInMillis >= min && dayOk(a, sched, c)) return c.timeInMillis
            }
        } catch (e: Exception) { /* ignore bad entry */ }
        return -1
    }

    fun findAlarm(c: Context, id: Int): JSONObject? {
        val arr = alarms(c)
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i)
            if (o != null && o.optInt("id", -1) == id) return o
        }
        return null
    }

    fun findTimer(c: Context, id: Int): JSONObject? {
        val arr = timers(c)
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i)
            if (o != null && o.optInt("id", -1) == id) return o
        }
        return null
    }

    /** Write one changed alarm back into the stored list. */
    @Synchronized fun updateAlarm(c: Context, changed: JSONObject) {
        try {
            val arr = alarms(c)
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i)
                if (o != null && o.optInt("id", -1) == changed.optInt("id", -2)) { arr.put(i, changed); break }
            }
            setAlarmsJson(c, arr.toString())
        } catch (ignored: Exception) { }
    }

    @Synchronized fun removeAlarm(c: Context, id: Int) {
        try {
            val arr = alarms(c)
            val out = JSONArray()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i)
                if (o != null && o.optInt("id", -1) != id) out.put(o)
            }
            setAlarmsJson(c, out.toString())
        } catch (ignored: Exception) { }
    }

    @Synchronized fun updateTimer(c: Context, changed: JSONObject) {
        try {
            val arr = timers(c)
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i)
                if (o != null && o.optInt("id", -1) == changed.optInt("id", -2)) { arr.put(i, changed); break }
            }
            setTimersJson(c, arr.toString())
        } catch (ignored: Exception) { }
    }
}
