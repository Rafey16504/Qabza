package com.qabza.motion

import android.content.Context

/**
 * Motion samples kept on the phone between the receiver (background) and the app reading them when an activity is
 * saved. One "timeMs,kind,confidence" line per sample, newest last, capped so it can never grow without bound.
 * Nothing here leaves the phone: the app turns the samples into per-segment hints for the upload, then clears them.
 */
internal object MotionStore {
  private const val PREFS = "qabza.motion"
  private const val KEY = "samples"
  // About 14 hours at one sample every 10 s.
  private const val MAX_SAMPLES = 5000

  @Synchronized
  fun append(context: Context, timeMs: Long, kind: String, confidence: Int) {
    val lines = read(context).toMutableList()
    lines.add("$timeMs,$kind,$confidence")
    val kept = if (lines.size > MAX_SAMPLES) lines.subList(lines.size - MAX_SAMPLES, lines.size) else lines
    write(context, kept)
  }

  @Synchronized
  fun samples(context: Context, fromMs: Long, toMs: Long): List<Map<String, Any>> =
    read(context).mapNotNull { line ->
      val parts = line.split(',')
      val time = parts.getOrNull(0)?.toLongOrNull() ?: return@mapNotNull null
      val kind = parts.getOrNull(1) ?: return@mapNotNull null
      val confidence = parts.getOrNull(2)?.toIntOrNull() ?: return@mapNotNull null
      if (time < fromMs || time > toMs) null
      else mapOf("tMs" to time.toDouble(), "kind" to kind, "confidence" to confidence)
    }

  @Synchronized
  fun clear(context: Context, beforeMs: Long) {
    write(context, read(context).filter { (it.substringBefore(',').toLongOrNull() ?: 0L) > beforeMs })
  }

  private fun read(context: Context): List<String> =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .getString(KEY, "")
      .orEmpty()
      .split('\n')
      .filter { it.isNotBlank() }

  private fun write(context: Context, lines: List<String>) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY, lines.joinToString("\n"))
      .apply()
  }
}
