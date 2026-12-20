import SwiftUI

private enum PlannerPage: String, CaseIterable, Identifiable {
    case plan = "Plan"
    case calendar = "Calendar"
    case stats = "Stats"

    var id: String { rawValue }
    var icon: String {
        switch self {
        case .plan: "checklist"
        case .calendar: "calendar"
        case .stats: "chart.bar.xaxis"
        }
    }
}

private enum PlannerSheet: Identifiable {
    case task(PlannerTask, week: Date, isNew: Bool, frequency: TaskEditor.Frequency)
    case completion(PlannerTask)
    case profile
    case repeatingPlans
    case editRepeatingPlan(RepeatingPlan)
    case chooseDate

    var id: String {
        switch self {
        case let .task(task, _, _, _): "task-\(task.id)"
        case let .completion(task): "completion-\(task.id)"
        case .profile: "profile"
        case .repeatingPlans: "repeating-plans"
        case let .editRepeatingPlan(plan): "repeat-\(plan.id)"
        case .chooseDate: "choose-date"
        }
    }
}

struct PlannerView: View {
    @Environment(\.plannerPalette) private var palette
    @ObservedObject var store: PlannerStore
    @ObservedObject var reminders: ReminderCoordinator
    @ObservedObject var personalization: Personalization
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Namespace private var tabHighlight
    @State private var page: PlannerPage = .plan
    @State private var today = Date.now
    @State private var selectedDate = Date.now
    @State private var calendarDate = Date.now
    @State private var planDirection: CGFloat = 0
    @State private var calendarDirection: CGFloat = 0
    @State private var statsDate = Date.now
    @State private var showWeek = false
    @State private var sheet: PlannerSheet?
    @State private var deletion: PlannerTask?
    @State private var showSaveError = false

    private var weekStart: Date { PlannerDates.weekStart(for: selectedDate) }
    private var currentWeek: Date { PlannerDates.weekStart(for: today) }

    private var weekTasks: [PlannerTask] {
        let end = PlannerDates.addingDays(7, to: weekStart)
        return store.data.tasks(in: weekStart..<end)
    }

