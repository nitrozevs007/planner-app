import SwiftUI

struct WeeklyStatisticsView: View {
    @Environment(\.plannerPalette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let stats: WeeklyStatistics
    let isCurrentWeek: Bool

    private var currentLabel: String { isCurrentWeek ? "This week" : "Selected week" }
    private var previousLabel: String { isCurrentWeek ? "Last week" : "Previous week" }

    var body: some View {
        VStack(alignment: .leading, spacing: 17) {
            HStack(alignment: .top, spacing: 8) {
                summary(currentLabel, total: stats.current, highlight: true)
                summary(previousLabel, total: stats.previous, highlight: false)
            }

            if stats.activities.isEmpty {
                EmptyCard(symbol: "chart.bar", title: "No completed tasks yet",
                          message: "Confirm a task to see its minutes or completion count here.")
                    .transition(reduceMotion ? .identity : .opacity)
            } else {
                Text("By activity")
                    .font(.system(.title2, design: .serif, weight: .semibold))
                    .accessibilityAddTraits(.isHeader)

                VStack(spacing: 0) {
                    ForEach(stats.activities) { activity in
                        VStack(spacing: 0) {
                            activityRow(activity)
                            if activity.id != stats.activities.last?.id {
                                Divider().overlay(palette.border).padding(.horizontal, 14)
                            }
                        }
                        .transition(reduceMotion ? .identity : .opacity)
                    }
                }
                .modifier(PaperCard())
            }
        }
    }

    private func summary(_ title: String, total: ActivityTotal, highlight: Bool) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .contentTransition(.opacity)
            Text("\(total.minutes) min")
                .font(.system(.title2, design: .rounded, weight: .semibold))
                .monospacedDigit()
                .contentTransition(.numericText(value: Double(total.minutes)))
            Text("\(total.count) \(total.count == 1 ? "task" : "tasks") completed")
                .font(.caption)
                .contentTransition(.numericText(value: Double(total.count)))
                .foregroundStyle(highlight ? palette.lightText : palette.muted)
        }
        .padding(13)
        .frame(maxWidth: .infinity, alignment: .leading)
        .foregroundStyle(highlight ? .white : palette.ink)
        .background(highlight ? palette.green : palette.paleGreen, in: RoundedRectangle(cornerRadius: 14))
        .accessibilityElement(children: .combine)
    }

    private func activityRow(_ activity: ActivityComparison) -> some View {
        let scale = max(activity.current, activity.previous, 1)
        return VStack(alignment: .leading, spacing: 9) {
            Text(activity.title).font(.headline)
            activityBar(currentLabel, amount: activity.current, units: activity.measurement, scale: scale, highlight: true)
            activityBar(previousLabel, amount: activity.previous, units: activity.measurement, scale: scale, highlight: false)
        }
        .padding(14)
    }

    private func activityBar(_ label: String, amount: Int, units: TaskMeasurement, scale: Int, highlight: Bool) -> some View {
        let unit = units == .minutes ? "min" : amount == 1 ? "time" : "times"
        return VStack(spacing: 4) {
            HStack {
                Text(label).foregroundStyle(palette.muted)
                Spacer()
                Text("\(amount) \(unit)")
                    .fontWeight(.semibold)
                    .monospacedDigit()
                    .contentTransition(.numericText(value: Double(amount)))
            }
            .font(.caption)

            GeometryReader { geometry in
                Capsule().fill(palette.background)
                    .overlay(alignment: .leading) {
                        Capsule().fill(highlight ? palette.accentText : palette.lime)
                            .frame(width: geometry.size.width * Double(amount) / Double(scale))
                    }
            }
            .frame(height: 5)
            .accessibilityHidden(true)
        }
        .accessibilityElement(children: .combine)
    }
}

