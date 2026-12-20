import AppKit

let output = URL(fileURLWithPath: CommandLine.arguments[1])
let colors = CommandLine.arguments.dropFirst(2).compactMap { UInt32($0, radix: 16) }
func color(_ index: Int, fallback: NSColor) -> NSColor {
    guard colors.count == 3 else { return fallback }
    let hex = colors[colors.index(colors.startIndex, offsetBy: index)]
    return NSColor(srgbRed: CGFloat((hex >> 16) & 255) / 255,
                   green: CGFloat((hex >> 8) & 255) / 255,
                   blue: CGFloat(hex & 255) / 255, alpha: 1)
}

let forest = color(0, fallback: NSColor(srgbRed: 0.104, green: 0.191, blue: 0.138, alpha: 1))
let green = color(1, fallback: NSColor(srgbRed: 0.191, green: 0.345, blue: 0.239, alpha: 1))
let lime = color(2, fallback: NSColor(srgbRed: 0.813, green: 0.892, blue: 0.622, alpha: 1))
let paper = NSColor(srgbRed: 0.976, green: 0.982, blue: 0.944, alpha: 1)

func roundedRect(_ x: CGFloat, _ y: CGFloat, _ width: CGFloat, _ height: CGFloat, radius: CGFloat) -> NSBezierPath {
    NSBezierPath(roundedRect: CGRect(x: x, y: y, width: width, height: height), xRadius: radius, yRadius: radius)
}

func iconPNG(pixels: Int, fullBleed: Bool = false) -> Data {
    let alpha: CGImageAlphaInfo = fullBleed ? .noneSkipLast : .premultipliedLast
    let drawing = CGContext(data: nil, width: pixels, height: pixels, bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: alpha.rawValue)!
    let context = NSGraphicsContext(cgContext: drawing, flipped: false)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = context
    context.cgContext.scaleBy(x: CGFloat(pixels) / 1024, y: CGFloat(pixels) / 1024)

    let base = fullBleed ? NSBezierPath(rect: CGRect(x: 0, y: 0, width: 1024, height: 1024))
                         : roundedRect(72, 72, 880, 880, radius: 205)
    NSGradient(starting: green, ending: forest)!.draw(in: base, angle: -65)
    paper.setFill()
    roundedRect(255, 258, 514, 477, radius: 87).fill()
    lime.setFill()
    roundedRect(255, 609, 514, 126, radius: 0).addClip()
    roundedRect(255, 258, 514, 477, radius: 87).fill()
    NSGraphicsContext.restoreGraphicsState()

    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = context
    context.cgContext.scaleBy(x: CGFloat(pixels) / 1024, y: CGFloat(pixels) / 1024)
    forest.setFill()
    roundedRect(352, 674, 44, 114, radius: 22).fill()
    roundedRect(628, 674, 44, 114, radius: 22).fill()
    green.setStroke()
    let check = NSBezierPath()
    check.lineWidth = 54
    check.lineCapStyle = .round
    check.lineJoinStyle = .round
    check.move(to: CGPoint(x: 402, y: 466))
    check.line(to: CGPoint(x: 483, y: 384))
    check.line(to: CGPoint(x: 626, y: 525))
    check.stroke()
    NSGraphicsContext.restoreGraphicsState()

    return NSBitmapImageRep(cgImage: drawing.makeImage()!).representation(using: .png, properties: [:])!
}

func header(_ type: String, bytes: Int) -> Data {
    var length = UInt32(bytes + 8).bigEndian
    return Data(type.utf8) + withUnsafeBytes(of: &length) { Data($0) }
}

if output.pathExtension == "png" {
    try iconPNG(pixels: 1024, fullBleed: true).write(to: output, options: .atomic)
} else {
    // Modern ICNS entries hold PNG data and include their 8-byte header in the size.
    let sizes = [("ic11", 32), ("ic12", 64), ("ic07", 128), ("ic13", 256),
                 ("ic08", 256), ("ic14", 512), ("ic09", 512), ("ic10", 1024)]
    var entries = Data()
    for (type, pixels) in sizes {
        let png = iconPNG(pixels: pixels)
        entries += header(type, bytes: png.count) + png
    }
    try (header("icns", bytes: entries.count) + entries).write(to: output, options: .atomic)
}