    var body: some View {
        GeometryReader { geometry in
            if geometry.size.width < 740 {
                slidingPages
                    .safeAreaInset(edge: .bottom, spacing: 0) {
                        mobileNavigation
                    }
            } else {
                HStack(spacing: 0) {
                    sidebar
                    ZStack {
                        pageScrollView(page, compact: false)
                            .id(page)
                            .transition(reduceMotion ? .identity : .opacity.combined(with: .offset(y: 7)))
                    }
                }
            }
        }
        .foregroundStyle(palette.ink)
        .background(palette.background.ignoresSafeArea())
        .task { synchronizeReminders() }
        .onChange(of: scenePhase) {
            if scenePhase == .active {
                updateToday()
                synchronizeReminders()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .NSCalendarDayChanged)) { _ in
            updateToday()
            synchronizeReminders()
        }
        .sheet(item: $sheet) { sheet in
            switch sheet {
            case let .task(task, week, isNew, frequency):
                TaskEditor(task: task, week: week, isNew: isNew, frequency: frequency, onSave: save)
            case let .completion(task):
                CompletionEditor(task: task) { minutes in
                    try withAnimation(motion) { try store.complete(task, minutes: minutes) }
                    synchronizeReminders()
                }
                #if os(iOS)
                .presentationDetents([.medium, .large])
                #endif
            case .profile:
                ProfileSettingsView(personalization: personalization) {
                    ReminderSettings(reminders: reminders, dark: false, enabled: !store.failedToLoad,
                                     onEnable: { reminders.enable(for: store.data) }, onRetry: synchronizeReminders)
                }
                #if os(iOS)
                .presentationDragIndicator(.visible)
                #endif
            case .repeatingPlans:
                RepeatingPlansView(store: store) { plan in
                    self.sheet = .editRepeatingPlan(plan)
                } onEnd: { plan in
                    try withAnimation(motion) { try store.end(plan) }
                    synchronizeReminders()
                }
            case let .editRepeatingPlan(plan):
                TaskEditor(task: plan.template, week: PlannerDates.weekStart(for: plan.template.scheduledAt),
                           isNew: false, frequency: .init(plan.frequency), plan: plan, onSave: save)
            case .chooseDate:
                CalendarDatePicker(date: calendarDate, onSelect: selectCalendarDate)
            }
        }
        .alert("Delete task?", isPresented: Binding(
            get: { deletion != nil },
            set: { if !$0 { deletion = nil } }
        ), presenting: deletion) { task in
            Button("Delete", role: .destructive) { performChange { try store.remove(task) } }
            Button("Cancel", role: .cancel) {}
        } message: { task in
            Text(task.origin == nil ? task.title : "Remove this occurrence of \(task.title). The repeating plan will continue.")
        }
        .alert("Couldn’t save the change", isPresented: $showSaveError) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Please try again.")
        }
    }

    private var slidingPages: some View {
        GeometryReader { viewport in
            let pages = PlannerPage.allCases
            let index = pages.firstIndex(of: page) ?? 0

            HStack(spacing: 0) {
                ForEach(pages) { destination in
                    pageScrollView(destination, compact: true)
                        .frame(width: viewport.size.width, height: viewport.size.height)
                        .accessibilityHidden(destination != page)
                        .allowsHitTesting(destination == page)
                }
            }
            .offset(x: -viewport.size.width * CGFloat(index))
            .frame(width: viewport.size.width, height: viewport.size.height, alignment: .leading)
            .clipped()
        }
    }

    private func pageScrollView(_ destination: PlannerPage, compact: Bool) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if store.failedToLoad {
                    EmptyCard(symbol: "exclamationmark.triangle", title: "Couldn’t open your plan",
                              message: "Close Hafta and open it again to retry.")
                } else {
                    switch destination {
                    case .plan: plan(compact: compact)
                    case .calendar: monthCalendar(compact: compact)
                    case .stats: statistics(compact: compact)
                    }
                }
            }
            .frame(maxWidth: 900)
            .padding(.horizontal, compact ? 16 : 30)
            .padding(.vertical, compact ? 16 : 26)
            .frame(maxWidth: .infinity)
        }
    }

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 22) {
            HStack(spacing: 11) {
                Image(systemName: "calendar")
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(palette.forest)
                    .frame(width: 39, height: 39)
                    .background(palette.lime, in: RoundedRectangle(cornerRadius: 12))
                    .accessibilityHidden(true)
                Text("Hafta")
                    .font(.system(size: 31, weight: .semibold, design: .serif))
                    .foregroundStyle(.white)
            }
            VStack(spacing: 5) {
                ForEach(PlannerPage.allCases) { destination in
                    Button {
                        withAnimation(motion) { page = destination }
                    } label: {
                        Label(destination.rawValue, systemImage: destination.icon)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(page == destination ? palette.lime : palette.lightText)
                            .frame(maxWidth: .infinity, minHeight: 42, alignment: .leading)
                            .padding(.horizontal, 10)
                            .background(page == destination ? .white.opacity(0.11) : .clear,
                                        in: RoundedRectangle(cornerRadius: 9))
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(page == destination ? .isSelected : [])
                }
            }
            Spacer(minLength: 0)
            ReminderSettings(reminders: reminders, dark: true, enabled: !store.failedToLoad,
                             onEnable: { reminders.enable(for: store.data) }, onRetry: synchronizeReminders)
        }
        .padding(20)
        .frame(width: 206)
        .frame(maxHeight: .infinity, alignment: .topLeading)
        .background(palette.forest)
    }

    private var mobileNavigation: some View {
        HStack(spacing: 6) {
            ForEach(PlannerPage.allCases) { destination in
                let selected = page == destination
                Button {
                    guard !selected else { return }
                    withAnimation(reduceMotion ? nil : PlannerMotion.tab) {
                        page = destination
                    }
                } label: {
                    tabLabel(destination, selected: selected)
                        .frame(maxWidth: .infinity, minHeight: 46)
                        .background {
                            if selected {
                                Capsule()
                                    .fill(palette.paleGreen)
                                    .matchedGeometryEffect(id: "selectedTab", in: tabHighlight)
                                    .transition(.identity)
                            }
                        }
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(destination.rawValue)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
        .background(palette.paper)
        .overlay(alignment: .top) { Rectangle().fill(palette.border).frame(height: 1) }
    }

    private func tabLabel(_ destination: PlannerPage, selected: Bool) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 7) {
                Image(systemName: destination.icon)
                    .font(.body.weight(.semibold))
                if selected {
                    Text(destination.rawValue)
                        .font(.subheadline.weight(.semibold))
                        .transition(reduceMotion ? .identity : .opacity.combined(with: .offset(x: 5)))
                }
            }
            .fixedSize()
            .padding(.horizontal, 8)

            Image(systemName: destination.icon)
                .font(.body.weight(.semibold))
        }
        .foregroundStyle(selected ? palette.accentText : palette.muted)
    }

    @ViewBuilder
    private func plan(compact: Bool) -> some View {
        let weekTasks = weekTasks
        let completedCount = weekTasks.filter(\.isCompleted).count
        HStack(alignment: .center, spacing: 5) {
            pageTitle("Weekly plan", compact: compact)
            Spacer(minLength: 4)
            Button {
                addTask(frequency: showWeek ? .multiple : .once)
            } label: {
                Label(compact ? "Add" : "Add task", systemImage: "plus")
            }
            .buttonStyle(PlannerButtonStyle(.primary))
            .keyboardShortcut(page == .plan ? KeyboardShortcut("n") : nil)
            .accessibilityLabel("Add task")
            profileButton(compact: compact)
        }

        VStack(alignment: .leading, spacing: 10) {
            WeekBar(start: weekStart) { offset in
                selectPlanDate(PlannerDates.addingDays(offset * 7, to: selectedDate), overview: showWeek)
            }
            HStack(spacing: 8) {
                Button("Today") {
                    selectPlanDate(.now, overview: false)
                }
                .buttonStyle(PlannerButtonStyle(.outline))
                Spacer(minLength: 0)
                Button {
                    selectPlanDate(PlannerDates.addingDays(7, to: currentWeek), overview: true)
                } label: {
                    Label("Plan next week", systemImage: "calendar.badge.plus")
                }
                .buttonStyle(PlannerButtonStyle(.outline))
            }

            HStack(spacing: compact ? 4 : 9) {
                ForEach(PlanDay.allCases) { weekday in
                    let day = PlannerDates.addingDays(weekday.rawValue, to: weekStart)
                    let tasks = weekTasks.filter { PlannerDates.sameDay($0.scheduledAt, day) }
                    DayTile(date: day, today: PlannerDates.sameDay(day, today),
                            selected: !showWeek && PlannerDates.sameDay(day, selectedDate),
                            count: tasks.count, allDone: tasks.allSatisfy(\.isCompleted)) {
                        selectPlanDate(day, overview: false)
                    }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Days of the week")

            HStack(spacing: 12) {
                Text("\(completedCount) of \(weekTasks.count) tasks complete")
                    .font(.caption.weight(.medium))
                    .contentTransition(reduceMotion ? .identity : .numericText())
                    .foregroundStyle(palette.muted)
                ProgressView(value: Double(completedCount), total: Double(max(weekTasks.count, 1)))
                    .tint(palette.accentText)
                    .accessibilityHidden(true)
            }
            .padding(.top, 2)
        }

        HStack {
            VStack(alignment: .leading, spacing: 3) {
                Text(showWeek ? "All week" : PlannerDates.weekday(selectedDate).name)
                    .font(.system(.title2, design: .serif, weight: .semibold))
                    .contentTransition(.opacity)
                    .accessibilityAddTraits(.isHeader)
                if !showWeek {
                    Text(PlannerDates.dateLabel(selectedDate))
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .contentTransition(.opacity)
                }
            }
            Spacer()
            Button(showWeek ? "Day view" : "All week") { selectPlanDate(selectedDate, overview: !showWeek) }
                .buttonStyle(PlannerButtonStyle(.outline))
        }
        agenda(date: showWeek ? weekStart : selectedDate, overview: showWeek, direction: planDirection) {
            schedule(weekTasks)
        }
    }

    @ViewBuilder
    private func schedule(_ weekTasks: [PlannerTask]) -> some View {
        if showWeek {
            if weekTasks.isEmpty {
                EmptyCard(symbol: "calendar.badge.plus", title: "Your week is open",
                          message: "Add a task once or schedule it on multiple days.")
            } else {
                ForEach(PlanDay.allCases) { weekday in
                    let date = PlannerDates.addingDays(weekday.rawValue, to: weekStart)
                    let tasks = tasks(on: date, from: weekTasks)
                    if !tasks.isEmpty {
                        VStack(alignment: .leading, spacing: 7) {
                            Text("\(weekday.name) · \(PlannerDates.dateLabel(date))")
                                .font(.subheadline.weight(.semibold))
                                .accessibilityAddTraits(.isHeader)
                            taskList(tasks)
                        }
                    }
                }
            }
        } else {
            let tasks = tasks(on: selectedDate, from: weekTasks)
            if tasks.isEmpty {
                EmptyCard(symbol: "calendar.badge.plus", title: "Nothing planned for this day",
                          message: "Add a task to get started.")
            } else {
                taskList(tasks)
            }
        }
    }

    @ViewBuilder
    private func monthCalendar(compact: Bool) -> some View {
        let month = PlannerDates.calendar.dateInterval(of: .month, for: calendarDate)!
        let monthTasks = store.data.tasks(in: month.start..<month.end)
        HStack {
            pageTitle("Calendar", compact: compact)
            Spacer()
            Button {
                addTask(frequency: .once)
            } label: {
                Label(compact ? "Add" : "Add task", systemImage: "plus")
            }
            .buttonStyle(PlannerButtonStyle(.primary))
            .keyboardShortcut(page == .calendar ? KeyboardShortcut("n") : nil)
            .accessibilityLabel("Add task")
            profileButton(compact: compact)
        }
        MonthCalendarView(selection: calendarDate, today: today, monthTasks: monthTasks,
                          direction: calendarDirection, onSelect: selectCalendarDate,
                          chooseDate: { sheet = .chooseDate }, manageRepeats: { sheet = .repeatingPlans })
        Text("\(PlannerDates.weekday(calendarDate).name) · \(PlannerDates.dateLabel(calendarDate))")
            .font(.system(.title2, design: .serif, weight: .semibold))
            .contentTransition(.opacity)
            .accessibilityAddTraits(.isHeader)
        let day = tasks(on: calendarDate, from: monthTasks)
        agenda(date: calendarDate, direction: calendarDirection) {
            if day.isEmpty {
                EmptyCard(symbol: "calendar.badge.plus", title: "Nothing planned for this day",
                          message: "Add a task for this date.")
            } else {
                taskList(day)
            }
        }
    }

    private struct AgendaID: Hashable {
        let day: Date
        let overview: Bool
    }

    private func agenda<Content: View>(date: Date, overview: Bool = false, direction: CGFloat,
                                       @ViewBuilder content: () -> Content) -> some View {
        ZStack(alignment: .topLeading) {
            VStack(alignment: .leading, spacing: 18, content: content)
                .frame(maxWidth: .infinity, alignment: .leading)
                .id(AgendaID(day: PlannerDates.calendar.startOfDay(for: date), overview: overview))
                .transition(reduceMotion ? .identity : PlannerMotion.reveal(from: direction))
        }
    }

    private func selectPlanDate(_ date: Date, overview: Bool) {
        withAnimation(motion) {
            planDirection = PlannerMotion.direction(from: selectedDate, to: date)
            selectedDate = date
            showWeek = overview
        }
    }

    private func selectCalendarDate(_ date: Date) {
        withAnimation(motion) {
            calendarDirection = PlannerMotion.direction(from: calendarDate, to: date)
            calendarDate = date
        }
    }

    private func taskList(_ tasks: [PlannerTask]) -> some View {
        VStack(spacing: 0) {
            ForEach(tasks) { task in
                VStack(spacing: 0) {
                    TaskRow(task: task) {
                        sheet = .completion(task)
                    } edit: {
                        sheet = .task(task, week: PlannerDates.weekStart(for: task.scheduledAt), isNew: false, frequency: .once)
                    } reopen: {
                        performChange { try store.reopen(task.id) }
                    } delete: {
                        deletion = task
                    }
                    if task.id != tasks.last?.id {
                        Divider().overlay(palette.border).padding(.horizontal, 12)
                    }
                }
                .transition(reduceMotion ? .identity : PlannerMotion.reveal(from: 0.6))
            }
        }
        .modifier(PaperCard())
    }

    @ViewBuilder
    private func statistics(compact: Bool) -> some View {
        let start = PlannerDates.weekStart(for: statsDate)
        HStack {
            pageTitle("Weekly stats", compact: compact)
            Spacer()
            if start != currentWeek {
                Button("This week") { withAnimation(motion) { statsDate = .now } }
                    .buttonStyle(PlannerButtonStyle(.outline))
            }
            profileButton(compact: compact)
        }

        WeekBar(start: start) { offset in
            withAnimation(motion) { statsDate = PlannerDates.addingDays(offset * 7, to: statsDate) }
        }

        WeeklyStatisticsView(stats: WeeklyStatistics(tasks: store.tasks, week: start),
                             isCurrentWeek: start == currentWeek)
    }

    private var motion: Animation? {
        reduceMotion ? nil : PlannerMotion.standard
    }

    private func profileButton(compact: Bool) -> some View {
        let profile = personalization.preferences
        return Button {
            sheet = .profile
        } label: {
            HStack(spacing: 8) {
                if !compact {
                    Text(profile.name)
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                        .frame(maxWidth: 120, alignment: .trailing)
                }
                ProfileAvatar(name: profile.name, data: profile.avatar, size: 38)
            }
            .padding(.leading, 5)
            .frame(minWidth: 44, minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Profile and settings, \(profile.name)")
    }

    private func pageTitle(_ title: String, compact: Bool) -> some View {
        Text(title)
            .font(compact ? .system(.largeTitle, design: .serif, weight: .semibold)
                          : .system(size: 40, weight: .semibold, design: .serif))
            .accessibilityAddTraits(.isHeader)
    }

    private func tasks(on date: Date, from tasks: [PlannerTask]) -> [PlannerTask] {
        tasks.filter { PlannerDates.sameDay($0.scheduledAt, date) }.sorted {
            if $0.isCompleted != $1.isCompleted { return !$0.isCompleted }
            if $0.scheduledAt != $1.scheduledAt { return $0.scheduledAt < $1.scheduledAt }
            return $0.title.localizedStandardCompare($1.title) == .orderedAscending
        }
    }

    private func addTask(frequency: TaskEditor.Frequency) {
        let date = page == .calendar ? calendarDate : selectedDate
        let task = PlannerTask(title: "", scheduledAt: PlannerDates.defaultTime(on: date))
        sheet = .task(task, week: PlannerDates.weekStart(for: date), isNew: true, frequency: frequency)
    }

    private func save(_ change: TaskEditor.Change) throws {
        let asksForReminders: Bool
        switch change {
        case let .tasks(tasks):
            try withAnimation(motion) {
                try store.save(tasks)
                if let first = tasks.first {
                    if page == .calendar { selectCalendarDate(first.scheduledAt) }
                    else { selectPlanDate(first.scheduledAt, overview: showWeek || tasks.count > 1) }
                }
                if page == .calendar && tasks.count > 1 { showWeek = true }
            }
            asksForReminders = tasks.contains { $0.upcomingReminder(after: .now) != nil }
        case let .repeatPlan(plan):
            let isNew = !store.activeRepeatingPlans.contains { $0.id == plan.id }
            try withAnimation(motion) {
                try store.save(plan)
                if isNew {
                    if page == .calendar { selectCalendarDate(plan.template.scheduledAt) }
                    else { selectPlanDate(plan.template.scheduledAt, overview: showWeek) }
                }
            }
            asksForReminders = plan.template.reminder != .off
        }
        if asksForReminders, reminders.permission == .needsApproval {
            reminders.enable(for: store.data)
        } else {
            synchronizeReminders()
        }
    }

    private func performChange(_ change: () throws -> Void) {
        do {
            try withAnimation(motion, change)
            synchronizeReminders()
        } catch {
            showSaveError = true
        }
    }

    private func synchronizeReminders() {
        if !store.failedToLoad { reminders.synchronize(store.data) }
    }

    private func updateToday() {
        let now = Date.now
        if PlannerDates.sameDay(selectedDate, today), !showWeek {
            selectedDate = now
        }
        if PlannerDates.sameDay(statsDate, today) {
            statsDate = now
        }
        if PlannerDates.sameDay(calendarDate, today) { calendarDate = now }
        today = now
    }
}

private struct DayTile: View {
    @Environment(\.plannerPalette) private var palette
    let date: Date
    let today: Bool
    let selected: Bool
    let count: Int
    let allDone: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 5) {
                Text(PlannerDates.weekday(date).shortName)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(selected ? palette.lightText : palette.muted)
                Text("\(PlannerDates.day(date))")
                    .font(.system(.title3, design: .rounded, weight: .semibold))
                    .monospacedDigit()

                Group {
                    if count > 0, allDone {
                        Image(systemName: "checkmark")
                    } else if count > 0 {
                        Text("\(count)")
                    } else if today {
                        Circle().frame(width: 5, height: 5)
                    } else {
                        Color.clear
                    }
                }
                .font(.caption2.weight(.semibold))
                .foregroundStyle(selected ? palette.lime : palette.accentText)
                .frame(height: 12)
            }
            .foregroundStyle(selected ? .white : palette.ink)
            .frame(maxWidth: .infinity, minHeight: 72)
            .background(selected ? palette.green : palette.paper, in: RoundedRectangle(cornerRadius: 10))
            .overlay {
                RoundedRectangle(cornerRadius: 10)
                    .strokeBorder(today && !selected ? palette.green : palette.border, lineWidth: selected ? 0 : 1)
                    .allowsHitTesting(false)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(PlannerDates.weekday(date).name), \(PlannerDates.dateLabel(date))")
        .accessibilityValue("\(count) \(count == 1 ? "task" : "tasks")" +
                            (count > 0 && allDone ? ", all complete" : "") + (today ? ", today" : ""))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private struct TaskRow: View {
    @Environment(\.plannerPalette) private var palette
    let task: PlannerTask
    let complete: () -> Void
    let edit: () -> Void
    let reopen: () -> Void
    let delete: () -> Void

    var body: some View {
        HStack(spacing: 5) {
            if task.isCompleted {
                checkmark
                    .accessibilityLabel("Completed")
            } else {
                Button(action: complete) { checkmark }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Complete \(task.title)")
                    .help("Complete task")
            }
            VStack(alignment: .leading, spacing: 5) {
                Text(task.title)
                    .font(.subheadline.weight(.semibold))
                    .strikethrough(task.isCompleted)
                    .foregroundStyle(task.isCompleted ? palette.muted : palette.ink)
                    .lineLimit(3)
                if !task.note.isEmpty {
                    Text(task.note).font(.caption).foregroundStyle(palette.muted).lineLimit(2)
                }
                HStack(spacing: 7) {
                    Text(task.isAnytime == true ? "Anytime" : PlannerDates.time(task.scheduledAt))
                        .monospacedDigit()
                    if task.tracking == .count {
                        Text("·")
                        Text("Count")
                    } else if let minutes = task.isCompleted ? task.completedMinutes ?? task.plannedMinutes : task.plannedMinutes,
                       minutes > 0 {
                        Text("·")
                        Text("\(minutes) min")
                    }
                    if task.upcomingReminder(after: .now) != nil {
                        Image(systemName: "bell")
                            .accessibilityLabel(task.reminder.label)
                            .help(task.reminder.label)
                    }
                    if task.origin != nil {
                        Image(systemName: "repeat").accessibilityLabel("Repeating task")
                    }
                }
                .font(.caption.weight(.medium))
                .foregroundStyle(palette.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Menu {
                Button(task.origin == nil ? "Edit task" : "Edit this occurrence", systemImage: "pencil", action: edit)
                if task.isCompleted { Button("Mark incomplete", systemImage: "arrow.uturn.backward", action: reopen) }
                Button(task.origin == nil ? "Delete task" : "Delete this occurrence", systemImage: "trash",
                       role: .destructive, action: delete)
            } label: {
                Image(systemName: "ellipsis")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(palette.accentText)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            #if os(macOS)
            .menuStyle(.borderlessButton)
            #endif
            .menuIndicator(.hidden)
            .fixedSize()
            .accessibilityLabel("Actions for \(task.title)")
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 10)
    }

    private var checkmark: some View {
        Image(systemName: task.isCompleted ? "checkmark.circle.fill" : "circle")
            .font(.system(size: 24))
            .foregroundStyle(task.isCompleted ? palette.accentText : palette.muted)
            .frame(width: 44, height: 44)
            .contentShape(Rectangle())
    }
}

private struct ReminderSettings: View {
    @Environment(\.plannerPalette) private var palette
    @ObservedObject var reminders: ReminderCoordinator
    let dark: Bool
    let enabled: Bool
    let onEnable: () -> Void
    let onRetry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label("Reminders", systemImage: "bell")
                .font(.headline)
                .foregroundStyle(dark ? palette.lime : palette.accentText)
            Text(message)
                .font(.footnote)
                .foregroundStyle(dark ? palette.lightText : palette.muted)
                .fixedSize(horizontal: false, vertical: true)
            switch reminders.permission {
            case .needsApproval:
                Button(reminders.requesting ? "Waiting…" : "Enable reminders", action: onEnable)
                    .buttonStyle(PlannerButtonStyle(dark ? .sidebar : .primary))
                    .disabled(reminders.requesting || !enabled)
            case .quiet, .denied:
                Button("Open settings") { reminders.openSettings() }
                    .buttonStyle(PlannerButtonStyle(dark ? .sidebar : .primary))
            case .allowed where reminders.schedulingFailed:
                Button("Try again", action: onRetry)
                    .buttonStyle(PlannerButtonStyle(dark ? .sidebar : .primary))
            default:
                EmptyView()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var message: String {
        if reminders.schedulingFailed { return "Some reminders couldn’t be scheduled." }
        if reminders.queueIsFull { return "The next 64 reminders are queued. Open Hafta again to queue the rest." }
        if reminders.usesRollingSchedule { return "Some repeating reminders are queued ahead and refreshed when you open Hafta." }
        switch reminders.permission {
        case .checking: return "Checking notification settings."
        case .needsApproval: return "Get notified before or when a task starts."
        case .allowed: return "Notifications are on."
        case .quiet: return "Enable banners in settings to see reminders on screen."
        case .denied: return "Allow notifications for Hafta in settings."
        }
    }
}

