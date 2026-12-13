// Live Activity pentru comanda Nibiru, pe ecranul blocat și în Dynamic Island.
// Numărătoarea și bara le desenează iOS singur (Text(timerInterval:) și ProgressView(timerInterval:)),
// deci merg și cu aplicația închisă, fără push. Aplicația schimbă doar etapa: se pregătește → în locker → ridicată.
import ActivityKit
import SwiftUI
import WidgetKit

@main
struct NibiruWidgets: WidgetBundle {
  var body: some Widget {
    OrderLiveActivity()
  }
}

private let pink = Color(red: 1.0, green: 0.580, blue: 0.792) // #FF94CA, accentul Nibiru
private let muted = Color.white.opacity(0.62)

typealias OrderState = NibiruOrderAttributes.ContentState

struct OrderLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: NibiruOrderAttributes.self) { context in
      LockScreenView(context: context)
        .activityBackgroundTint(Color.black.opacity(0.88))
        .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HStack(spacing: 8) {
            AppIcon(size: 30)
            VStack(alignment: .leading, spacing: 1) {
              Text(verbatim: context.attributes.vendorName)
                .font(.system(size: 15, weight: .semibold))
                .lineLimit(1)
              Text(verbatim: context.attributes.code)
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(muted)
            }
          }
          .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          BigValue(state: context.state, isStale: context.isStale, size: 26, alignment: .trailing)
            .frame(maxWidth: 96, alignment: .trailing)
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 8) {
            OrderProgress(state: context.state)
            Text(verbatim: context.state.detail)
              .font(.system(size: 13, weight: .medium))
              .foregroundColor(muted)
              .lineLimit(1)
          }
          .padding(.horizontal, 4)
          .padding(.top, 6)
        }
      } compactLeading: {
        AppIcon(size: 22)
      } compactTrailing: {
        CompactValue(state: context.state, isStale: context.isStale)
      } minimal: {
        MinimalValue(state: context.state)
      }
      .keylineTint(pink)
    }
  }
}

/// Ecranul blocat, ca la Bolt: ce urmează mare, bara de progres, apoi un rând de context.
struct LockScreenView: View {
  let context: ActivityViewContext<NibiruOrderAttributes>

  var body: some View {
    let state = context.state
    let late = state.phase == "kitchen" && context.isStale
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .center, spacing: 12) {
        VStack(alignment: .leading, spacing: 0) {
          Text(verbatim: late ? state.lateTitle : state.title)
            .font(.system(size: 15, weight: .semibold))
            .foregroundColor(muted)
          BigValue(state: state, isStale: context.isStale, size: 34, alignment: .leading)
        }
        Spacer(minLength: 8)
        VStack(alignment: .trailing, spacing: 4) {
          AppIcon(size: 36)
          Text(verbatim: context.attributes.code)
            .font(.system(size: 12, weight: .semibold))
            .foregroundColor(muted)
        }
      }
      OrderProgress(state: state)
      Text(verbatim: state.detail)
        .font(.system(size: 14, weight: .medium))
        .foregroundColor(Color.white.opacity(0.8))
        .lineLimit(1)
    }
    .padding(16)
    .foregroundColor(.white)
  }
}

/// Valoarea mare: minutele rămase, numărul lockerului sau bifa de final.
struct BigValue: View {
  let state: OrderState
  let isStale: Bool
  let size: CGFloat
  let alignment: TextAlignment

  var body: some View {
    Group {
      switch state.phase {
      case "kitchen":
        if isStale {
          Text(verbatim: "···")
        } else {
          Text(timerInterval: state.startAt...state.endAt, countsDown: true)
        }
      case "locker":
        Text(verbatim: state.lockerNo.map { String($0) } ?? "–")
      default:
        Image(systemName: "checkmark.circle.fill")
      }
    }
    .font(.system(size: size, weight: .heavy))
    .monospacedDigit()
    .foregroundColor(pink)
    .multilineTextAlignment(alignment)
    .lineLimit(1)
  }
}

/// Bara: se umple până la ora estimată; în locker se golește până expiră cele 60 de minute.
struct OrderProgress: View {
  let state: OrderState

  var body: some View {
    if state.phase == "kitchen" || state.phase == "locker" {
      ProgressView(timerInterval: state.startAt...state.endAt, countsDown: state.phase == "locker") {
        EmptyView()
      } currentValueLabel: {
        EmptyView()
      }
      .progressViewStyle(.linear)
      .tint(pink)
    } else {
      ProgressView(value: 1.0)
        .progressViewStyle(.linear)
        .tint(pink)
    }
  }
}

struct CompactValue: View {
  let state: OrderState
  let isStale: Bool

  var body: some View {
    switch state.phase {
    case "kitchen":
      if isStale {
        Image(systemName: "hourglass")
          .foregroundColor(pink)
      } else {
        Text(timerInterval: state.startAt...state.endAt, countsDown: true)
          .font(.system(size: 14, weight: .bold))
          .monospacedDigit()
          .foregroundColor(pink)
          .multilineTextAlignment(.trailing)
          .frame(width: 46)
      }
    case "locker":
      HStack(spacing: 3) {
        Image(systemName: "lock.fill")
          .font(.system(size: 11, weight: .bold))
        Text(verbatim: state.lockerNo.map { String($0) } ?? "")
          .font(.system(size: 14, weight: .heavy))
          .monospacedDigit()
      }
      .foregroundColor(pink)
    default:
      Image(systemName: "checkmark")
        .foregroundColor(pink)
    }
  }
}

struct MinimalValue: View {
  let state: OrderState

  var body: some View {
    if state.phase == "kitchen" {
      ProgressView(timerInterval: state.startAt...state.endAt, countsDown: false) {
        EmptyView()
      } currentValueLabel: {
        EmptyView()
      }
      .progressViewStyle(.circular)
      .tint(pink)
    } else {
      Image(systemName: state.phase == "locker" ? "lock.fill" : "checkmark")
        .foregroundColor(pink)
    }
  }
}

struct AppIcon: View {
  let size: CGFloat

  var body: some View {
    Image("NibiruIcon")
      .resizable()
      .aspectRatio(contentMode: .fit)
      .frame(width: size, height: size)
      .clipShape(RoundedRectangle(cornerRadius: size * 0.24, style: .continuous))
  }
}
