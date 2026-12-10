package com.qabza.motion

import android.content.Context

/**
 * Step counter readings kept on the phone while an activity records: one "timeMs,count" line per reading, where count
 * is the sensor's running total since boot. Written at most every PERSIST_MS (a reading per step would rewrite the
 * whole list thousands of times an hour) and capped. Only the per-range totals the app asks for leave this file.
 */
internal object StepStore {
  private const val PREFS = "qabza.steps"
  private const val KEY = "readings"
  private const val PERSIST_MS = 5_000L
  // About 28 hours at one reading every 5 s.
  private const val MAX_READINGS = 20_000

  private var pending: Pair<Long, Float>? = null
  private var lastPersistedMs = 0L

  @Synchronized
  fun append(context: Context, timeMs: Long, count: Float) {
    pending = timeMs to count
    if (timeMs - lastPersistedMs >= PERSIST_MS) flushPending(context)
  }

  /** Writes the latest unsaved reading, so a range ending now sees every step (called on stop and before reads). */
  @Synchronized
  fun flushPending(context: Context) {
    val reading = pending ?: return
    pending = null
    lastPersistedMs = reading.first
    val lines = read(context).toMutableList()
    lines.add("${reading.first},${reading.second}")
    write(context, if (lines.size > MAX_READINGS) lines.subList(lines.size - MAX_READINGS, lines.size) else lines)
  }

  /** Steps inside each [from, to] range, from the readings interpolated over time. */
  @Synchronized
  fun counts(context: Context, ranges: List<List<Double>>): List<Double> {
    flushPending(context)
    val readings = read(context).mapNotNull { line ->
      val parts = line.split(',')
      val time = parts.getOrNull(0)?.toLongOrNull() ?: return@mapNotNull null
      val count = parts.getOrNull(1)?.toDoubleOrNull() ?: return@mapNotNull null
      time.toDouble() to count
    }.sortedBy { it.first }
    return ranges.map { range ->
      val from = range.getOrNull(0) ?: 0.0
      val to = range.getOrNull(1) ?: 0.0
      if (to <= from) 0.0 else stepsBetween(readings, from, to)
    }
  }

  @Synchronized
  fun clear(context: Context, beforeMs: Long) {
    write(context, read(context).filter { (it.substringBefore(',').toLongOrNull() ?: 0L) > beforeMs })
  }

  /**
   * Sums the steps of each pair of readings, shared out by how much of the pair's time falls in [from, to]. A drop
   * between two readings is a reboot (the counter restarts at 0): the later reading's count is the steps since.
   */
  private fun stepsBetween(readings: List<Pair<Double, Double>>, from: Double, to: Double): Double {
    var total = 0.0
    for (i in 1 until readings.size) {
      val (t0, c0) = readings[i - 1]
      val (t1, c1) = readings[i]
      if (t1 <= from || t0 >= to || t1 <= t0) continue
      val steps = if (c1 >= c0) c1 - c0 else c1
      val overlap = minOf(t1, to) - maxOf(t0, from)
      total += steps * overlap / (t1 - t0)
    }
    return total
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
