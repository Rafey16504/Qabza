package com.qabza.motion

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.ActivityRecognitionResult
import com.google.android.gms.location.DetectedActivity

/** Receives Activity Recognition results (also in the background) and stores the most probable one. */
class MotionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (!ActivityRecognitionResult.hasResult(intent)) return
    val result = ActivityRecognitionResult.extractResult(intent) ?: return
    val best = result.mostProbableActivity
    MotionStore.append(context, result.time, kindOf(best.type), best.confidence)
  }

  private fun kindOf(type: Int): String = when (type) {
    DetectedActivity.IN_VEHICLE -> "vehicle"
    DetectedActivity.ON_BICYCLE -> "cycling"
    DetectedActivity.ON_FOOT, DetectedActivity.WALKING, DetectedActivity.RUNNING -> "foot"
    DetectedActivity.STILL -> "still"
    else -> "unknown"
  }
}
