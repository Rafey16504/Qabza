package com.qabza.motion

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.SystemClock

/**
 * The step counter (TYPE_STEP_COUNTER) while an activity records. It counts in the sensor hub, so steps keep counting
 * with the screen off; the recording service keeps the process alive to receive the batched readings. Needs
 * ACTIVITY_RECOGNITION (Android 10+), the permission the motion check already asks for.
 */
internal object StepListener : SensorEventListener {
  // Batch readings up to this long, so the processor can sleep between them.
  private const val MAX_REPORT_LATENCY_US = 5_000_000
  private var context: Context? = null

  fun available(context: Context): Boolean = sensor(context) != null && permitted(context)

  @Synchronized
  fun start(context: Context) {
    if (this.context != null || !available(context)) return
    val app = context.applicationContext
    val manager = app.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    if (manager.registerListener(this, sensor(app), SensorManager.SENSOR_DELAY_NORMAL, MAX_REPORT_LATENCY_US)) {
      this.context = app
    }
  }

  @Synchronized
  fun stop() {
    val app = context ?: return
    val manager = app.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    manager.unregisterListener(this)
    StepStore.flushPending(app)
    context = null
  }

  override fun onSensorChanged(event: SensorEvent) {
    val app = context ?: return
    // event.timestamp is nanoseconds since boot: turn it into wall-clock time like the GPS fixes.
    val ageMs = (SystemClock.elapsedRealtimeNanos() - event.timestamp) / 1_000_000
    StepStore.append(app, System.currentTimeMillis() - ageMs, event.values[0])
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

  private fun sensor(context: Context): Sensor? =
    (context.getSystemService(Context.SENSOR_SERVICE) as SensorManager).getDefaultSensor(Sensor.TYPE_STEP_COUNTER)

  private fun permitted(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
      context.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED
}
