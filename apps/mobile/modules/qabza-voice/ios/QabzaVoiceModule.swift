import AVFoundation
import ExpoModulesCore
import os

// Speaks route directions (step 50). The audio session is active only while something is being said: playback with
// voice-prompt mode, ducking other audio instead of stopping it, then deactivated with notifyOthersOnDeactivation so
// music comes back to full volume. The app's "audio" background mode (plugins/withVoiceAudioMode.ts) lets this run
// with the screen off during a recording.
//
// B10 (iPhone silent, 2026-12-12): every step runs on the main queue (the synthesizer is created there too), a session
// that can't take the preferred options falls back to simpler ones, and the direction is spoken even if no session
// setup worked (as expo-speech does): never a silent return. speak() resolves with a status code the app logs.
public class QabzaVoiceModule: Module {
  private var synthesizer: AVSpeechSynthesizer?
  private var listener: SpeechListener?
  private var speaking = 0
  private let log = Logger(subsystem: "com.qabza.app", category: "voice")

  public func definition() -> ModuleDefinition {
    Name("QabzaVoice")

    AsyncFunction("speak") { (text: String) -> String in
      self.speak(text)
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      self.synthesizer?.stopSpeaking(at: .immediate)
      self.speaking = 0
      self.deactivate()
    }.runOnQueue(.main)
  }

  private func ready() -> AVSpeechSynthesizer {
    if let synthesizer { return synthesizer }
    let made = AVSpeechSynthesizer()
    let listener =SpeechListener { [weak self] in self?.finished() }
    made.delegate = listener
    self.listener = listener
    synthesizer = made
    return made
  }

  private func speak(_ text: String) -> String {
    let synthesizer = ready()
    // A finish that never arrived (interruption) must not leave the session up forever or skip activation.
    if speaking > 0 && !synthesizer.isSpeaking { speaking = 0 }
    let status = speaking == 0 ? activate() : "ok"
    speaking += 1
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = englishVoice()
    synthesizer.speak(utterance)
    log.notice("voice speak status=\(status, privacy: .public)")
    return status
  }

  // English only (owner, 2026-12-10): the phone's own English voice when it has one, else any installed English voice.
  private func englishVoice() -> AVSpeechSynthesisVoice? {
    let current = AVSpeechSynthesisVoice.currentLanguageCode()
    if current.hasPrefix("en"), let voice = AVSpeechSynthesisVoice(language: current) { return voice }
    if let voice = AVSpeechSynthesisVoice(language: "en-US") { return voice }
    return AVSpeechSynthesisVoice.speechVoices().first { $0.language.hasPrefix("en") }
  }

  private func finished() {
    guard speaking > 0 else { return }
    speaking -= 1
    if speaking == 0 { deactivate() }
  }

  /// "ok", or the first failure's code when a fallback (or nothing) had to be used.
  private func activate() -> String {
    let session = AVAudioSession.sharedInstance()
    let attempts: [(AVAudioSession.Mode, AVAudioSession.CategoryOptions)] = [
      (.voicePrompt, [.duckOthers, .interruptSpokenAudioAndMixWithOthers]),
      (.default, [.duckOthers]),
      (.default, [.mixWithOthers]),
    ]
    var firstFailure: String?
    for (mode, options) in attempts {
      do {
        try session.setCategory(.playback, mode: mode, options: options)
        try session.setActive(true)
        return firstFailure ?? "ok"
      } catch {
        let code = "session-\((error as NSError).code)"
        log.error("voice session failed \(code, privacy: .public)")
        if firstFailure == nil { firstFailure = code }
      }
    }
    return "\(firstFailure ?? "session-unknown")-unset"
  }

  private func deactivate() {
    do {
      try AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    } catch {
      log.error("voice session release failed \((error as NSError).code, privacy: .public)")
    }
  }
}

private final class SpeechListener: NSObject, AVSpeechSynthesizerDelegate {
  private let onEnd: () -> Void

  init(onEnd: @escaping () -> Void) {
    self.onEnd = onEnd
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    DispatchQueue.main.async { self.onEnd() }
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    DispatchQueue.main.async { self.onEnd() }
  }
}
