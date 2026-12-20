import SwiftUI

struct MonthCalendarView: View {
    @Environment(\.plannerPalette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let selection: Date
    let today: Date
    let monthTasks: [PlannerTask]
    let direction: CGFloat
    let onSelect: (Date) -> Void
    let chooseDate: () -> Void
    let manageRepeats: () -> Void

    private var month: DateInterval { PlannerDates.calendar.dateInterval(of: .month, for: selection)! }
    private var monthLabel: String {
        month.start.formatted(.dateTime.month(.wide).year().locale(PlannerDates.locale))
    }

    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 4) {
                arrow("chevron.left", offset: -1, label: "Previous month")
                Button(action: chooseDate) {
                    HStack(spacing: 5) {
                        Text(monthLabel)
                            .font(.subheadline.weight(.semibold))
                            .contentTransition(.opacity)
                        Image(systemName: "chevron.down").font(.caption2.weight(.semibold))
                    }
                    .frame(maxWidth: .infinity, minHeight: 44)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Jump to date, \(monthLabel)")
                arrow("chevron.right", offset: 1, label: "Next month")
            }
            .modifier(PaperCard())

            HStack {
                Button("Today") { onSelect(.now) }
                    .buttonStyle(PlannerButtonStyle(.outline))
                Spacer(minLength: 4)
                Button(action: manageRepeats) {
                    Label("Repeating plans", systemImage: "repeat")
                }
                .buttonStyle(PlannerButtonStyle(.outline))
            }

            ZStack(alignment: .top) {
                grid
                    .id(month.start)
                    .transition(reduceMotion ? .identity : PlannerMotion.reveal(from: direction))
            }
            .clipped()
            .modifier(PaperCard())
            .accessibilityElement(children: .contain)
            .accessibilityLabel(monthLabel)
        }
    }

    private var grid: some View {
        let days = PlannerDates.calendar.range(of: .day, in: .month, for: month.start)!.count
        let blanks = PlannerDates.weekday(month.start).rawValue
        let counts = Dictionary(grouping: monthTasks, by: { PlannerDates.day($0.scheduledAt) }).mapValues(\.count)

        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 7), spacing: 4) {
            ForEach(PlanDay.allCases) { weekday in
                Text(weekday.shortName)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(palette.muted)
                    .accessibilityHidden(true)
            }
            ForEach(0..<(blanks + days), id: \.self) { offset in
                if offset < blanks {
                    Color.clear.frame(height: 42).accessibilityHidden(true)
                } else {
                    let date = PlannerDates.addingDays(offset - blanks, to: month.start)
                    cell(date, count: counts[PlannerDates.day(date), default: 0])
                }
            }
        }
        .padding(10)
    }

    private func cell(_ date: Date, count: Int) -> some View {
        let selected = PlannerDates.sameDay(date, selection)
        let isToday = PlannerDates.sameDay(date, today)
        return Button {
            onSelect(date)
        } label: {
            VStack(spacing: 3) {
                Text("\(PlannerDates.day(date))")
                    .font(.subheadline.weight(selected || isToday ? .semibold : .regular))
                    .monospacedDigit()
                Circle()
                    .fill(count > 0 ? (selected ? palette.lime : palette.accentText) : .clear)
                    .frame(width: 4, height: 4)
                    .accessibilityHidden(true)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .foregroundStyle(selected ? .white : palette.ink)
            .background(selected ? palette.green : isToday ? palette.paleGreen : .clear,
                        in: RoundedRectangle(cornerRadius: 9))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(PlannerDates.weekday(date).name), \(PlannerDates.dateLabel(date))")
        .accessibilityValue("\(count) \(count == 1 ? "task" : "tasks")" + (isToday ? ", today" : ""))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func arrow(_ icon: String, offset: Int, label: String) -> some View {
        Button {
            if let moved = PlannerDates.calendar.date(byAdding: .month, value: offset, to: selection) {
                onSelect(moved)
            }
        } label: {
            Image(systemName: icon)
        }
        .buttonStyle(PlannerButtonStyle(.icon))
        .accessibilityLabel(label)
        .help(label)
    }
}

struct CalendarDatePicker: View {
    @Environment(\.plannerPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    @State private var date: Date
    let onSelect: (Date) -> Void

    init(date: Date, onSelect: @escaping (Date) -> Void) {
        self.date = date
        self.onSelect = onSelect
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Jump to date")
                .font(.system(.title2, design: .serif, weight: .semibold))
                .accessibilityAddTraits(.isHeader)
            DatePicker("Date", selection: $date, displayedComponents: .date)
                .datePickerStyle(.graphical)
                .labelsHidden()
            HStack {
                Spacer()
                Button("Cancel") { dismiss() }
                    .buttonStyle(PlannerButtonStyle(.outline))
                    .keyboardShortcut(.cancelAction)
                Button("Go to date") {
                    onSelect(date)
                    dismiss()
                }
                .buttonStyle(PlannerButtonStyle(.primary))
                .keyboardShortcut(.defaultAction)
            }
        }
        .padding(20)
        #if os(macOS)
        .frame(width: 350)
        #endif
        .background(palette.background)
    }
}

struct RepeatingPlansView: View {
    @Environment(\.plannerPalette) private var palette
    @ObservedObject var store: PlannerStore
    @Environment(\.dismiss) private var dismiss
    @State private var ending: RepeatingPlan?
    @State private var failed = false
    let onEdit: (RepeatingPlan) -> Void
    let onEnd: (RepeatingPlan) throws -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("Repeating plans")
                    .font(.system(.title, design: .serif, weight: .semibold))
                    .accessibilityAddTraits(.isHeader)
                Spacer()
                Button("Done") { dismiss() }
                    .buttonStyle(PlannerButtonStyle(.outline))
                    .keyboardShortcut(.cancelAction)
            }
            if store.activeRepeatingPlans.isEmpty {
                EmptyCard(symbol: "repeat", title: "No repeating plans",
                          message: "Choose Every week, Every month or Every year when adding a task.")
            } else {
                ScrollView {
                    VStack(spacing: 0) {
                        ForEach(store.activeRepeatingPlans) { plan in
                            HStack(spacing: 12) {
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(plan.template.title).font(.headline)
                                    Text("\(plan.frequency.label) · \(plan.subtitle)")
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                }
                                Spacer()
                                Menu {
                                    Button("Edit plan", systemImage: "pencil") { onEdit(plan) }
                                    Button("End repeat", systemImage: "stop.circle", role: .destructive) { ending = plan }
                                } label: {
                                    Image(systemName: "ellipsis").frame(width: 44, height: 44)
                                }
                                #if os(macOS)
                                .menuStyle(.borderlessButton)
                                #endif
                                .menuIndicator(.hidden)
                                .fixedSize()
                                .accessibilityLabel("Actions for \(plan.template.title)")
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            if plan.id != store.activeRepeatingPlans.last?.id {
                                Divider().padding(.horizontal, 12)
                            }
                        }
                    }
                    .modifier(PaperCard())
                }
            }
        }
        .padding(20)
        #if os(macOS)
        .frame(width: 460, height: 360)
        #endif
        .background(palette.background)
        .alert("End repeating plan?", isPresented: Binding(
            get: { ending != nil },
            set: { if !$0 { ending = nil } }
        ), presenting: ending) { plan in
            Button("End repeat", role: .destructive) {
                do { try onEnd(plan) } catch { failed = true }
            }
            Button("Cancel", role: .cancel) {}
        } message: { _ in
            Text("Upcoming unfinished tasks in this plan will be removed. Completed tasks stay in your stats.")
        }
        .alert("Couldn’t save the change", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }
}

