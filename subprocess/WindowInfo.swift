import Foundation
import AppKit
import CoreGraphics

func getFrontmostAppInfo() -> AppResponse {
    let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    guard let windowInfoList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
        return AppResponse(success: false, result: nil, error: "Unable to query window list")
    }

    let myPid = Int(getpid())
    let myAppName = (Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? NSRunningApplication.current.localizedName) ?? ""
    var selectedOwnerName = ""
    var selectedWindowName = ""
    var selectedOwnerPid: Int = -1

    for info in windowInfoList {
        guard let ownerPid = info[kCGWindowOwnerPID as String] as? Int, ownerPid != myPid else { continue }
        let layer = (info[kCGWindowLayer as String] as? Int) ?? 0
        if layer != 0 { continue }
        if let isOnscreen = info[kCGWindowIsOnscreen as String] as? Bool, !isOnscreen { continue }
        if let alpha = info[kCGWindowAlpha as String] as? Double, alpha <= 0 { continue }

        let ownerName = (info[kCGWindowOwnerName as String] as? String) ?? ""
        let windowName = (info[kCGWindowName as String] as? String) ?? ""

        if !myAppName.isEmpty && ownerName.caseInsensitiveCompare(myAppName) == .orderedSame { continue }
        if ownerName.caseInsensitiveCompare("Electron") == .orderedSame { continue }
        if ownerName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { continue }

        selectedOwnerName = ownerName
        selectedWindowName = windowName
        selectedOwnerPid = ownerPid
        break
    }

    if selectedOwnerName.isEmpty {
        if let activeApp = NSWorkspace.shared.frontmostApplication {
            let activeName = activeApp.localizedName ?? ""
            if !activeName.isEmpty &&
               activeName.caseInsensitiveCompare(myAppName) != .orderedSame &&
               activeName.caseInsensitiveCompare("Electron") != .orderedSame {
                selectedOwnerName = activeName
                selectedOwnerPid = Int(activeApp.processIdentifier)
            }
        }
    }

    var appIconBase64 = ""
    if selectedOwnerPid > 0, let running = NSRunningApplication(processIdentifier: pid_t(selectedOwnerPid)) {
        if let appIcon = running.icon, let png = nsImageToPNGBase64(appIcon) {
            appIconBase64 = png
        } else if let bundleURL = running.bundleURL {
            let icon = NSWorkspace.shared.icon(forFile: bundleURL.path)
            if let base64 = nsImageToPNGBase64(icon) {
                appIconBase64 = base64
            }
        }
    }

    var textContent = ""
    var browserUrl: String = ""
    // Browser fallback: JavaScript to extract full page text
    if let browserText = getFullPageTextIfBrowser(appName: selectedOwnerName), !browserText.isEmpty {
        textContent = browserText
    } else if checkAccessibilityPermissions(promptUser: false) {
        let pidToUse: Int
        if selectedOwnerPid > 0 {
            pidToUse = selectedOwnerPid
        } else if let activeApp = NSWorkspace.shared.frontmostApplication {
            pidToUse = Int(activeApp.processIdentifier)
        } else {
            pidToUse = -1
        }

        if pidToUse > 0 {
            let appElement = AXUIElementCreateApplication(pid_t(pidToUse))

            var focusedElementRef: CFTypeRef?
            if AXUIElementCopyAttributeValue(appElement, kAXFocusedUIElementAttribute as CFString, &focusedElementRef) == .success,
               let focusedElement = (focusedElementRef as! AXUIElement?) {
                textContent += extractText(from: focusedElement)
                textContent += "\n"
            }

            var focusedWindowRef: CFTypeRef?
            if AXUIElementCopyAttributeValue(appElement, kAXFocusedWindowAttribute as CFString, &focusedWindowRef) == .success,
               let focusedWindow = (focusedWindowRef as! AXUIElement?) {
                textContent += extractText(from: focusedWindow)
            }
        }
    }

    // If this looks like a browser, attempt to fetch its active tab URL (Chrome/Safari/Edge/Brave/Arc)
    let lowerAppName = selectedOwnerName.lowercased()
    if lowerAppName.contains("chrome") || lowerAppName.contains("safari") || lowerAppName.contains("edge") || lowerAppName.contains("brave") || lowerAppName.contains("arc") {
        let urlResp = getActiveBrowserURL()
        if urlResp.success, let url = urlResp.result, !url.isEmpty {
            browserUrl = url
        }
    }

    let payload: [String: String] = [
        "appName": selectedOwnerName,
        "windowTitle": selectedWindowName,
        "appIcon": appIconBase64,
        "textContent": textContent,
        "browserUrl": browserUrl
    ]

    do {
        let data = try JSONSerialization.data(withJSONObject: payload, options: [])
        let jsonString = String(data: data, encoding: .utf8)
        return AppResponse(success: true, result: jsonString, error: nil)
    } catch {
        return AppResponse(success: false, result: nil, error: "Failed to encode app info: \(error.localizedDescription)")
    }
}

func listRunningWindows() -> AppResponse {
    let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    guard let windowInfoList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
        return AppResponse(success: false, result: nil, error: "Unable to query window list")
    }

    let myPid = Int(getpid())
    let myAppName = (Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? NSRunningApplication.current.localizedName) ?? ""

    var results: [[String: String]] = []
    for info in windowInfoList {
        guard let ownerPid = info[kCGWindowOwnerPID as String] as? Int, ownerPid != myPid else { continue }
        let layer = (info[kCGWindowLayer as String] as? Int) ?? 0
        if layer != 0 { continue }
        if let isOnscreen = info[kCGWindowIsOnscreen as String] as? Bool, !isOnscreen { continue }
        if let alpha = info[kCGWindowAlpha as String] as? Double, alpha <= 0 { continue }

        let ownerName = (info[kCGWindowOwnerName as String] as? String) ?? ""
        let windowName = (info[kCGWindowName as String] as? String) ?? ""

        if !myAppName.isEmpty && ownerName.caseInsensitiveCompare(myAppName) == .orderedSame {
            continue
        }
        if ownerName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { continue }

        var appIconBase64 = ""
        if let running = NSRunningApplication(processIdentifier: pid_t(ownerPid)) {
            if let appIcon = running.icon, let png = nsImageToPNGBase64(appIcon) {
                appIconBase64 = png
            } else if let bundleURL = running.bundleURL {
                let icon = NSWorkspace.shared.icon(forFile: bundleURL.path)
                if let base64 = nsImageToPNGBase64(icon) {
                    appIconBase64 = base64
                }
            }
        }

        results.append([
            "appName": ownerName,
            "windowTitle": windowName,
            "appIcon": appIconBase64,
            "textContent": ""
        ])
    }

    do {
        let data = try JSONSerialization.data(withJSONObject: results, options: [])
        let jsonString = String(data: data, encoding: .utf8)
        return AppResponse(success: true, result: jsonString, error: nil)
    } catch {
        return AppResponse(success: false, result: nil, error: "Failed to encode windows list: \(error.localizedDescription)")
    }
}


