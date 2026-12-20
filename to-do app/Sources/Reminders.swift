import Foundation
import Combine
import UserNotifications
#if os(iOS)
import UIKit
typealias PlatformAppDelegate = UIApplicationDelegate
#else
import AppKit
typealias PlatformAppDelegate = NSApplicationDelegate
#endif

@MainActor
final class ReminderCoordinator: ObservableObject {
    enum Permission {
        case checking, needsApproval, allowed, quiet, denied
    }

    @Published private(set) var permission: Permission = .checking
    @Published private(set) var requesting = false
    @Published private(set) var schedulingFailed = false
    @Published private(set) var queueIsFull = false
    @Published private(set) var usesRollingSchedule = false

    private let center = UNUserNotificationCenter.current()
    private var latestData = PlannerData()
    private var needsSync = false
    private var syncing = false

    func enable(for data: PlannerData) {
        guard !requesting else { return }
        requesting = true
        synchronize(data)
        Task {
            var requestFailed = false
            do {
                _ = try await center.requestAuthorization(options: [.alert, .sound])
            } catch {
                requestFailed = true
            }
            await refreshPermission()
            if requestFailed, permission == .needsApproval {
                schedulingFailed = true
            }
            requesting = false
            synchronize(latestData)
        }
    }

    func openSettings() {
        #if os(iOS)
        if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
            UIApplication.shared.open(url)
        }
        #else
        let settingsURL = URL(string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension")!
        let workspace = NSWorkspace.shared
        if !workspace.open(settingsURL), let app = workspace.urlForApplication(withBundleIdentifier: "com.apple.systempreferences") {
            workspace.openApplication(at: app, configuration: .init(), completionHandler: nil)
        }
        #endif
    }

    func synchronize(_ data: PlannerData) {
        latestData = data
        needsSync = true
        guard !syncing else { return }
        syncing = true
        Task {
            while needsSync {
                needsSync = false
                await reconcile()
            }
            syncing = false
        }
    }

    private func refreshPermission() async {
        let settings = await center.notificationSettings()
        switch settings.authorizationStatus {
        case .notDetermined:
            permission = .needsApproval
        case .authorized, .ephemeral, .provisional:
            permission = settings.alertSetting == .enabled && settings.alertStyle != .none ? .allowed : .quiet
        case .denied:
            permission = .denied
        @unknown default:
            permission = .denied
        }
    }

    private func reconcile() async {
        await refreshPermission()
        guard permission == .allowed || permission == .quiet else {
            queueIsFull = false
            usesRollingSchedule = false
            return
        }

        let pending = await center.pendingNotificationRequests()
            .filter {
                $0.identifier.hasPrefix(ScheduledReminder.taskPrefix) ||
                $0.identifier.hasPrefix(ScheduledReminder.repeatPrefix)
            }
        let plan = ScheduledReminder.plan(for: latestData, now: .now)
        usesRollingSchedule = plan.rollsForward
        #if os(iOS)
        queueIsFull = plan.requests.count > 64
        let desired = plan.requests.prefix(64)
        #else
        let desired = plan.requests
        #endif
        let desiredIdentifiers = Set(desired.map(\.id))
        let obsolete = pending.filter { !desiredIdentifiers.contains($0.identifier) }.map(\.identifier)
        center.removePendingNotificationRequests(withIdentifiers: obsolete)

        let inactiveIdentifiers = latestData.tasks
            .filter { $0.isCompleted || $0.isSkipped == true }.map { ScheduledReminder.taskID($0.id) }
        center.removeDeliveredNotifications(withIdentifiers: obsolete + inactiveIdentifiers)

        let pendingByID = Dictionary(uniqueKeysWithValues: pending.map { ($0.identifier, $0) })
        var failed = false
        for request in desired {
            if needsSync { return }
            guard request.date > .now else { continue }
            let content = request.content
            if let existing = pendingByID[request.id],
               existing.content.title == content.title, existing.content.body == content.body,
               let existingTrigger = existing.trigger as? UNCalendarNotificationTrigger,
               existingTrigger.repeats == request.repeats,
               existingTrigger.dateComponents == request.components {
                continue
            }

            do {
                try await center.add(UNNotificationRequest(identifier: request.id, content: content, trigger: request.trigger))
            } catch {
                center.removePendingNotificationRequests(withIdentifiers: [request.id])
                failed = true
            }
        }
        schedulingFailed = failed
    }
}

final class NotificationDelegate: NSObject, PlatformAppDelegate, UNUserNotificationCenterDelegate {
    #if os(iOS)
    func application(_ application: UIApplication, willFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }
    #else
    func applicationWillFinishLaunching(_ notification: Notification) {
        UNUserNotificationCenter.current().delegate = self
    }
    #endif

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async
        -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }
}

struct ScheduledReminder {
    static let taskPrefix = "hafta.task."
    static let repeatPrefix = "hafta.repeat."

    let id: String
    let date: Date
    let task: PlannerTask
    let components: DateComponents
    let repeats: Bool

