import SwiftUI

struct TaskEditor: View {
    @Environment(\.plannerPalette) private var palette
    enum Frequency: String, CaseIterable, Identifiable {
        case once = "One time"
        case multiple = "Multiple days this week"
        case weekly = "Every week"
        case monthly = "Every month"
        case yearly = "Every year"

        var id: String { rawValue }
        var allowsWeekdays: Bool { self == .multiple || self == .weekly }

        var repeatingFrequency: RepeatFrequency? {
            switch self {
            case .once, .multiple: nil
            case .weekly: .weekly
            case .monthly: .monthly
            case .yearly: .yearly
            }
        }

        init(_ frequency: RepeatFrequency) {
            switch frequency {
            case .weekly: self = .weekly
            case .monthly: self = .monthly
            case .yearly: self = .yearly
            }
        }
    }

    enum Change {
        case tasks([PlannerTask])
        case repeatPlan(RepeatingPlan)
    }

    @FocusState private var titleFocused: Bool
    @State private var task: PlannerTask
    @State private var minutes: String
    @State private var tracking: TaskMeasurement
    @State private var scheduledTime: Bool
    @State private var frequency: Frequency
    @State private var days: Set<PlanDay>

    let week: Date
    let isNew: Bool
    let plan: RepeatingPlan?
    let onSave: (Change) throws -> Void

    init(task: PlannerTask, week: Date, isNew: Bool, frequency: Frequency, plan: RepeatingPlan? = nil,
         onSave: @escaping (Change) throws -> Void) {
        self.task = task
        self.minutes = task.plannedMinutes.map { String($0) } ?? ""
        self.tracking = isNew ? .minutes : task.tracking
        self.scheduledTime = task.isAnytime != true
        self.frequency = frequency
        let sourceCalendar = plan?.calendar ?? PlannerDates.calendar
        self.days = plan.flatMap { $0.days.isEmpty ? nil : $0.days } ??
            [PlannerDates.weekday(task.scheduledAt, calendar: sourceCalendar)]
        self.week = week
        self.isNew = isNew
        self.plan = plan
        self.onSave = onSave
    }

    private var trimmedTitle: String { task.title.trimmingCharacters(in: .whitespacesAndNewlines) }

    private var dates: [Date] {
        let times = frequency == .multiple ?
            PlannerDates.occurrences(inWeekOf: week, days: days, at: task.scheduledAt) : [task.scheduledAt]
        let calendar = plan?.calendar ?? PlannerDates.calendar
        return scheduledTime ? times : times.map { calendar.startOfDay(for: $0) }
    }

    private var canSave: Bool {
        !trimmedTitle.isEmpty && (tracking == .count || TaskDuration.minutes(from: minutes) != nil) && !dates.isEmpty &&
        (!frequency.allowsWeekdays || !days.isEmpty)
    }

