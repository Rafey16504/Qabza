import AVFoundation
import ExpoModulesCore

// Speaks route directions (step 50). The audio session is active only while something is being said: playback with
// voice-prompt mode, ducking other audio (and pausing spoken audio such as podcasts) instead of stopping it, then
// deactivated with notifyOthersOnDeactivation so music comes back to full volume. The app's "audio" background mode
// (plugins/withVoiceAudioMode.ts) lets this run with the screen off during a recording. Main thread only.
public class QabzaVoiceModule: Module {
  private let synthesizer = AVSpeechSynthesizer()
  private lazy var listener = SpeechListener { [weak self] in self?.finished() }
  private var speaking = 0

  public func definition() -> ModuleDefinition {
    Name("QabzaVoice")

    Function("speak") { (text: String) in
      DispatchQueue.main.async { self.speak(text) }
    }

    Function("stop") {
      DispatchQueue.main.async {
        self.synthesizer.stopSpeaking(at: .immediate)
        self.speaking = 0
        self.deactivate()
      }
    }
  }

  private func speak(_ text: String) {
    synthesizer.delegate = listener
    if speaking == 0 && !activate() { return }
    speaking += 1
    let utterance = AVSpeechUtterance(string: text)
    // English only (owner, 2026-12-10): the phone's English voice when it has one.
    let preferred = Locale.preferredLanguages.first { $0.hasPrefix("en") } ?? "en-US"
    utterance.voice = AVSpeechSynthesisVoice(language: preferred) ?? AVSpeechSynthesisVoice(language: "en-US")
    synthesizer.speak(utterance)
  }

  private func finished() {
    guard speaking > 0 else { return }
    speaking -= 1
    if speaking == 0 { deactivate() }
  }

  private func activate() -> Bool {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(
        .playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
      try session.setActive(true)
      return true
    } catch {
      return false
    }
  }

  private func deactivate() {
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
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
