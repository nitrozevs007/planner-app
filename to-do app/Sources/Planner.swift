import Foundation
import Combine

enum PlanDay: Int, CaseIterable, Identifiable, Codable {
    case monday, tuesday, wednesday, thursday, friday, saturday, sunday

    var id: Int { rawValue }
    var name: String {
        ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][rawValue]
    }
    var shortName: String { String(name.prefix(3)) }

    static let weekdays: Set<Self> = [.monday, .tuesday, .wednesday, .thursday, .friday]
}

enum PlannerDates {
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.firstWeekday = 2
        calendar.minimumDaysInFirstWeek = 4
        return calendar
    }

    static let locale = Locale(identifier: "en_GB")

    static func weekStart(for date: Date) -> Date {
        calendar.dateInterval(of: .weekOfYear, for: date)!.start
    }

    static func addingDays(_ days: Int, to date: Date) -> Date {
        calendar.date(byAdding: .day, value: days, to: date)!
    }

    static func sameDay(_ first: Date, _ second: Date) -> Bool {
        calendar.isDate(first, inSameDayAs: second)
    }

    static func day(_ date: Date) -> Int {
        calendar.component(.day, from: date)
    }

    static func weekday(_ date: Date, calendar: Calendar = PlannerDates.calendar) -> PlanDay {
        let sundayBased = calendar.component(.weekday, from: date)
        return PlanDay(rawValue: (sundayBased + 5) % 7)!
    }

    static func dateLabel(_ date: Date) -> String {
        date.formatted(.dateTime.day().month(.abbreviated).locale(locale))
    }

    static func weekLabel(_ start: Date) -> String {
        let end = addingDays(6, to: start)
        let year = calendar.component(.year, from: end)
        if calendar.component(.year, from: start) != year {
            return "\(dateLabel(start)) \(calendar.component(.year, from: start)) – \(dateLabel(end)) \(year)"
        }
        if calendar.component(.month, from: start) != calendar.component(.month, from: end) {
            return "\(dateLabel(start)) – \(dateLabel(end)) \(year)"
        }
        return "\(day(start))–\(dateLabel(end)) \(year)"
    }

    static func time(_ date: Date) -> String {
        let components = calendar.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", components.hour!, components.minute!)
    }

    static func defaultTime(on day: Date, now: Date = .now) -> Date {
        if sameDay(day, now) {
            let nextHour = calendar.dateInterval(of: .hour, for: now)!.end
            if sameDay(nextHour, day) {
                return nextHour
            }
            return calendar.date(bySettingHour: 23, minute: 59, second: 0, of: day)!
        }
        return calendar.date(bySettingHour: 9, minute: 0, second: 0, of: day)!
    }

    static func occurrences(inWeekOf week: Date, days: Set<PlanDay>, at time: Date) -> [Date] {
        let calendar = calendar
        let start = weekStart(for: week)
        let clock = calendar.dateComponents([.hour, .minute], from: time)
        return PlanDay.allCases.filter { days.contains($0) }.compactMap { weekday in
            let day = addingDays(weekday.rawValue, to: start)
            let occurrence = calendar.date(bySettingHour: clock.hour!, minute: clock.minute!, second: 0, of: day)
            return occurrence.flatMap { calendar.isDate($0, inSameDayAs: day) ? $0 : nil }
        }
    }
}

enum Reminder: Int, Codable, CaseIterable {
    case off = -1
    case onTime = 0
    case fiveMinutes = 5
    case fifteenMinutes = 15
    case halfHour = 30
    case oneHour = 60
    case oneDay = 1_440

    var label: String {
        switch self {
        case .off: "No reminder"
        case .onTime: "At task time"
        case .fiveMinutes: "5 minutes before"
        case .fifteenMinutes: "15 minutes before"
        case .halfHour: "30 minutes before"
        case .oneHour: "1 hour before"
        case .oneDay: "1 day before"
        }
    }

