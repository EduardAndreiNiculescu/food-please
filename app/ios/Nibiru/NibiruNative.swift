// Puntea mică dintre JS și iOS: Live Activity pentru comanda activă și vibrațiile scurte (haptics).
// JS-ul o cheamă prin NativeModules.NibiruNative (vezi app/src/native.ts); expunerea e în NibiruNative.m.
import Foundation
import UIKit
#if canImport(ActivityKit)
import ActivityKit
#endif

@objc(NibiruNative)
final class NibiruNative: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool { false }

  /// Starea dorită a Live Activity, ca JSON (LivePayload din app/src/food/liveActivity.ts).
  @objc(liveActivity:)
  func liveActivity(_ json: NSString) {
    #if canImport(ActivityKit)
    guard #available(iOS 16.2, *) else { return }
    guard let data = (json as String).data(using: .utf8),
          let payload = try? JSONDecoder().decode(LivePayload.self, from: data) else { return }
    Task { await LiveOrderActivity.apply(payload) }
    #endif
  }

  @objc(haptic:)
  func haptic(_ kind: NSString) {
    let k = kind as String
    DispatchQueue.main.async {
      switch k {
      case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
      case "warning": UINotificationFeedbackGenerator().notificationOccurred(.warning)
      case "error": UINotificationFeedbackGenerator().notificationOccurred(.error)
      case "select": UISelectionFeedbackGenerator().selectionChanged()
      case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
      default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
      }
    }
  }
}

/// Ce trimite JS-ul. Timpii sunt în ms, pe ceasul telefonului.
struct LivePayload: Decodable {
  /// "kitchen" | "locker" | "done" | "failed" | "none"
  let phase: String
  let orderId: String?
  let vendorName: String?
  let code: String?
  let title: String?
  let lateTitle: String?
  let detail: String?
  let startAt: Double?
  let endAt: Double?
  let lockerNo: Int?
}

#if canImport(ActivityKit)
@available(iOS 16.2, *)
enum LiveOrderActivity {
  static func apply(_ p: LivePayload) async {
    let running = Activity<NibiruOrderAttributes>.activities
    guard p.phase != "none", let orderId = p.orderId else {
      for activity in running { await activity.end(nil, dismissalPolicy: .immediate) }
      return
    }

    let now = Date()
    let start = p.startAt.map { Date(timeIntervalSince1970: $0 / 1000) } ?? now
    var end = p.endAt.map { Date(timeIntervalSince1970: $0 / 1000) } ?? now.addingTimeInterval(600)
    if end <= start { end = start.addingTimeInterval(60) }
    let state = NibiruOrderAttributes.ContentState(
      phase: p.phase,
      title: p.title ?? "",
      lateTitle: p.lateTitle ?? "",
      detail: p.detail ?? "",
      startAt: start,
      endAt: end,
      lockerNo: p.lockerNo
    )
    // Când trece ora estimată, iOS redesenează activitatea ca „veche” și scriem „Aproape gata” în loc de 0:00.
    let stale: Date? = (p.phase == "kitchen" || p.phase == "locker") ? end : nil
    let content = ActivityContent(state: state, staleDate: stale)
    let mine = running.first { $0.attributes.orderId == orderId }

    if p.phase == "done" || p.phase == "failed" {
      let policy: ActivityUIDismissalPolicy = p.phase == "done" ? .after(now.addingTimeInterval(120)) : .immediate
      if let mine { await mine.end(content, dismissalPolicy: policy) }
      return
    }
    if let mine {
      await mine.update(content)
      return
    }
    // Pe ecranul blocat stă o singură comandă: cea mai nouă.
    for activity in running { await activity.end(nil, dismissalPolicy: .immediate) }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    let attributes = NibiruOrderAttributes(orderId: orderId, vendorName: p.vendorName ?? "", code: p.code ?? "")
    _ = try? Activity<NibiruOrderAttributes>.request(attributes: attributes, content: content, pushType: nil)
  }
}
#endif
