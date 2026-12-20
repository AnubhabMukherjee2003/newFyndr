package `in`.matchapp

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.facebook.react.ReactApplication
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

private const val CHANNEL = "match_activity"
private const val RECIPIENT = "matchPushRecipient"

internal object MatchPushState {
  @Volatile var foreground = false

  private fun preferences(context: Context) =
    context.getSharedPreferences("match_push", Context.MODE_PRIVATE)

  private fun notifications(context: Context) =
    context.getSystemService(NotificationManager::class.java)

  fun emit(context: Context, event: String) {
    val react = (context.applicationContext as? ReactApplication)?.reactHost?.currentReactContext
    react?.emitDeviceEvent(event)
  }

  @Synchronized
  fun registration(context: Context): Pair<String?, String?> {
    val prefs = preferences(context)
    return prefs.getString("owner", null) to prefs.getString("token", null)
  }

  @Synchronized
  fun setRegistration(context: Context, owner: String, token: String) {
    val prefs = preferences(context)
    if (prefs.getString("owner", null) != owner) {
      notifications(context).cancelAll()
      prefs.edit().remove("openInboxFor").apply()
    }
    prefs.edit().putString("owner", owner).putString("token", token).apply()
  }

  @Synchronized
  fun clear(context: Context): String? {
    val prefs = preferences(context)
    val token = prefs.getString("token", null)
    prefs.edit().clear().commit()
    notifications(context).cancelAll()
    return token
  }

  @Synchronized
  fun rememberOpen(context: Context, intent: Intent?) {
    val owner = intent?.getStringExtra(RECIPIENT) ?: return
    intent.removeExtra(RECIPIENT)
    val prefs = preferences(context)
    if (prefs.getString("owner", null) != owner) return
    prefs.edit().putString("openInboxFor", owner).apply()
    emit(context, "MatchPushOpened")
  }

  @Synchronized
  fun consumeOpen(context: Context): Boolean {
    val prefs = preferences(context)
    val opened = prefs.getString("openInboxFor", null)
    prefs.edit().remove("openInboxFor").apply()
    return opened != null && opened == prefs.getString("owner", null)
  }

  @Synchronized
  fun receive(context: Context, message: RemoteMessage) {
    val recipient = message.data["recipientId"] ?: return
    val prefs = preferences(context)
    if (recipient != prefs.getString("owner", null)) return
    val text = when (message.data["kind"]) {
      "message" -> "New message" to "You have a new message on Match."
      "match" -> "New match" to "You have a new mutual match."
      "like" -> "New interest" to "Someone liked your profile."
      "super_like" -> "New Super Like" to "Someone sent you a Super Like."
      else -> return
    }

    if (foreground) {
      emit(context, "MatchPushChanged")
      return
    }

    val manager = notifications(context)
    if (!manager.areNotificationsEnabled()) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL, "Matches and messages", NotificationManager.IMPORTANCE_DEFAULT)
      )
    }
    val id = message.messageId?.hashCode() ?: System.currentTimeMillis().toInt()
    val launch = Intent(context, MainActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      .putExtra(RECIPIENT, recipient)
    val tap = PendingIntent.getActivity(
      context, id, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
      Notification.Builder(context, CHANNEL) else Notification.Builder(context)
    val notification = builder
      .setSmallIcon(R.drawable.ic_match_notification)
      .setContentTitle(text.first)
      .setContentText(text.second)
      .setContentIntent(tap)
      .setAutoCancel(true)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setDefaults(Notification.DEFAULT_ALL)
      .build()
    manager.notify(id, notification)
  }
}

class MatchPushService : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    MatchPushState.receive(this, message)
  }

  override fun onNewToken(token: String) {
    MatchPushState.emit(this, "MatchPushTokenChanged")
  }
}

class MatchPushModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "MatchPush"

  @ReactMethod
  fun getToken(promise: Promise) {
    if (FirebaseApp.getApps(context).isEmpty()) {
      promise.resolve(null)
      return
    }
    FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
      if (task.isSuccessful) promise.resolve(task.result)
      else promise.reject("FCM_TOKEN", task.exception)
    }
  }

  @ReactMethod
  fun getRegistration(promise: Promise) {
    val (owner, token) = MatchPushState.registration(context)
    promise.resolve(Arguments.createMap().apply {
      putString("owner", owner)
      putString("token", token)
    })
  }

  @ReactMethod
  fun setRegistration(owner: String, token: String, promise: Promise) {
    MatchPushState.setRegistration(context, owner, token)
    promise.resolve(null)
  }

  @ReactMethod
  fun clearRegistration(promise: Promise) {
    promise.resolve(MatchPushState.clear(context))
  }

  @ReactMethod
  fun consumeOpen(promise: Promise) {
    promise.resolve(MatchPushState.consumeOpen(context))
  }
}

class MatchPushPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(MatchPushModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
