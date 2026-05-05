import Foundation
import AppKit
import ApplicationServices

private func runAppleScript(_ source: String) -> String? {
    var error: NSDictionary?
    if let script = NSAppleScript(source: source) {
        let descriptor = script.executeAndReturnError(&error)
        if let err = error {
            // Log AppleScript errors to stderr to avoid corrupting stdout JSON
            let num = (err[NSAppleScript.errorNumber] as? Int) ?? 0
            let msg = (err[NSAppleScript.errorMessage] as? String) ?? "Unknown AppleScript error"
            let errLine = "AppleScript error (code: \(num)): \(msg)\n"
            if let data = errLine.data(using: .utf8) {
                FileHandle.standardError.write(data)
            }
            return nil
        }
        return descriptor.stringValue
    }
    return nil
}

// Safely quote a string for AppleScript string literal context
// Wraps in double quotes and escapes embedded quotes
private func appleScriptQuoted(_ s: String) -> String {
    let escaped = s.replacingOccurrences(of: "\"", with: "\\\"")
    return "\"" + escaped + "\""
}

// Attempts to trigger and verify Automation (Apple Events) permission for a target app
// Returns true if permitted, false otherwise
private func checkOrPromptAutomation(for appName: String) -> Bool {
    // A minimal AppleScript that requires Automation permission
    let probe = """
    tell application \(appleScriptQuoted(appName))
      count of windows
    end tell
    """

    func attempt() -> Bool {
        var error: NSDictionary?
        if let script = NSAppleScript(source: probe) {
            _ = script.executeAndReturnError(&error)
            if error == nil { return true }
            if let code = error?[NSAppleScript.errorNumber] as? Int, code == -1743 {
                return false
            }
            return false
        }
        return false
    }

    // First attempt will trigger the prompt if not yet granted
    _ = attempt()
    // Second attempt to verify if the user granted permission
    return attempt()
}

func getChromePageText() -> String? {
    // Prefer Accessibility tree via AXWebArea for rendered content
    if let axText = getChromeAXPageText() {
        return axText
    }
    // Fallback to AppleScript if AX path fails or permission not granted
    guard checkOrPromptAutomation(for: "Google Chrome") else { return nil }
    let script = """
    tell application "Google Chrome"
      if (count of windows) = 0 then return ""
      if not (exists front window) then return ""
      tell active tab of front window to execute javascript "document.body.innerText"
    end tell
    """
    return runAppleScript(script)
}

// MARK: - Active Browser URL

func getActiveBrowserURL() -> AppResponse {
    guard let frontmost = NSWorkspace.shared.frontmostApplication else {
        return AppResponse(success: false, result: nil, error: "No active application")
    }

    let appName = (frontmost.localizedName ?? "").lowercased()

    func urlViaAppleScript(app: String, code: String) -> String? {
        guard checkOrPromptAutomation(for: app) else { return nil }
        return runAppleScript(code)
    }

    // Try the frontmost app first
    if appName.contains("chrome") {
        let script = """
        tell application "Google Chrome"
          if (count of windows) = 0 then return ""
          if not (exists front window) then return ""
          return URL of active tab of front window
        end tell
        """
        if let url = urlViaAppleScript(app: "Google Chrome", code: script) {
            return AppResponse(success: true, result: url, error: nil)
        }
    } else if appName.contains("safari") {
        let script = """
        tell application "Safari"
          if (count of windows) = 0 then return ""
          if not (exists front window) then return ""
          return URL of current tab of front window
        end tell
        """
        if let url = urlViaAppleScript(app: "Safari", code: script) {
            return AppResponse(success: true, result: url, error: nil)
        }
    } else if appName.contains("edge") {
        let script = """
        tell application "Microsoft Edge"
          if (count of windows) = 0 then return ""
          if not (exists front window) then return ""
          return URL of active tab of front window
        end tell
        """
        if let url = urlViaAppleScript(app: "Microsoft Edge", code: script) {
            return AppResponse(success: true, result: url, error: nil)
        }
    } else if appName.contains("brave") {
        let script = """
        tell application "Brave Browser"
          if (count of windows) = 0 then return ""
          if not (exists front window) then return ""
          return URL of active tab of front window
        end tell
        """
        if let url = urlViaAppleScript(app: "Brave Browser", code: script) {
            return AppResponse(success: true, result: url, error: nil)
        }
    } else if appName.contains("arc") {
        // Try two variants as Arc's AppleScript dictionary can vary
        let script1 = """
        tell application "Arc"
          if (count of windows) = 0 then return ""
          if not (exists front window) then return ""
          tell front window to return URL of active tab
        end tell
        """
        if let url = urlViaAppleScript(app: "Arc", code: script1), !url.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return AppResponse(success: true, result: url, error: nil)
        }
        let script2 = """
        tell application "Arc"
          if (count of windows) = 0 then return ""
          if not (exists front window) then return ""
          tell front window to tell active tab to return URL
        end tell
        """
        if let url = urlViaAppleScript(app: "Arc", code: script2) {
            return AppResponse(success: true, result: url, error: nil)
        }
    }

    // If frontmost app wasn't a supported browser or failed, try Chrome as a fallback
    let chromeScript = """
    tell application "Google Chrome"
      if (count of windows) = 0 then return ""
      if not (exists front window) then return ""
      return URL of active tab of front window
    end tell
    """
    if let url = urlViaAppleScript(app: "Google Chrome", code: chromeScript) {
        return AppResponse(success: true, result: url, error: nil)
    }

    return AppResponse(success: false, result: nil, error: "No supported browser active or Automation permission denied")
}