    var content: UNMutableNotificationContent {
        let content = UNMutableNotificationContent()
        content.title = task.title
        if task.reminder == .onTime {
            content.body = "It’s time for this task."
        } else if repeats {
            content.body = task.reminder.label + " your task."
        } else {
            content.body = "Scheduled for \(PlannerDates.time(task.scheduledAt))."
        }
        content.sound = .default
        return content
    }

    var trigger: UNCalendarNotificationTrigger {
        UNCalendarNotificationTrigger(dateMatching: components, repeats: repeats)
    }

    static func taskID(_ id: UUID) -> String { taskPrefix + id.uuidString }

    static func plan(for data: PlannerData, now: Date) -> (requests: [ScheduledReminder], rollsForward: Bool) {
        let overrides = Set(data.tasks.map(\.id))
        let calendars = Dictionary(data.repeatingPlans.map { ($0.seriesID, $0.calendar) },
                                   uniquingKeysWith: { _, latest in latest })
        var requests: [ScheduledReminder] = data.tasks.compactMap { task in
            let calendar = task.origin.flatMap { calendars[$0.seriesID] } ?? PlannerDates.calendar
            guard let date = task.upcomingReminder(after: now, calendar: calendar) else { return nil }
            return single(task, date: date, calendar: calendar)
        }

        let exceptions = Dictionary(grouping: data.tasks.filter { $0.origin?.scheduledAt ?? .distantPast > now }) {
            $0.origin!.seriesID
        }
        var rollsForward = false
        for plan in data.repeatingPlans where plan.template.reminder != .off {
            let calendar = plan.calendar
            let start = max(now, plan.template.scheduledAt)
            let horizon: Date
            switch plan.frequency {
            case .weekly: horizon = calendar.date(byAdding: .day, value: 42, to: start)!
            case .monthly: horizon = calendar.date(byAdding: .month, value: 14, to: start)!
            case .yearly: horizon = calendar.date(byAdding: .year, value: 3, to: start)!
            }

            let occurrences = plan.occurrences(in: now..<horizon)
            let byDay = Dictionary(grouping: occurrences) { task in
                plan.frequency == .weekly ? calendar.component(.weekday, from: task.scheduledAt) : 0
            }
            for (channel, tasks) in byDay {
                let upcoming = tasks.compactMap { task -> ScheduledReminder? in
                    guard !overrides.contains(task.id),
                          let date = task.upcomingReminder(after: now, calendar: calendar) else { return nil }
                    return single(task, date: date, calendar: calendar)
                }
                guard let first = upcoming.first else { continue }

                let overridden = (exceptions[plan.seriesID] ?? []).contains { task in
                    guard let original = task.origin?.scheduledAt,
                          original >= (plan.effectiveFrom ?? calendar.startOfDay(for: plan.template.scheduledAt)) else {
                        return false
                    }
                    return channel == 0 || calendar.component(.weekday, from: original) == channel
                }
                if !overridden, let repeating = makeRepeating(plan, channel: channel, first: first, now: now) {
                    requests.append(repeating)
                } else {
                    rollsForward = true
                    requests.append(contentsOf: upcoming)
                }
            }
        }

        return (requests.sorted { a, b in a.date == b.date ? a.id < b.id : a.date < b.date }, rollsForward)
    }

    private static func single(_ task: PlannerTask, date: Date, calendar: Calendar) -> ScheduledReminder {
        var components = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
        components.timeZone = calendar.timeZone
        return ScheduledReminder(id: taskID(task.id), date: date, task: task, components: components, repeats: false)
    }

    private static func makeRepeating(_ plan: RepeatingPlan, channel: Int, first: ScheduledReminder, now: Date) -> ScheduledReminder? {
        guard plan.endsBefore == nil else { return nil }
        let calendar = plan.calendar
        let anchor = calendar.dateComponents([.month, .day], from: plan.template.scheduledAt)
        var components = calendar.dateComponents([.hour, .minute, .second], from: first.date)
        components.timeZone = calendar.timeZone

        switch plan.frequency {
        case .weekly:
            components.weekday = calendar.component(.weekday, from: first.date)
        case .monthly:
            guard anchor.day! <= 28, calendar.isDate(first.date, equalTo: first.task.scheduledAt, toGranularity: .month) else {
                return nil
            }
            components.day = calendar.component(.day, from: first.date)
        case .yearly:
            guard !(anchor.month == 2 && anchor.day == 29) else { return nil }
            components.month = calendar.component(.month, from: first.date)
            components.day = calendar.component(.day, from: first.date)
        }

        // A repeating trigger must start with the first occurrence currently due.
        guard let next = calendar.nextDate(after: now, matching: components, matchingPolicy: .strict),
              abs(next.timeIntervalSince(first.date)) < 1 else { return nil }
        let id = repeatPrefix + plan.seriesID.uuidString + "." + String(channel)
        return ScheduledReminder(id: id, date: first.date, task: first.task, components: components, repeats: true)
    }
}

