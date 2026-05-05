import Foundation
import AppKit
import ApplicationServices

func nsImageToPNGBase64(_ image: NSImage, targetSize: NSSize = NSSize(width: 64, height: 64)) -> String? {
    let resizedImage = NSImage(size: targetSize)
    resizedImage.lockFocus()
    NSGraphicsContext.current?.imageInterpolation = .high
    let drawRect = NSRect(origin: .zero, size: targetSize)
    let srcRect = NSRect(origin: .zero, size: image.size)
    image.draw(in: drawRect, from: srcRect, operation: .copy, fraction: 1.0)
    resizedImage.unlockFocus()

    guard let tiff = resizedImage.tiffRepresentation,
          let rep = NSBitmapImageRep(data: tiff),
          let pngData = rep.representation(using: .png, properties: [:]) else {
        return nil
    }
    return pngData.base64EncodedString()
}

func readStringAttribute(_ element: AXUIElement, _ attribute: CFString) -> String? {
    var value: CFTypeRef?
    let status = AXUIElementCopyAttributeValue(element, attribute, &value)
    if status == .success {
        if let s = value as? String { return s }
        if let attrStr = value as? NSAttributedString { return attrStr.string }
    }
    return nil
}

func extractText(from element: AXUIElement, depth: Int = 0, maxDepth: Int = 4) -> String {
    if depth > maxDepth { return "" }

    var collected: [String] = []

    let attrs: [CFString] = [
        kAXSelectedTextAttribute as CFString,
        kAXValueAttribute as CFString,
        kAXTitleAttribute as CFString,
        kAXDescriptionAttribute as CFString
    ]
    for attr in attrs {
        if let s = readStringAttribute(element, attr), !s.isEmpty {
            collected.append(s)
        }
    }

    var childrenRef: CFTypeRef?
    if AXUIElementCopyAttributeValue(element, kAXChildrenAttribute as CFString, &childrenRef) == .success,
       let children = childrenRef as? [AXUIElement] {
        for child in children {
            let childText = extractText(from: child, depth: depth + 1, maxDepth: maxDepth)
            if !childText.isEmpty {
                collected.append(childText)
            }
        }
    }

    return collected.joined(separator: "\n")
}

func checkAccessibilityPermissions(promptUser: Bool = false) -> Bool {
    if promptUser {
        let options: NSDictionary = [
            kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true
        ]
        return AXIsProcessTrustedWithOptions(options)
    } else {
        return AXIsProcessTrusted()
    }
}


