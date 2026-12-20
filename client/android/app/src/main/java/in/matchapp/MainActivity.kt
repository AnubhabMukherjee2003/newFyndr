package `in`.matchapp

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    MatchPushState.rememberOpen(this, intent)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return

    val content = findViewById<View>(android.R.id.content)
    val initialBottom = content.paddingBottom
    val location = IntArray(2)
    fun fitKeyboard() {
      val insets = content.rootWindowInsets ?: return
      val imeHeight = insets.getInsets(WindowInsets.Type.ime()).bottom
      // Edge-to-edge windows can extend behind the IME even with adjustResize.
      // Count only the overlap left after the system has laid out the content.
      content.getLocationInWindow(location)
      val keyboardTop = content.rootView.height - imeHeight
      val overlap = if (imeHeight > 0) (location[1] + content.height - keyboardTop).coerceAtLeast(0) else 0
      val bottom = initialBottom + overlap
      if (content.paddingBottom != bottom) {
        content.setPadding(content.paddingLeft, content.paddingTop, content.paddingRight, bottom)
      }
    }
    content.viewTreeObserver.addOnGlobalLayoutListener { fitKeyboard() }
    content.setOnApplyWindowInsetsListener { view, insets ->
      view.post { fitKeyboard() }
      view.onApplyWindowInsets(insets)
    }
    content.requestApplyInsets()
  }

  override fun onResume() {
    super.onResume()
    MatchPushState.foreground = true
  }

  override fun onPause() {
    MatchPushState.foreground = false
    super.onPause()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    MatchPushState.rememberOpen(this, intent)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "fyndr"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