    var body: some View {
        EditorSheet(
            title: plan != nil ? "Edit repeating plan" : isNew ? "New task" : "Edit task",
            confirmation: isNew && frequency.repeatingFrequency != nil ? "Save repeating plan" :
                          isNew && dates.count > 1 ? "Add \(dates.count) tasks" : "Save",
            canSubmit: canSave,
            action: save
        ) {
            VStack(alignment: .leading, spacing: 17) {
                VStack(alignment: .leading, spacing: 6) {
                    fieldTitle("Task name")
                    TextField("e.g. Read a book", text: $task.title)
                        .textFieldStyle(.roundedBorder)
                        .accessibilityLabel("Task name")
                        .focused($titleFocused)
                }

                if isNew || plan != nil {
                    VStack(alignment: .leading, spacing: 6) {
                        fieldTitle("Schedule")
                        Picker("Schedule", selection: $frequency) {
                            ForEach(plan == nil ? Frequency.allCases : Frequency.allCases.filter { $0.repeatingFrequency != nil }) { option in
                                Text(option.rawValue).tag(option)
                            }
                        }
                        .pickerStyle(.menu)
                        .labelsHidden()
                        .accessibilityLabel("Schedule")
                    }
                }

                if frequency.allowsWeekdays {
                    daySelector
                }

                VStack(alignment: .leading, spacing: 8) {
                    fieldTitle("Track by")
                    Picker("Track by", selection: $tracking) {
                        ForEach(TaskMeasurement.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .disabled(task.isCompleted)
                    .onChange(of: tracking) { _, value in scheduledTime = value == .minutes }
                }

                if tracking == .minutes {
                    DurationInput(title: "Planned minutes", text: $minutes)
                        .frame(maxWidth: 160, alignment: .leading)
                }

                Toggle("Set a time", isOn: $scheduledTime)

                HStack(alignment: .top, spacing: 16) {
                    if frequency != .multiple {
                        VStack(alignment: .leading, spacing: 7) {
                            let label = frequency == .once ? "Date" : "Start date"
                            fieldTitle(label)
                            DatePicker(label, selection: $task.scheduledAt, displayedComponents: .date)
                                .labelsHidden()
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }

                    if scheduledTime {
                        VStack(alignment: .leading, spacing: 7) {
                            fieldTitle(frequency.allowsWeekdays ? "Time on each day" : "Time")
                            DatePicker("Time", selection: $task.scheduledAt, displayedComponents: .hourAndMinute)
                                .labelsHidden()
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }

                }

                if let repeatHint {
                    Text(repeatHint).font(.caption).foregroundStyle(palette.muted)
                }

                if scheduledTime {
                    reminderPicker
                }

                VStack(alignment: .leading, spacing: 6) {
                    fieldTitle("Notes (optional)")
                    TextField("Details", text: $task.note, axis: .vertical)
                        .textFieldStyle(.roundedBorder)
                        .lineLimit(2...4)
                        .accessibilityLabel("Notes")
                }
            }
        }
        .environment(\.timeZone, plan?.calendar.timeZone ?? .current)
        #if os(macOS)
        .onAppear { titleFocused = isNew }
        #endif
    }

    private var reminderPicker: some View {
        VStack(alignment: .leading, spacing: 6) {
            fieldTitle("Reminder")
            Picker("Reminder", selection: $task.reminder) {
                ForEach(Reminder.allCases, id: \.self) { reminder in
                    Text(reminder.label).tag(reminder)
                }
            }
            .labelsHidden()
            if frequency.repeatingFrequency == nil, !task.isCompleted, dates.contains(where: { date in
                task.reminder.date(for: date).map { $0 <= .now } ?? false
            }) {
                Label(frequency == .once ? "This reminder time has passed." : "Some reminder times have passed.",
                      systemImage: "clock")
                    .font(.caption)
                    .foregroundStyle(palette.muted)
            }
        }
    }

    private var daySelector: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                fieldTitle("Days")
                Spacer()
                if frequency == .multiple {
                    Text(PlannerDates.weekLabel(week))
                        .font(.caption)
                        .foregroundStyle(palette.muted)
                        .multilineTextAlignment(.trailing)
                }
            }
            HStack(spacing: 4) {
                ForEach(PlanDay.allCases) { day in
                    let selected = days.contains(day)
                    Button {
                        if selected { days.remove(day) } else { days.insert(day) }
                    } label: {
                        Text(day.shortName)
                            .font(.caption.weight(.semibold))
                            .frame(maxWidth: .infinity, minHeight: 44)
                            .foregroundStyle(selected ? .white : palette.accentText)
                            .background(selected ? palette.green : palette.paleGreen, in: RoundedRectangle(cornerRadius: 8))
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(day.name)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }

            HStack(spacing: 12) {
                Button("Weekdays") { days = PlanDay.weekdays }
                Button("Every day") { days = Set(PlanDay.allCases) }
            }
            .buttonStyle(PlannerButtonStyle(.outline))
        }
    }

    private var repeatHint: String? {
        let calendar = plan?.calendar ?? PlannerDates.calendar
        let components = calendar.dateComponents([.month, .day], from: task.scheduledAt)
        if frequency == .monthly, let day = components.day, day > 28 {
            return "Uses the last day in shorter months."
        }
        if frequency == .yearly, components.month == 2, components.day == 29 {
            return "Uses 28 Feb in non-leap years."
        }
        return nil
    }

    private func save() throws {
        guard canSave else { return }
        var updated = task
        updated.title = trimmedTitle
        updated.note = updated.note.trimmingCharacters(in: .whitespacesAndNewlines)
        updated.measurement = tracking
        updated.plannedMinutes = tracking == .minutes ? TaskDuration.minutes(from: minutes) : nil
        updated.isAnytime = !scheduledTime
        if !scheduledTime {
            updated.scheduledAt = (plan?.calendar ?? PlannerDates.calendar).startOfDay(for: updated.scheduledAt)
            updated.reminder = .off
        }
        if let frequency = frequency.repeatingFrequency {
            var repeated = plan ?? RepeatingPlan(template: updated, frequency: frequency, days: [])
            repeated.template = updated
            repeated.frequency = frequency
            repeated.days = frequency == .weekly ? days : []
            try onSave(.repeatPlan(repeated))
        } else {
            try onSave(.tasks(updated.occurrences(on: dates)))
        }
    }
}

struct CompletionEditor: View {
    @Environment(\.plannerPalette) private var palette
    let task: PlannerTask
    let onConfirm: (Int?) throws -> Void
    @State private var minutes: String

    init(task: PlannerTask, onConfirm: @escaping (Int?) throws -> Void) {
        self.task = task
        self.onConfirm = onConfirm
        self.minutes = String(task.plannedMinutes ?? 0)
    }

    var body: some View {
        EditorSheet(title: "Complete task?", confirmation: "Confirm completion",
                    canSubmit: task.tracking == .count || TaskDuration.minutes(from: minutes) != nil, action: confirm) {
            VStack(alignment: .leading, spacing: 16) {
                Text(task.title)
                    .font(.headline)
                    .lineLimit(3)
                if task.tracking == .minutes {
                    DurationInput(title: "Actual minutes", text: $minutes)
                        .frame(maxWidth: 180, alignment: .leading)
                }
                Text(task.tracking == .count ? "Adds 1 completion to your weekly stats." :
                        "These minutes will be added to your weekly stats.")
                    .font(.subheadline)
                    .foregroundStyle(palette.muted)
            }
        }
    }

    private func confirm() throws {
        try onConfirm(task.tracking == .minutes ? TaskDuration.minutes(from: minutes) : nil)
    }
}

private struct EditorSheet<Fields: View>: View {
    @Environment(\.plannerPalette) private var palette
    let title: String
    let confirmation: String
    let canSubmit: Bool
    let action: () throws -> Void
    @ViewBuilder let fields: Fields
    @Environment(\.dismiss) private var dismiss
    @State private var failed = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title)
                .font(.system(.title, design: .serif, weight: .semibold))
                .accessibilityAddTraits(.isHeader)
                .padding(.bottom, 18)

            #if os(iOS)
            ScrollView {
                fields.frame(maxWidth: .infinity, alignment: .leading)
            }
            .scrollDismissesKeyboard(.interactively)
            #else
            ViewThatFits(in: .vertical) {
                fields.fixedSize(horizontal: false, vertical: true)
                ScrollView { fields }
            }
            .frame(maxHeight: 527)
            #endif

            Divider().padding(.vertical, 14)

            if failed {
                Text("Couldn’t save. Please try again.")
                    .font(.footnote)
                    .foregroundStyle(.red)
                    .padding(.bottom, 8)
            }

            HStack {
                Spacer()
                Button("Cancel") { dismiss() }
                    .buttonStyle(PlannerButtonStyle(.outline))
                    .keyboardShortcut(.cancelAction)
                Button(confirmation) {
                    do {
                        try action()
                        dismiss()
                    } catch {
                        failed = true
                    }
                }
                .buttonStyle(PlannerButtonStyle(.primary))
                .keyboardShortcut(.defaultAction)
                .disabled(!canSubmit)
            }
        }
        .padding(21)
        #if os(macOS)
        .frame(width: 470)
        #else
        .presentationDragIndicator(.visible)
        #endif
        .foregroundStyle(palette.ink)
        .background(palette.background)
    }
}

private struct DurationInput: View {
    let title: String
    @Binding var text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            fieldTitle(title)
            TextField("0", text: $text)
                .textFieldStyle(.roundedBorder)
                #if os(iOS)
                .keyboardType(.numberPad)
                #endif
                .accessibilityLabel(title)
            if TaskDuration.minutes(from: text) == nil {
                Text("Enter 0–1,440 minutes.")
                    .font(.caption)
                    .foregroundStyle(.red)
            }
        }
    }
}

private func fieldTitle(_ title: String) -> some View {
    Text(title).font(.subheadline.weight(.semibold))
}

