import PhotosUI
import SwiftUI
#if os(iOS)
import UIKit
#else
import AppKit
#endif

struct ProfileAvatar: View {
    @Environment(\.plannerPalette) private var palette
    let name: String
    let data: Data?
    let size: CGFloat

    private var initials: String {
        var profile = PlannerPreferences()
        profile.name = name
        return profile.initials
    }

    var body: some View {
        Group {
            if let image {
                image.resizable().scaledToFill()
            } else {
                ZStack {
                    Circle().fill(palette.paleGreen)
                    if initials.isEmpty {
                        Image(systemName: "person.fill").font(.system(size: size * 0.35, weight: .medium))
                    } else {
                        Text(initials).font(.system(size: size * 0.32, weight: .semibold, design: .rounded))
                    }
                }
                .foregroundStyle(palette.accentText)
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .overlay { Circle().strokeBorder(palette.border, lineWidth: 1) }
        .accessibilityHidden(true)
    }

    private var image: Image? {
        guard let data else { return nil }
        #if os(iOS)
        return UIImage(data: data).map { Image(uiImage: $0) }
        #else
        return NSImage(data: data).map { Image(nsImage: $0) }
        #endif
    }
}

struct WelcomeProfileView: View {
    @ObservedObject var personalization: Personalization
    @Environment(\.plannerPalette) private var palette
    @State private var name = ""
    @State private var avatar: Data?
    @State private var loadingPhoto = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                Image(systemName: "calendar.badge.checkmark")
                    .font(.system(size: 32, weight: .medium))
                    .foregroundStyle(palette.accentText)
                    .frame(width: 72, height: 72)
                    .background(palette.paleGreen, in: RoundedRectangle(cornerRadius: 22))
                    .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: 8) {
                    Text("Welcome")
                        .font(.system(.largeTitle, design: .serif, weight: .semibold))
                        .accessibilityAddTraits(.isHeader)
                    Text(personalization.preferences.isLoggedOut == true ?
                         "Continue to your local planner." : "What should we call you?")
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                }

                if personalization.preferences.isLoggedOut == true {
                    let profile = personalization.preferences
                    ProfileAvatar(name: profile.name, data: profile.avatar, size: 58)
                    Button {
                        personalization.resumeProfile()
                    } label: {
                        Text("Continue as \(profile.name)").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PlannerButtonStyle(.primary))
                    .keyboardShortcut(.defaultAction)
                } else {
                    IdentityFields(name: $name, avatar: $avatar, loadingPhoto: $loadingPhoto)
                    Button {
                        personalization.saveProfile(name: name, avatar: avatar)
                    } label: {
                        Text("Continue").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PlannerButtonStyle(.primary))
                    .keyboardShortcut(.defaultAction)
                    .disabled(loadingPhoto || name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            .padding(24)
            .frame(maxWidth: 500)
            .frame(maxWidth: .infinity)
        }
        #if os(macOS)
        .frame(width: 450, height: 450)
        #endif
        .foregroundStyle(palette.ink)
        .background(palette.background)
        .interactiveDismissDisabled()
    }
}

struct ProfileSettingsView<Reminders: View>: View {
    @ObservedObject var personalization: Personalization
    @Environment(\.dismiss) private var dismiss
    @Environment(\.plannerPalette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var name: String
    @State private var avatar: Data?
    @State private var loadingPhoto = false
    @State private var confirmLogout = false
    let reminders: Reminders

    init(personalization: Personalization, @ViewBuilder reminders: () -> Reminders) {
        self.personalization = personalization
        self.name = personalization.preferences.name
        self.avatar = personalization.preferences.avatar
        self.reminders = reminders()
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("Profile & Settings")
                    .font(.system(.title2, design: .serif, weight: .semibold))
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 8)
                Button("Done") {
                    personalization.saveProfile(name: name, avatar: avatar)
                    dismiss()
                }
                .buttonStyle(PlannerButtonStyle(.primary))
                .keyboardShortcut(.defaultAction)
                .disabled(loadingPhoto || name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 12)
            .background(palette.paper)
            Divider().overlay(palette.border)
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    card("Profile") { IdentityFields(name: $name, avatar: $avatar, loadingPhoto: $loadingPhoto) }
                    card("Appearance") { appearanceSettings }
                    #if os(iOS)
                    card("App icon") { IconSettings(theme: personalization.preferences.theme) }
                    #endif
                    reminders
                        .padding(16)
                        .modifier(PaperCard())
                    Button("Log Out", role: .destructive) { confirmLogout = true }
                        .buttonStyle(PlannerButtonStyle(.outline))
                }
                .padding(18)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        #if os(macOS)
        .frame(width: 500, height: 660)
        #endif
        .foregroundStyle(palette.ink)
        .background(palette.background)
        .alert("Log out of this profile?", isPresented: $confirmLogout) {
            Button("Cancel", role: .cancel) {}
            Button("Log Out", role: .destructive) {
                dismiss()
                personalization.logOut()
            }
        } message: {
            Text("Your plans and statistics will stay on this device.")
        }
    }

