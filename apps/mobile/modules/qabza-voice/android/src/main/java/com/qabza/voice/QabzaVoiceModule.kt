package com.qabza.voice

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

/**
 * Speaks route directions (step 50). The speech is tagged as navigation guidance and holds a "may duck" audio focus
 * only while it talks, so music drops in volume and comes back after, never stops. Plays wherever the phone sends
 * audio (headphones or speaker). Works from the location service with the screen off. Everything runs on the main
 * looper, so the queue and the focus count never race.
 */
class QabzaVoiceModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val handler = Handler(Looper.getMainLooper())
  private var tts: TextToSpeech? = null
  private var ready = false
  private var failed = false
  private val waiting = mutableListOf<String>()
  private var speaking = 0
  private var nextId = 0
  private var focus: AudioFocusRequest? = null

  private val attributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
    .build()

  override fun definition() = ModuleDefinition {
    Name("QabzaVoice")

    Function("speak") { text: String ->
      handler.post { speak(text) }
    }

    Function("stop") {
      handler.post {
        waiting.clear()
        tts?.stop()
        speaking = 0
        releaseFocus()
      }
    }

    OnDestroy {
      handler.post {
        tts?.shutdown()
        tts = null
        releaseFocus()
      }
    }
  }

  private fun speak(text: String) {
    if (failed) return
    if (!ready) {
      waiting.add(text)
      if (tts == null) start()
      return
    }
    val engine = tts ?: return
    if (speaking == 0) holdFocus()
    speaking++
    val id = "qabza-${nextId++}"
    if (engine.speak(text, TextToSpeech.QUEUE_ADD, null, id) != TextToSpeech.SUCCESS) finished()
  }

  private fun start() {
    tts = TextToSpeech(context.applicationContext) { status ->
      handler.post { onReady(status) }
    }
  }

  private fun onReady(status: Int) {
    val engine = tts
    if (status != TextToSpeech.SUCCESS || engine == null) {
      failed = true
      waiting.clear()
      return
    }
    engine.setAudioAttributes(attributes)
    // English only (owner, 2026-12-10): the phone's English voice, else whatever its default voice is.
    val english = engine.setLanguage(Locale.getDefault().takeIf { it.language == "en" } ?: Locale.US)
    if (english == TextToSpeech.LANG_MISSING_DATA || english == TextToSpeech.LANG_NOT_SUPPORTED) {
      engine.setLanguage(Locale.ENGLISH)
    }
    engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(utteranceId: String?) {}

      override fun onDone(utteranceId: String?) {
        handler.post { finished() }
      }

      @Deprecated("Deprecated in Java")
      override fun onError(utteranceId: String?) {
        handler.post { finished() }
      }

      override fun onError(utteranceId: String?, errorCode: Int) {
        handler.post { finished() }
      }

      override fun onStop(utteranceId: String?, interrupted: Boolean) {
        handler.post { finished() }
      }
    })
    ready = true
    val queued = waiting.toList()
    waiting.clear()
    queued.forEach { speak(it) }
  }

  private fun finished() {
    if (speaking == 0) return
    speaking--
    if (speaking == 0) releaseFocus()
  }

  private fun holdFocus() {
    val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
      .setAudioAttributes(attributes)
      .build()
    manager.requestAudioFocus(request)
    focus = request
  }

  private fun releaseFocus() {
    val request = focus ?: return
    focus = null
    val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    manager.abandonAudioFocusRequest(request)
  }
}
