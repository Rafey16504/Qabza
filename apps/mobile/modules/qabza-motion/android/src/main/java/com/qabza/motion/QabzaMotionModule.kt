package com.qabza.motion

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.google.android.gms.location.ActivityRecognition
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Background motion samples for the recorder: Activity Recognition updates go to MotionReceiver (declared in the
 * manifest, so they arrive with the screen off) while an activity records; the app reads them back by time span.
 * The step counter (StepListener) runs over the same spans. Permission (ACTIVITY_RECOGNITION) is asked through
 * expo-location; without it, start rejects and the app records without hints or steps.
 */
class QabzaMotionModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("QabzaMotion")

    AsyncFunction("startAsync") { intervalMs: Double, promise: Promise ->
      StepListener.start(context)
      try {
        ActivityRecognition.getClient(context)
          .requestActivityUpdates(intervalMs.toLong(), pendingIntent(context))
          .addOnSuccessListener { promise.resolve(null) }
          .addOnFailureListener { promise.reject("ERR_MOTION_START", it.message, it) }
      } catch (e: SecurityException) {
        promise.reject("ERR_MOTION_PERMISSION", e.message, e)
      }
    }

    AsyncFunction("stopAsync") { promise: Promise ->
      StepListener.stop()
      try {
        ActivityRecognition.getClient(context)
          .removeActivityUpdates(pendingIntent(context))
          .addOnCompleteListener { promise.resolve(null) }
      } catch (e: SecurityException) {
        // Never started (no permission): nothing to stop.
        promise.resolve(null)
      }
    }

    AsyncFunction("samplesAsync") { fromMs: Double, toMs: Double ->
      MotionStore.samples(context, fromMs.toLong(), toMs.toLong())
    }

    AsyncFunction("clearAsync") { beforeMs: Double ->
      MotionStore.clear(context, beforeMs.toLong())
      StepStore.clear(context, beforeMs.toLong())
    }

    // Steps inside each [fromMs, toMs] range; null when the phone has no step counter or the permission is off.
    AsyncFunction("stepCountsAsync") { ranges: List<List<Double>> ->
      if (StepListener.available(context)) StepStore.counts(context, ranges) else null
    }
  }

  private fun pendingIntent(context: Context): PendingIntent {
    val intent = Intent(context, MotionReceiver::class.java)
    // Play services fills the result into the intent, so it must be mutable on Android 12+.
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or
      (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
    return PendingIntent.getBroadcast(context, 0, intent, flags)
  }
}