    private func card<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 13) {
            Text(title).font(.headline).accessibilityAddTraits(.isHeader)
            content()
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .modifier(PaperCard())
    }

    private var appearanceSettings: some View {
        VStack(alignment: .leading, spacing: 16) {
            Picker("Display mode", selection: Binding(
                get: { personalization.preferences.appearance },
                set: { mode in
                    withAnimation(reduceMotion ? nil : PlannerMotion.standard) {
                        personalization.preferences.appearance = mode
                    }
                }
            )) {
                ForEach(AppearanceMode.allCases) { mode in
                    Text(mode.rawValue).tag(mode)
                }
            }
            .pickerStyle(.segmented)
            Divider().overlay(palette.border)
            Text("Accent color").font(.subheadline.weight(.semibold))
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 48), spacing: 5)], spacing: 10) {
                ForEach(PlannerTheme.presets) { theme in
                    let selected = theme == personalization.preferences.theme
                    Button {
                        withAnimation(reduceMotion ? nil : PlannerMotion.standard) {
                            personalization.preferences.theme = theme
                        }
                    } label: {
                        VStack(spacing: 7) {
                            Circle()
                                .fill(theme.color.color)
                                .frame(width: 35, height: 35)
                                .overlay {
                                    if selected {
                                        Image(systemName: "checkmark.circle.fill")
                                            .font(.system(size: 17, weight: .semibold))
                                            .foregroundStyle(.white, .black.opacity(0.32))
                                            .transition(reduceMotion ? .identity : .scale(scale: 0.85).combined(with: .opacity))
                                    }
                                }
                                .padding(3)
                                .overlay { Circle().strokeBorder(selected ? palette.accentText : .clear, lineWidth: 1.5) }
                            Text(theme.rawValue).font(.caption2.weight(.medium)).foregroundStyle(palette.ink)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(theme.rawValue)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }

            ColorPicker("Custom color", selection: Binding(
                get: { personalization.preferences.customColor.color },
                set: {
                    guard let rgb = RGB($0) else { return }
                    var updated = personalization.preferences
                    updated.customColor = rgb
                    updated.theme = .custom
                    personalization.preferences = updated
                }
            ), supportsOpacity: false)
            .font(.subheadline)
        }
    }
}

private struct IdentityFields: View {
    @Environment(\.plannerPalette) private var palette
    @Binding var name: String
    @Binding var avatar: Data?
    @Binding var loadingPhoto: Bool
    @State private var selection: PhotosPickerItem?
    @State private var imageFailed = false

    var body: some View {
        let photoAction = avatar == nil ? "Add photo" : "Change photo"
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 13) {
                ProfileAvatar(name: name, data: avatar, size: 58)
                VStack(alignment: .leading, spacing: 4) {
                    PhotosPicker(selection: $selection, matching: .images) {
                        Label(photoAction, systemImage: "photo")
                    }
                    .buttonStyle(PlannerButtonStyle(.outline))
                    if loadingPhoto { ProgressView().controlSize(.small) }
                    if avatar != nil {
                        Button("Remove photo") {
                            selection = nil
                            avatar = nil
                        }
                        .buttonStyle(.plain)
                        .font(.caption.weight(.medium))
                        .foregroundStyle(palette.accentText)
                    }
                }
            }
            TextField("Name or nickname", text: $name)
                .textFieldStyle(.plain)
                .padding(12)
                .background(palette.background, in: RoundedRectangle(cornerRadius: 10))
                .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(palette.border).allowsHitTesting(false) }
                .accessibilityLabel("Name or nickname")
        }
        .task(id: selection) {
            guard let selection else {
                loadingPhoto = false
                return
            }
            loadingPhoto = true
            defer {
                if !Task.isCancelled { loadingPhoto = false }
            }
            do {
                guard let data = try await selection.loadTransferable(type: Data.self),
                      let thumbnail = await Task.detached(priority: .userInitiated, operation: {
                          Personalization.thumbnail(from: data)
                      }).value else {
                    if !Task.isCancelled { imageFailed = true }
                    return
                }
                if !Task.isCancelled { avatar = thumbnail }
            } catch {
                if !Task.isCancelled { imageFailed = true }
            }
        }
        .alert("Couldn’t load the photo", isPresented: $imageFailed) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Please choose another image.")
        }
    }
}

#if os(iOS)
private struct IconSettings: View {
    @Environment(\.plannerPalette) private var palette
    let theme: PlannerTheme
    @State private var currentIcon = UIApplication.shared.alternateIconName
    @State private var changing = false
    @State private var iconFailed = false

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            Text(currentIcon.flatMap { name in PlannerTheme.presets.first { $0.alternateIconName == name }?.rawValue }
                 ?? "Forest (default)")
                .font(.subheadline.weight(.semibold))
            Text("Change the Home Screen icon whenever you like.")
                .font(.caption)
                .foregroundStyle(palette.muted)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { controls }
                VStack(alignment: .leading, spacing: 8) { controls }
            }
            if theme == .custom {
                Text("App icons are available in the five preset colors.")
                    .font(.caption)
                    .foregroundStyle(palette.muted)
            }
        }
        .disabled(changing || !UIApplication.shared.supportsAlternateIcons)
        .alert("Couldn’t change the app icon", isPresented: $iconFailed) {
            Button("OK", role: .cancel) {}
        }
    }

    @ViewBuilder
    private var controls: some View {
        Button("Use theme icon") { setIcon(theme.alternateIconName) }
            .buttonStyle(PlannerButtonStyle(.outline))
            .disabled(theme == .custom || currentIcon == theme.alternateIconName)
        Button("Use default icon") { setIcon(nil) }
            .buttonStyle(PlannerButtonStyle(.outline))
            .disabled(currentIcon == nil)
    }

    private func setIcon(_ name: String?) {
        changing = true
        Task {
            defer { changing = false }
            do {
                try await UIApplication.shared.setAlternateIconName(name)
                currentIcon = UIApplication.shared.alternateIconName
            } catch {
                iconFailed = true
            }
        }
    }
}
#endif

