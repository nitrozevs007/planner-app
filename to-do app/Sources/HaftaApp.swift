import SwiftUI

@main
struct HaftaApp: App {
    #if os(iOS)
    @UIApplicationDelegateAdaptor(NotificationDelegate.self) private var notificationDelegate
    #else
    @NSApplicationDelegateAdaptor(NotificationDelegate.self) private var notificationDelegate
    #endif
    @StateObject private var store = PlannerStore()
    @StateObject private var reminders = ReminderCoordinator()
    @StateObject private var personalization = Personalization()

    var body: some Scene {
        #if os(iOS)
        WindowGroup {
            planner
        }
        #else
        Window("Hafta", id: "planner") {
            planner.frame(minWidth: 360, minHeight: 585)
        }
        .defaultSize(width: 1_060, height: 730)
        .windowResizability(.contentMinSize)
        .commands {
            CommandGroup(replacing: .newItem) {}
        }
        #endif
    }

    private var planner: some View {
        PlannerRoot(store: store, reminders: reminders, personalization: personalization)
            .preferredColorScheme(personalization.preferences.appearance.colorScheme)
            .environment(\.locale, PlannerDates.locale)
    }
}

private struct PlannerRoot: View {
    @ObservedObject var store: PlannerStore
    @ObservedObject var reminders: ReminderCoordinator
    @ObservedObject var personalization: Personalization
    @Environment(\.colorScheme) private var systemColorScheme

    var body: some View {
        let preferences = personalization.preferences
        let scheme = preferences.appearance.colorScheme
        let palette = PlannerPalette(dark: (scheme ?? systemColorScheme) == .dark, accent: preferences.accent)
        return Group {
            if preferences.name.isEmpty || preferences.isLoggedOut == true {
                WelcomeProfileView(personalization: personalization)
            } else {
                PlannerView(store: store, reminders: reminders, personalization: personalization)
            }
        }
            .environment(\.plannerPalette, palette)
            .tint(palette.accentText)
    }
}
