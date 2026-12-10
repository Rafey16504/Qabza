import ActivityKit
import ExpoModulesCore

struct LiveActivityLabels: Record {
  @Field var symbol: String = "figure.walk"
  @Field var estimateLabel: String = ""
  @Field var distanceLabel: String = ""
  @Field var timeLabel: String = ""
  @Field var paceLabel: String = ""
}

struct LiveActivityContent: Record {
  @Field var status: String = ""
  @Field var paused: Bool = false
  @Field var estimate: String = ""
  @Field var estimateSpoken: String = ""
  @Field var distance: String = ""
  @Field var elapsed: String = ""
  /// Null while it's still hidden (the first metres).
  @Field var pace: String? = nil
  /// Epoch ms; null while paused.
  @Field var timerStartMs: Double? = nil
}

/// The recording's Live Activity (Lock Screen + Dynamic Island). At most one runs: starting ends any other. Updates
/// come from the app while it records (it stays alive in the background for location), never by push.
public class QabzaLiveActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("QabzaLiveActivity")

    Function("isEnabled") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return ActivityAuthorizationInfo().areActivitiesEnabled
    }

    Function("isRunning") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return !Activity<QabzaRecordingAttributes>.activities.isEmpty
    }

    AsyncFunction("startAsync") { (labels: LiveActivityLabels, content: LiveActivityContent) in
      guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled else { return }
      await Self.endAll()
      let attributes = QabzaRecordingAttributes(
        symbol: labels.symbol,
        estimateLabel: labels.estimateLabel,
        distanceLabel: labels.distanceLabel,
        timeLabel: labels.timeLabel,
        paceLabel: labels.paceLabel
      )
      _ = try Activity.request(
        attributes: attributes,
        content: ActivityContent(state: Self.state(content), staleDate: nil),
        pushType: nil
      )
    }

    AsyncFunction("updateAsync") { (content: LiveActivityContent) in
      guard #available(iOS 16.2, *) else { return }
      let next = ActivityContent(state: Self.state(content), staleDate: nil)
      for activity in Activity<QabzaRecordingAttributes>.activities {
        await activity.update(next)
      }
    }

    AsyncFunction("endAsync") {
      guard #available(iOS 16.2, *) else { return }
      await Self.endAll()
    }
  }

  private static func state(_ content: LiveActivityContent) -> QabzaRecordingAttributes.ContentState {
    QabzaRecordingAttributes.ContentState(
      status: content.status,
      paused: content.paused,
      estimate: content.estimate,
      estimateSpoken: content.estimateSpoken,
      distance: content.distance,
      elapsed: content.elapsed,
      pace: content.pace,
      timerStart: content.timerStartMs.map { Date(timeIntervalSince1970: $0 / 1000) }
    )
  }

  @available(iOS 16.2, *)
  private static func endAll() async {
    for activity in Activity<QabzaRecordingAttributes>.activities {
      await activity.end(nil, dismissalPolicy: .immediate)
    }
  }
}
