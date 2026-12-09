package com.qabza.recordingnotice

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Restyles the recording's foreground-service notification, which expo-location posts on its own silent
 * (IMPORTANCE_LOW) channel with private lock-screen visibility and a plain launch intent. We re-post it under the
 * same id on our channel: default importance with no sound or vibration (shade, status bar and lock screen, never
 * an alert), public on the lock screen (it holds no place), and a tap that opens the recorder through a deep link.
 * Re-posting under the service's id keeps it tied to the service, so it goes when recording stops.
 */
class QabzaRecordingNoticeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val handler = Handler(Looper.getMainLooper())
  private var pending: Runnable? = null
  private var postedId: Int? = null

  override fun definition() = ModuleDefinition {
    Name("QabzaRecordingNotice")

    // expo-location starts its service asynchronously, so its notification may not exist yet: look for a while.
    // Everything runs on the main looper, in call order, so a hide always lands after an earlier show.
    Function("show") { notice: Map<String, String> ->
      val ctx = context.applicationContext
      handler.post {
        cancelPending()
        var attempt = 0
        val run = object : Runnable {
          override fun run() {
            pending = null
            if (!restyle(ctx, notice) && ++attempt < MAX_ATTEMPTS) {
              pending = this
              handler.postDelayed(this, RETRY_MS)
            }
          }
        }
        run.run()
      }
    }

    // Recording stopped: no late re-post may bring the notification back.
    Function("hide") {
      val ctx = context.applicationContext
      handler.post {
        cancelPending()
        postedId?.let { id ->
          (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(id)
        }
        postedId = null
      }
    }
  }

  private fun cancelPending() {
    pending?.let { handler.removeCallbacks(it) }
    pending = null
  }

  private fun restyle(ctx: Context, notice: Map<String, String>): Boolean {
    val manager = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return true
    val taskSuffix = ":" + (notice["taskName"] ?: return true)
    // Absent when the permission is off (Android 13+): nothing to restyle, and nothing would show anyway.
    val active = manager.activeNotifications.firstOrNull {
      it.packageName == ctx.packageName &&
        (it.notification.channelId?.endsWith(taskSuffix) == true || it.notification.channelId == CHANNEL_ID)
    } ?: return false
    if (active.notification.channelId == CHANNEL_ID) {
      postedId = active.id
      return true
    }

    val channel = NotificationChannel(
      CHANNEL_ID,
      notice["channelName"] ?: "Recording",
      NotificationManager.IMPORTANCE_DEFAULT,
    ).apply {
      setSound(null, null)
      enableVibration(false)
      enableLights(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    // Creating an existing channel only updates its name: the player's own choices for it are kept.
    manager.createNotificationChannel(channel)

    val open = Intent(Intent.ACTION_VIEW, Uri.parse(notice["deepLink"] ?: return true)).apply {
      setPackage(ctx.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    val contentIntent = PendingIntent.getActivity(
      ctx,
      REQUEST_CODE,
      open,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val builder = Notification.Builder.recoverBuilder(ctx, active.notification)
      .setChannelId(CHANNEL_ID)
      .setContentTitle(notice["title"])
      .setContentText(notice["body"])
      .setContentIntent(contentIntent)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setCategory(Notification.CATEGORY_SERVICE)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
    parseColor(notice["color"])?.let { builder.setColor(it) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }
    manager.notify(active.tag, active.id, builder.build())
    postedId = active.id
    return true
  }

  private fun parseColor(value: String?): Int? =
    try {
      value?.let { Color.parseColor(it) }
    } catch (e: IllegalArgumentException) {
      null
    }

  companion object {
    private const val CHANNEL_ID = "qabza-recording"
    private const val REQUEST_CODE = 5201
    private const val RETRY_MS = 250L
    private const val MAX_ATTEMPTS = 40
  }
}
