import Foundation
import AppKit
import ApplicationServices

func getActiveApplication() -> AppResponse {
    let workspace = NSWorkspace.shared
    if let activeApp = workspace.frontmostApplication {
        return AppResponse(success: true, result: activeApp.localizedName, error: nil)
    }
    return AppResponse(success: false, result: nil, error: "No active application found")
}

func switchToApplication(_ appName: String) -> AppResponse {
    let workspace = NSWorkspace.shared
    let apps = workspace.runningApplications
    
    for app in apps {
        if app.localizedName?.lowercased() == appName.lowercased() {
            app.activate(options: [.activateIgnoringOtherApps])
            return AppResponse(success: true, result: "Switched to \(appName)", error: nil)
        }
    }
    return AppResponse(success: false, result: nil, error: "Application '\(appName)' not found or not running")
}

func openApplication(_ appName: String) -> AppResponse {
    let workspace = NSWorkspace.shared
    
    if workspace.launchApplication(appName) {
        return AppResponse(success: true, result: "Opened \(appName)", error: nil)
    }
    
    let process = Process()
    process.launchPath = "/usr/bin/open"
    process.arguments = ["-a", appName]
    
    do {
        try process.run()
        return AppResponse(success: true, result: "Opened \(appName)", error: nil)
    } catch {
        return AppResponse(success: false, result: nil, error: "Failed to open \(appName): \(error.localizedDescription)")
    }
}

func requestAccessibilityPermissions() -> AppResponse {
    _ = checkAccessibilityPermissions(promptUser: true)
    let granted = checkAccessibilityPermissions(promptUser: false)
    if granted {
        return AppResponse(success: true, result: "Accessibility permissions granted", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Accessibility permissions not granted")
    }
}

func checkAccessibilityStatus() -> AppResponse {
    let hasPermission = checkAccessibilityPermissions()
    
    if hasPermission {
        return AppResponse(success: true, result: "Accessibility permissions granted", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Accessibility permissions required for input blocking")
    }
}

// MARK: - Automation (Apple Events) Permissions

/// Attempts to send a benign Apple Event to a trusted Apple app to trigger/verify Automation permission.
/// Returns true if Automation is granted for the target app, false otherwise.
private func attemptAutomationAccess() -> Bool {
    // Using System Events as a common target; alternatively Finder also works.
    let script = """
    tell application "System Events"
      count of processes
    end tell
    """

    var error: NSDictionary?
    if let appleScript = NSAppleScript(source: script) {
      _ = appleScript.executeAndReturnError(&error)
      if error == nil {
        return true
      }
      // -1743 indicates the app is not allowed to send Apple Events to the target
      if let code = error?[NSAppleScript.errorNumber] as? Int, code == -1743 {
        return false
      }
      // For other errors, conservatively return false
      return false
    }
    return false
}


func checkAutomationStatus() -> AppResponse {
    let hasPermission = attemptAutomationAccess()
    if hasPermission {
        return AppResponse(success: true, result: "Automation permissions granted", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Automation permissions required")
    }
}