func getSafariPageText() -> String? {
    guard checkOrPromptAutomation(for: "Safari") else { return nil }
    let script = """
    tell application "Safari"
      if (count of windows) = 0 then return ""
      if not (exists front window) then return ""
      do JavaScript "document.body.innerText" in document 1 of front window
    end tell
    """
    return runAppleScript(script)
}

func getFullPageTextIfBrowser(appName: String) -> String? {
    let name = appName.lowercased()
    if name.contains("chrome") {
        return getChromePageText()
    }
    if name.contains("safari") {
        return getSafariPageText()
    }
    return nil
}


// MARK: - Accessibility-based extraction for Chrome

private func readAXString(_ element: AXUIElement, _ attribute: CFString) -> String? {
    var value: CFTypeRef?
    let status = AXUIElementCopyAttributeValue(element, attribute, &value)
    if status == .success {
        if let s = value as? String { return s }
        if let attrStr = value as? NSAttributedString { return attrStr.string }
    }
    return nil
}

private func role(of element: AXUIElement) -> String? {
    return readAXString(element, kAXRoleAttribute as CFString)
}

private func firstDescendant(withRole targetRole: String, in root: AXUIElement, maxDepth: Int = 10) -> AXUIElement? {
    var queue: [(AXUIElement, Int)] = [(root, 0)]
    while !queue.isEmpty {
        let (current, depth) = queue.removeFirst()
        if let r = role(of: current), r == targetRole {
            return current
        }
        if depth >= maxDepth { continue }
        var childrenRef: CFTypeRef?
        if AXUIElementCopyAttributeValue(current, kAXChildrenAttribute as CFString, &childrenRef) == .success,
           let children = childrenRef as? [AXUIElement] {
            for child in children {
                queue.append((child, depth + 1))
            }
        }
    }
    return nil
}

private func getChromeAXPageText() -> String? {
    guard checkAccessibilityPermissions(promptUser: false) else { return nil }

    // Resolve the Chrome process to target
    let workspace = NSWorkspace.shared
    let frontmost = workspace.frontmostApplication
    let chromeApp: NSRunningApplication?
    if let active = frontmost, (active.localizedName ?? "").lowercased().contains("chrome") {
        chromeApp = active
    } else {
        chromeApp = workspace.runningApplications.first { ($0.localizedName ?? "").lowercased().contains("chrome") }
    }
    guard let app = chromeApp else { return nil }

    let appElement = AXUIElementCreateApplication(app.processIdentifier)

    // Get the focused window for the app
    var focusedWindowRef: CFTypeRef?
    guard AXUIElementCopyAttributeValue(appElement, kAXFocusedWindowAttribute as CFString, &focusedWindowRef) == .success,
          let focusedWindow = (focusedWindowRef as! AXUIElement?) else {
        return nil
    }

    // Find AXWebArea under the window
    guard let webArea = firstDescendant(withRole: "AXWebArea", in: focusedWindow, maxDepth: 12) else {
        return nil
    }

    // Extract textual content from the web area; use deeper depth for page trees
    let text = extractText(from: webArea, depth: 0, maxDepth: 12)
    return text.isEmpty ? nil : text
}


