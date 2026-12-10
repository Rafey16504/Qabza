import ActivityKit
import SwiftUI
import WidgetKit

// The recording's Live Activity: the claim estimate (always labelled as one), distance, moving time and pace (speed
// for cycling, hidden over the first metres). Glanceable:
// big numbers, no buttons; tapping opens the recorder. Colours come from the app's dark palette
// (expo-target.config.js), so it reads the same on the Lock Screen in light and dark mode.

@main
struct QabzaWidgets: WidgetBundle {
  var body: some Widget {
    QabzaRecordingLiveActivity()
  }
}

private let recordURL = URL(string: "qabza://record")

struct QabzaRecordingLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: QabzaRecordingAttributes.self) { context in
      LockScreenView(attributes: context.attributes, state: context.state)
        .activityBackgroundTint(Color("laBackground"))
        .activitySystemActionForegroundColor(Color("laText"))
        .widgetURL(recordURL)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Stat(label: context.attributes.distanceLabel, value: context.state.distance)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Stat(label: context.attributes.timeLabel, value: nil, state: context.state)
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack(alignment: .bottom) {
            Estimate(label: context.attributes.estimateLabel, state: context.state, size: 28)
            Spacer(minLength: 8)
            if let pace = context.state.pace {
              Stat(label: context.attributes.paceLabel, value: pace)
            }
          }
        }
      } compactLeading: {
        Image(systemName: context.state.paused ? "pause.fill" : context.attributes.symbol)
          .foregroundStyle(Color("laAccent"))
          .accessibilityLabel(context.state.status)
      } compactTrailing: {
        MovingTime(state: context.state)
          .frame(maxWidth: 64)
      } minimal: {
        Image(systemName: context.state.paused ? "pause.fill" : context.attributes.symbol)
          .foregroundStyle(Color("laAccent"))
          .accessibilityLabel(context.state.status)
      }
      .widgetURL(recordURL)
    }
  }
}

private struct LockScreenView: View {
  let attributes: QabzaRecordingAttributes
  let state: QabzaRecordingAttributes.ContentState

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 6) {
        if !state.paused {
          Circle().fill(Color("laLive")).frame(width: 8, height: 8).accessibilityHidden(true)
        }
        Text(state.status)
          .font(.subheadline.weight(.semibold))
          .foregroundStyle(Color("laText"))
      }
      HStack(alignment: .bottom, spacing: 10) {
        Estimate(label: attributes.estimateLabel, state: state, size: 34)
        Spacer(minLength: 8)
        Stat(label: attributes.distanceLabel, value: state.distance)
        Stat(label: attributes.timeLabel, value: nil, state: state)
        if let pace = state.pace {
          Stat(label: attributes.paceLabel, value: pace)
        }
      }
    }
    .padding(16)
  }
}

/// The biggest number: the claim estimate under its label (VoiceOver reads it as an estimate).
private struct Estimate: View {
  let label: String
  let state: QabzaRecordingAttributes.ContentState
  let size: CGFloat
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label.uppercased())
        .font(.caption2.weight(.semibold))
        .foregroundStyle(Color("laMuted"))
      Text(state.estimate)
        .font(.system(size: size, weight: .bold).monospacedDigit())
        .foregroundStyle(Color("laAccent"))
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .contentTransition(reduceMotion ? .identity : .numericText())
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(state.estimateSpoken)
  }
}

/// A small label + value; with no value it shows the moving time.
private struct Stat: View {
  let label: String
  let value: String?
  var state: QabzaRecordingAttributes.ContentState? = nil

  var body: some View {
    VStack(alignment: .trailing, spacing: 2) {
      Text(label.uppercased())
        .font(.caption2.weight(.semibold))
        .foregroundStyle(Color("laMuted"))
      Group {
        if let value {
          Text(value)
        } else if let state {
          MovingTime(state: state)
        }
      }
      .font(.title3.weight(.semibold).monospacedDigit())
      .foregroundStyle(Color("laText"))
      .lineLimit(1)
      .minimumScaleFactor(0.7)
    }
    .accessibilityElement(children: .combine)
  }
}

/// Counts up by itself while recording (no updates needed); a fixed time while paused.
private struct MovingTime: View {
  let state: QabzaRecordingAttributes.ContentState

  var body: some View {
    if let start = state.timerStart, !state.paused {
      Text(timerInterval: start...Date.distantFuture, countsDown: false)
        .multilineTextAlignment(.trailing)
        .monospacedDigit()
    } else {
      Text(state.elapsed).monospacedDigit()
    }
  }
}
