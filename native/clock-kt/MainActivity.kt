package `in`.mrharshit.studyspace

import android.os.Bundle
import com.getcapacitor.BridgeActivity
import `in`.mrharshit.studyspace.clock.StudyClockPlugin

/** The app's single screen: Capacitor's WebView (the JavaScript app) + our Kotlin alarm engine plugin. */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(StudyClockPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
