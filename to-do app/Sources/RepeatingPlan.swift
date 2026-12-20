import CryptoKit
import Foundation

enum RepeatFrequency: String, Codable, CaseIterable {
    case weekly, monthly, yearly

    var label: String {
        switch self {
        case .weekly: "Every week"
        case .monthly: "Every month"
        case .yearly: "Every year"
        }
    }
}

struct OccurrenceOrigin: Codable, Equatable {
    let seriesID: UUID
    let scheduledAt: Date
}

struct RepeatingPlan: Identifiable, Codable, Equatable {
    var id = UUID()
    var seriesID = UUID()
    var template: PlannerTask
    var frequency: RepeatFrequency
    var days: Set<PlanDay>
    var timeZoneID = TimeZone.current.identifier
    var effectiveFrom: Date?
    var endsBefore: Date?

    var calendar: Calendar {
        var calendar = PlannerDates.calendar
        calendar.timeZone = TimeZone(identifier: timeZoneID) ?? .current
        return calendar
    }

    var subtitle: String {
        switch frequency {
        case .weekly:
            return PlanDay.allCases.filter { days.contains($0) }.map(\.shortName).joined(separator: ", ")
        case .monthly:
            return "Day \(calendar.component(.day, from: template.scheduledAt)) of each month"
        case .yearly:
            var format = Date.FormatStyle.dateTime.day().month(.wide).locale(PlannerDates.locale)
            format.timeZone = calendar.timeZone
            return template.scheduledAt.formatted(format)
        }
    }

    func occurrences(in range: Range<Date>) -> [PlannerTask] {
        let calendar = calendar
        let anchor = calendar.dateComponents([.month, .day, .hour, .minute], from: template.scheduledAt)
        let start = max(range.lowerBound, effectiveFrom ?? calendar.startOfDay(for: template.scheduledAt),
                        calendar.startOfDay(for: template.scheduledAt))
        let end = min(range.upperBound, endsBefore ?? .distantFuture)
        guard start < end else { return [] }

        let unit: Calendar.Component
        switch frequency {
        case .weekly: unit = .day
        case .monthly: unit = .month
        case .yearly: unit = .year
        }

        guard var period = calendar.dateInterval(of: unit, for: start)?.start else { return [] }
        var tasks: [PlannerTask] = []
        while period < end {
            let day: Date?
            switch frequency {
            case .weekly:
                day = days.contains(PlannerDates.weekday(period, calendar: calendar)) ? period : nil
            case .monthly:
                day = dayOfMonth(anchor.day!, monthStart: period, calendar: calendar)
            case .yearly:
                let month = calendar.date(byAdding: .month, value: anchor.month! - 1, to: period)
                day = month.flatMap { dayOfMonth(anchor.day!, monthStart: $0, calendar: calendar) }
            }

            if let day,
               let scheduled = calendar.date(bySettingHour: anchor.hour!, minute: anchor.minute!, second: 0, of: day),
               calendar.isDate(scheduled, inSameDayAs: day), scheduled >= start, scheduled < end {
                var task = template
                task.id = occurrenceID(on: day, calendar: calendar)
                task.origin = OccurrenceOrigin(seriesID: seriesID, scheduledAt: scheduled)
                task.scheduledAt = scheduled
                tasks.append(task)
            }

            guard let next = calendar.date(byAdding: unit, value: 1, to: period), next > period else { break }
            period = next
        }
        return tasks
    }

    private func dayOfMonth(_ day: Int, monthStart: Date, calendar: Calendar) -> Date? {
        guard let days = calendar.range(of: .day, in: .month, for: monthStart) else { return nil }
        return calendar.date(byAdding: .day, value: min(day, days.count) - 1, to: monthStart)
    }

    private func occurrenceID(on date: Date, calendar: Calendar) -> UUID {
        let day = calendar.dateComponents([.year, .month, .day], from: date)
        let key = "\(seriesID.uuidString)/\(day.year!)/\(day.month!)/\(day.day!)"
        let hash = Array(SHA256.hash(data: Data(key.utf8)))
        return UUID(uuid: (hash[0], hash[1], hash[2], hash[3], hash[4], hash[5], hash[6], hash[7],
                           hash[8], hash[9], hash[10], hash[11], hash[12], hash[13], hash[14], hash[15]))
    }
}

struct PlannerData: Codable {
    var tasks: [PlannerTask] = []
    var repeatingPlans: [RepeatingPlan] = []

    func tasks(in range: Range<Date>) -> [PlannerTask] {
        let savedIDs = Set(tasks.map(\.id))
        let saved = tasks.filter { $0.isSkipped != true && range.contains($0.scheduledAt) }
        let repeats = repeatingPlans.flatMap { plan in plan.occurrences(in: range) }
            .filter { !savedIDs.contains($0.id) }
        return saved + repeats
    }
}

