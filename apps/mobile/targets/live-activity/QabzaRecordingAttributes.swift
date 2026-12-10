import ActivityKit
import Foundation

// Keep identical to modules/qabza-live-activity/ios/QabzaRecordingAttributes.swift: ActivityKit matches the app's and the
// widget extension's copies by name and shape. Only numbers and words the player already sees: never a location.
struct QabzaRecordingAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /// "Recording run" / "Paused".
    var status: String
    var paused: Bool
    /// The claim estimate, formatted ("1.2 ha"), and the sentence VoiceOver reads (says it is an estimate).
    var estimate: String
    var estimateSpoken: String
    var distance: String
    /// Moving time as text, shown while paused.
    var elapsed: String
    /// "5:30 /km" ("18.4 km/h" cycling), "Paused" while paused; nil (hidden) over the first metres.
    var pace: String?
    /// While recording: now minus the moving time, so the system counts the clock up without updates.
    var timerStart: Date?
  }

  /// SF Symbol for the activity type (figure.walk / figure.run / figure.mixed.cardio / figure.outdoor.cycle).
  var symbol: String
  var estimateLabel: String
  var distanceLabel: String
  var timeLabel: String
  /// "Avg pace", or "Avg speed" for cycling.
  var paceLabel: String
}
