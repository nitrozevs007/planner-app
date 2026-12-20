import SwiftUI

enum PlannerMotion {
    static let standard = Animation.easeInOut(duration: 0.23)
    static let tab = Animation.spring(response: 0.34, dampingFraction: 0.83)

    static func reveal(from direction: CGFloat) -> AnyTransition {
        .asymmetric(insertion: .opacity.combined(with: .offset(x: direction * 12)),
                    removal: .opacity)
    }

    static func direction(from previous: Date, to next: Date) -> CGFloat {
        if PlannerDates.sameDay(previous, next) { return 0 }
        return next > previous ? 1 : -1
    }
}

struct PaperCard: ViewModifier {
    @Environment(\.plannerPalette) private var palette
    func body(content: Content) -> some View {
        content
            .background(palette.paper, in: RoundedRectangle(cornerRadius: 16))
            .overlay {
                RoundedRectangle(cornerRadius: 16).strokeBorder(palette.border)
                    .allowsHitTesting(false)
            }
    }
}

struct PlannerButtonStyle: ButtonStyle {
    @Environment(\.plannerPalette) private var palette
    enum Kind { case primary, outline, icon, sidebar }
    let kind: Kind
    @Environment(\.isEnabled) private var isEnabled

    init(_ kind: Kind) { self.kind = kind }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(.subheadline, weight: .semibold))
            .padding(.horizontal, kind == .icon ? 0 : 12)
            .frame(minWidth: kind == .icon ? 44 : nil, minHeight: 44)
            .foregroundStyle(foreground)
            .background(background, in: RoundedRectangle(cornerRadius: 10))
            .overlay {
                if kind == .outline {
                    RoundedRectangle(cornerRadius: 10).strokeBorder(palette.border)
                        .allowsHitTesting(false)
                }
            }
            .contentShape(RoundedRectangle(cornerRadius: 10))
            .opacity(isEnabled ? (configuration.isPressed ? 0.68 : 1) : 0.46)
    }

    private var foreground: Color {
        switch kind {
        case .primary: .white
        case .sidebar: palette.forest
        default: palette.accentText
        }
    }

    private var background: Color {
        switch kind {
        case .primary: palette.green
        case .outline: palette.paper
        case .icon: .clear
        case .sidebar: palette.lime
        }
    }
}

struct WeekBar: View {
    @Environment(\.plannerPalette) private var palette
    let start: Date
    let moveByWeeks: (Int) -> Void

    var body: some View {
        HStack(spacing: 4) {
            arrow("chevron.left", label: "Previous week", offset: -1)
            Text(PlannerDates.weekLabel(start))
                .font(.system(.subheadline, weight: .semibold))
                .contentTransition(.opacity)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
            arrow("chevron.right", label: "Next week", offset: 1)
        }
        .background(palette.paper, in: RoundedRectangle(cornerRadius: 10))
        .overlay {
            RoundedRectangle(cornerRadius: 10).strokeBorder(palette.border)
                .allowsHitTesting(false)
        }
    }

    private func arrow(_ icon: String, label: String, offset: Int) -> some View {
        Button {
            moveByWeeks(offset)
        } label: {
            Image(systemName: icon)
        }
        .buttonStyle(PlannerButtonStyle(.icon))
        .accessibilityLabel(label)
        .help(label)
    }
}

struct EmptyCard: View {
    @Environment(\.plannerPalette) private var palette
    let symbol: String
    let title: String
    let message: String

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: symbol)
                .font(.title2.weight(.medium))
                .foregroundStyle(palette.accentText)
                .frame(width: 52, height: 52)
                .background(palette.paleGreen, in: RoundedRectangle(cornerRadius: 16))
                .accessibilityHidden(true)
            Text(title)
                .font(.system(.title3, design: .serif, weight: .semibold))
                .accessibilityAddTraits(.isHeader)
            Text(message)
                .font(.subheadline)
                .foregroundStyle(palette.muted)
        }
        .multilineTextAlignment(.center)
        .padding(20)
        .frame(maxWidth: .infinity, minHeight: 166)
        .modifier(PaperCard())
    }
}

