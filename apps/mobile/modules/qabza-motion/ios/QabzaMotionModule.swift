import CoreMotion
import ExpoModulesCore

/// iOS keeps its own motion history (Motion & Fitness), so there is nothing to start or store: samples are queried
/// for the activity's span when it is saved, and steps (CMPedometer) for any recorded range. Permission (Motion &
/// Fitness, for both) is asked through expo-location.
public class QabzaMotionModule: Module {
  private let manager = CMMotionActivityManager()
  private let pedometer = CMPedometer()
  /// Matches recorderConfig.motionUpdateIntervalMs (Android's polling interval), well under motionSampleTtlMs.
  private static let repeatMs: Double = 10_000

  public func definition() -> ModuleDefinition {
    Name("QabzaMotion")

    AsyncFunction("startAsync") { (_: Double) in }
    AsyncFunction("stopAsync") {}
    AsyncFunction("clearAsync") { (_: Double) in }

    // Steps inside each [fromMs, toMs] range; nil when step counting is unavailable or not allowed.
    AsyncFunction("stepCountsAsync") { (ranges: [[Double]], promise: Promise) in
      guard CMPedometer.isStepCountingAvailable(), CMPedometer.authorizationStatus() == .authorized else {
        promise.resolve(nil)
        return
      }
      var counts = [Double](repeating: 0, count: ranges.count)
      var failed = false
      let lock = NSLock()
      let group = DispatchGroup()
      for (index, range) in ranges.enumerated() {
        guard range.count == 2, range[1] > range[0] else { continue }
        group.enter()
        let from = Date(timeIntervalSince1970: range[0] / 1000)
        let to = Date(timeIntervalSince1970: range[1] / 1000)
        self.pedometer.queryPedometerData(from: from, to: to) { data, error in
          lock.lock()
          if error != nil { failed = true } else { counts[index] = data?.numberOfSteps.doubleValue ?? 0 }
          lock.unlock()
          group.leave()
        }
      }
      group.notify(queue: .main) {
        // A failed range would read as "no steps": report nothing rather than a wrong count.
        promise.resolve(failed ? nil : counts)
      }
    }

    AsyncFunction("samplesAsync") { (fromMs: Double, toMs: Double, promise: Promise) in
      guard CMMotionActivityManager.isActivityAvailable(),
            CMMotionActivityManager.authorizationStatus() == .authorized else {
        promise.resolve([[String: Any]]())
        return
      }
      let from = Date(timeIntervalSince1970: fromMs / 1000)
      let to = Date(timeIntervalSince1970: toMs / 1000)
      self.manager.queryActivityStarting(from: from, to: to, to: OperationQueue.main) { activities, error in
        if let error = error {
          promise.reject("ERR_MOTION_QUERY", error.localizedDescription)
          return
        }
        // CoreMotion reports changes only, while the app's spans expect a reading at least every repeatMs (like
        // Android's polling): repeat each one until the next change, so a long drive isn't cut to one sample's TTL.
        let list = activities ?? []
        var rows: [[String: Any]] = []
        for (index, activity) in list.enumerated() {
          let kind = QabzaMotionModule.kind(of: activity)
          let confidence = QabzaMotionModule.confidence(of: activity.confidence)
          let startMs = activity.startDate.timeIntervalSince1970 * 1000
          let untilMs = min(index + 1 < list.count ? list[index + 1].startDate.timeIntervalSince1970 * 1000 : toMs, toMs)
          var tMs = startMs
          repeat {
            rows.append(["tMs": tMs, "kind": kind, "confidence": confidence])
            tMs += QabzaMotionModule.repeatMs
          } while tMs < untilMs
        }
        promise.resolve(rows)
      }
    }
  }

  private static func kind(of activity: CMMotionActivity) -> String {
    if activity.automotive { return "vehicle" }
    if activity.cycling { return "cycling" }
    if activity.walking || activity.running { return "foot" }
    if activity.stationary { return "still" }
    return "unknown"
  }

  /// Android reports 0–100; iOS has three levels, mapped onto the same scale.
  private static func confidence(of level: CMMotionActivityConfidence) -> Int {
    switch level {
    case .high: return 90
    case .medium: return 60
    default: return 25
    }
  }
}