    func date(for scheduledAt: Date, calendar: Calendar = PlannerDates.calendar) -> Date? {
        switch self {
        case .off:
            nil
        case .oneDay:
            calendar.date(byAdding: .day, value: -1, to: scheduledAt)
        default:
            scheduledAt.addingTimeInterval(-Double(rawValue) * 60)
        }
    }
}

enum TaskMeasurement: String, Codable, CaseIterable, Hashable {
    case minutes = "Minutes"
    case count = "Count"
}

struct PlannerTask: Identifiable, Codable, Equatable {
    var id = UUID()
    var title: String
    var note = ""
    var scheduledAt: Date
    var reminder: Reminder = .onTime
    var isCompleted = false
    var plannedMinutes: Int?
    var completedAt: Date?
    var completedMinutes: Int?
    var origin: OccurrenceOrigin?
    var isSkipped: Bool?
    var measurement: TaskMeasurement?
    var isAnytime: Bool?

    var tracking: TaskMeasurement {
        measurement ?? (max(plannedMinutes ?? 0, completedMinutes ?? 0) > 0 ? .minutes : .count)
    }

    func upcomingReminder(after now: Date, calendar: Calendar = PlannerDates.calendar) -> Date? {
        guard !isCompleted, isSkipped != true, isAnytime != true,
              let date = reminder.date(for: scheduledAt, calendar: calendar),
              date > now else { return nil }
        return date
    }

    func occurrences(on dates: [Date]) -> [Self] {
        dates.enumerated().map { index, date in
            var occurrence = self
            if index > 0 {
                occurrence.id = UUID()
            }
            occurrence.scheduledAt = date
            return occurrence
        }
    }
}

enum TaskDuration {
    static let allowed = 0...1_440

    static func minutes(from text: String) -> Int? {
        let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.isEmpty { return 0 }
        guard let minutes = Int(text), allowed.contains(minutes) else { return nil }
        return minutes
    }
}

struct ActivityTotal {
    var minutes = 0
    var count = 0

    mutating func add(minutes: Int) {
        self.minutes += minutes
        count += 1
    }
}

struct ActivityComparison: Identifiable {
    let id: String
    let title: String
    let measurement: TaskMeasurement
    var current = 0
    var previous = 0
}

struct WeeklyStatistics {
    let current: ActivityTotal
    let previous: ActivityTotal
    let activities: [ActivityComparison]

    init(tasks: [PlannerTask], week: Date) {
        let start = PlannerDates.weekStart(for: week)
        let previousStart = PlannerDates.addingDays(-7, to: start)
        let end = PlannerDates.addingDays(7, to: start)
        var current = ActivityTotal()
        var previous = ActivityTotal()
        var byTitle: [String: ActivityComparison] = [:]

        for task in tasks where task.isCompleted && task.isSkipped != true {
            let completion = task.completedAt ?? task.scheduledAt
            guard completion >= previousStart, completion < end else { continue }
            let title = task.title.trimmingCharacters(in: .whitespacesAndNewlines)
            let measurement = task.tracking
            let key = measurement.rawValue + "/" + title.lowercased(with: PlannerDates.locale)
            let minutes = measurement == .minutes ? task.completedMinutes ?? task.plannedMinutes ?? 0 : 0
            let amount = measurement == .minutes ? minutes : 1
            var activity = byTitle[key] ?? ActivityComparison(id: key, title: title, measurement: measurement)
            if completion >= start {
                current.add(minutes: minutes)
                activity.current += amount
            } else {
                previous.add(minutes: minutes)
                activity.previous += amount
            }
            byTitle[key] = activity
        }

        self.current = current
        self.previous = previous
        activities = byTitle.values.sorted {
            if $0.measurement != $1.measurement { return $0.measurement == .minutes }
            let first = $0.current + $0.previous
            let second = $1.current + $1.previous
            if first != second { return first > second }
            return $0.title.localizedStandardCompare($1.title) == .orderedAscending
        }
    }
}

