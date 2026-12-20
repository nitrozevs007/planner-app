import SwiftUI
import ImageIO
import UniformTypeIdentifiers
#if os(iOS)
import UIKit
#else
import AppKit
#endif

enum AppearanceMode: String, CaseIterable, Codable, Identifiable {
    case system = "System"
    case light = "Light"
    case dark = "Dark"

    var id: String { rawValue }
    var colorScheme: ColorScheme? {
        switch self {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    var symbol: String {
        switch self {
        case .system: "circle.lefthalf.filled"
        case .light: "sun.max"
        case .dark: "moon"
        }
    }
}

enum PlannerTheme: String, CaseIterable, Codable, Identifiable {
    case forest = "Forest"
    case ocean = "Ocean"
    case lavender = "Lavender"
    case ember = "Ember"
    case rose = "Rose"
    case custom = "Custom"

    var id: String { rawValue }
    static var presets: [Self] { allCases.filter { $0 != .custom } }

    var color: RGB {
        switch self {
        case .forest: RGB(hex: 0x36765B)
        case .ocean: RGB(hex: 0x3977C4)
        case .lavender: RGB(hex: 0x7855BF)
        case .ember: RGB(hex: 0xB45B33)
        case .rose: RGB(hex: 0xBA507B)
        case .custom: RGB(hex: 0x6859C8)
        }
    }

    var alternateIconName: String? {
        self == .forest || self == .custom ? nil : "AppIcon-\(rawValue)"
    }
}

struct RGB: Codable, Equatable {
    var red: Double
    var green: Double
    var blue: Double

    init(hex: UInt32) {
        red = Double((hex >> 16) & 255) / 255
        green = Double((hex >> 8) & 255) / 255
        blue = Double(hex & 255) / 255
    }

    init?(_ color: Color) {
        #if os(iOS)
        var r: CGFloat = 0
        var g: CGFloat = 0
        var b: CGFloat = 0
        guard UIColor(color).getRed(&r, green: &g, blue: &b, alpha: nil) else { return nil }
        red = Double(r)
        green = Double(g)
        blue = Double(b)
        #else
        guard let rgb = NSColor(color).usingColorSpace(.sRGB) else { return nil }
        red = rgb.redComponent
        green = rgb.greenComponent
        blue = rgb.blueComponent
        #endif
    }

    var color: Color { Color(red: red, green: green, blue: blue) }

    var luminance: Double {
        func linear(_ value: Double) -> Double {
            value <= 0.04045 ? value / 12.92 : pow((value + 0.055) / 1.055, 2.4)
        }
        return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
    }

    func mixed(with other: RGB, by fraction: Double) -> RGB {
        var result = self
        result.red += (other.red - red) * fraction
        result.green += (other.green - green) * fraction
        result.blue += (other.blue - blue) * fraction
        return result
    }
}

struct PlannerPreferences: Codable, Equatable {
    var name = ""
    var avatar: Data?
    var appearance: AppearanceMode = .system
    var theme: PlannerTheme = .forest
    var customColor = PlannerTheme.custom.color
    var isLoggedOut: Bool?

    var accent: RGB { theme == .custom ? customColor : theme.color }

    var initials: String {
        name.split(whereSeparator: \.isWhitespace)
            .prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }
}

@MainActor
final class Personalization: ObservableObject {
    @Published var preferences: PlannerPreferences {
        didSet {
            if let encoded = try? JSONEncoder().encode(preferences) {
                defaults.set(encoded, forKey: Self.storageKey)
            }
        }
    }

    private let defaults: UserDefaults
    private static let storageKey = "hafta.personalization"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        preferences = defaults.data(forKey: Self.storageKey)
            .flatMap { try? JSONDecoder().decode(PlannerPreferences.self, from: $0) } ?? PlannerPreferences()
    }

    func saveProfile(name: String, avatar: Data?) {
        var updated = preferences
        updated.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        updated.avatar = avatar
        preferences = updated
    }

    func logOut() {
        preferences.isLoggedOut = true
    }

    func resumeProfile() {
        preferences.isLoggedOut = false
    }

    nonisolated static func thumbnail(from data: Data) -> Data? {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: 360
              ] as CFDictionary) else { return nil }

        let output = NSMutableData()
        guard let destination = CGImageDestinationCreateWithData(output, UTType.jpeg.identifier as CFString, 1, nil)
        else { return nil }
        CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
        return CGImageDestinationFinalize(destination) ? output as Data : nil
    }
}

struct PlannerPalette {
    let dark: Bool
    let accent: RGB

    private let white = RGB(hex: 0xFFFFFF)
    private let black = RGB(hex: 0x000000)

    var background: Color {
        RGB(hex: dark ? 0x111318 : 0xF9F8F5).mixed(with: accent, by: dark ? 0.075 : 0.025).color
    }
    var paper: Color { RGB(hex: dark ? 0x1C1F26 : 0xFFFFFF).mixed(with: accent, by: 0.045).color }
    var ink: Color { RGB(hex: dark ? 0xF3F2F5 : 0x1D2027).color }
    var muted: Color { RGB(hex: dark ? 0xB5B6C3 : 0x555866).color }
    var border: Color { RGB(hex: dark ? 0x3B3E49 : 0xE2E0E4).mixed(with: accent, by: 0.10).color }
    var forest: Color { RGB(hex: 0x171923).mixed(with: accent, by: 0.24).color }
    var green: Color { strongAccent.color }
    var accentText: Color { dark ? accent.mixed(with: white, by: 0.56).color : green }
    var paleGreen: Color { RGB(hex: dark ? 0x232630 : 0xFFFFFF).mixed(with: accent, by: dark ? 0.28 : 0.13).color }
    var lime: Color { accent.mixed(with: white, by: 0.63).color }
    var lightText: Color { RGB(hex: 0xECE9F2).color }

    private var strongAccent: RGB {
        // Keep white labels readable even for a very light custom color.
        var color = accent.mixed(with: black, by: 0.13)
        while color.luminance > 0.173 {
            color = color.mixed(with: black, by: 0.08)
        }
        return color
    }
}

private struct PlannerPaletteKey: EnvironmentKey {
    static let defaultValue = PlannerPalette(dark: false, accent: PlannerTheme.forest.color)
}

extension EnvironmentValues {
    var plannerPalette: PlannerPalette {
        get { self[PlannerPaletteKey.self] }
        set { self[PlannerPaletteKey.self] = newValue }
    }
}