@MainActor
final class PlannerStore: ObservableObject {
    enum ValidationError: Error { case invalidDuration }
    @Published private(set) var data = PlannerData()
    let failedToLoad: Bool
    private let fileURL: URL

    var tasks: [PlannerTask] { data.tasks }
    var activeRepeatingPlans: [RepeatingPlan] { data.repeatingPlans.filter { $0.endsBefore == nil } }

    init(fileURL: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Hafta", isDirectory: true)
        .appendingPathComponent("tasks.json")
    ) {
        self.fileURL = fileURL
        do {
            let saved = try Data(contentsOf: fileURL)
            let decoder = JSONDecoder()
            if let current = try? decoder.decode(PlannerData.self, from: saved) {
                data = current
            } else {
                data = try PlannerData(tasks: decoder.decode([PlannerTask].self, from: saved))
            }
            failedToLoad = false
        } catch let error as CocoaError where error.code == .fileReadNoSuchFile {
            failedToLoad = false
        } catch {
            failedToLoad = true
        }
    }

    func save(_ changes: [PlannerTask]) throws {
        var updated = data
        for task in changes {
            if let index = updated.tasks.firstIndex(where: { $0.id == task.id }) {
                updated.tasks[index] = task
            } else {
                updated.tasks.append(task)
            }
        }
        try persist(updated)
    }

    func complete(_ occurrence: PlannerTask, minutes: Int?, at date: Date = .now) throws {
        let time = occurrence.scheduledAt
        let current = tasks.first { $0.id == occurrence.id } ??
            data.tasks(in: time..<time.addingTimeInterval(1)).first { $0.id == occurrence.id }
        guard var task = current, !task.isCompleted, task.isSkipped != true else { return }
        if task.tracking == .minutes {
            guard let minutes, TaskDuration.allowed.contains(minutes) else { throw ValidationError.invalidDuration }
        }
        task.measurement = task.tracking
        task.isCompleted = true
        task.completedAt = date
        task.completedMinutes = task.tracking == .minutes ? minutes : nil
        try save([task])
    }

    func reopen(_ id: UUID) throws {
        guard var task = tasks.first(where: { $0.id == id }), task.isCompleted else { return }
        task.isCompleted = false
        task.completedAt = nil
        task.completedMinutes = nil
        try save([task])
    }

    func remove(_ task: PlannerTask) throws {
        if task.origin != nil {
            var skipped = task
            skipped.isSkipped = true
            skipped.isCompleted = false
            skipped.completedAt = nil
            skipped.completedMinutes = nil
            try save([skipped])
        } else {
            var updated = data
            updated.tasks.removeAll { $0.id == task.id }
            try persist(updated)
        }
    }

    func save(_ plan: RepeatingPlan, at date: Date = .now) throws {
        var updated = data
        var next = plan
        if let index = updated.repeatingPlans.firstIndex(where: { $0.id == plan.id }) {
            guard updated.repeatingPlans[index].endsBefore == nil else { return }
            let effective = plan.calendar.startOfDay(for: date)
            updated.repeatingPlans[index].endsBefore = effective
            next.id = UUID()
            next.effectiveFrom = effective
        }
        updated.repeatingPlans.append(next)
        try persist(updated)
    }

    func end(_ plan: RepeatingPlan, at date: Date = .now) throws {
        var updated = data
        guard let index = updated.repeatingPlans.firstIndex(where: { $0.id == plan.id && $0.endsBefore == nil }) else { return }
        let cutoff = date
        updated.repeatingPlans[index].endsBefore = cutoff
        updated.tasks.removeAll {
            guard let origin = $0.origin else { return false }
            return origin.seriesID == plan.seriesID && origin.scheduledAt >= cutoff && !$0.isCompleted
        }
        try persist(updated)
    }

    private func persist(_ updated: PlannerData) throws {
        guard !failedToLoad else { throw CocoaError(.fileReadCorruptFile) }
        try FileManager.default.createDirectory(at: fileURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(updated).write(to: fileURL, options: .atomic)
        data = updated
    }
}
