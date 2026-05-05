// main.swift

/*
* What is this for?
This subprocess offers some additional functions so the AI can operate even better than normal computer use.
For example: open_application. This allows the AI to open applications directly instead of using "Spotlight Search".
Note: Anthropic computer use will not call any of these functions. But OpenAI's computer use will.

--
Lastly: We have a "lock" function which is not working yet. The idea is to lock the input (keyboard and mouse) but offer an emergency unlock function. This will allow the AI to work without being accidentally interrupted. 
For now, its fine to leave as is.
*/
import Foundation
import AppKit
import ApplicationServices
let args = CommandLine.arguments
guard args.count >= 2 else {
    let error = AppResponse(success: false, result: nil, error: "Usage: AppSwitcher <command> [args]")
    let data = try! JSONEncoder().encode(error)
    print(String(data: data, encoding: .utf8)!)
    exit(1)
}

let command = args[1]
var response: AppResponse

switch command {
case "getActiveApplication":
    response = getActiveApplication()
case "getFrontmostAppInfo":
    // Returns JSON string with { appName, windowTitle }
    response = getFrontmostAppInfo()
case "getSelectedText":
    // Returns currently selected text from the focused UI element via AX
    func selectedText() -> AppResponse {
        guard checkAccessibilityPermissions(promptUser: false) else {
            return AppResponse(success: false, result: nil, error: "Accessibility permissions required")
        }
        guard let activeApp = NSWorkspace.shared.frontmostApplication else {
            return AppResponse(success: false, result: nil, error: "No active application")
        }
        let appElement = AXUIElementCreateApplication(activeApp.processIdentifier)

        var focusedElementRef: CFTypeRef?
        if AXUIElementCopyAttributeValue(appElement, kAXFocusedUIElementAttribute as CFString, &focusedElementRef) == .success,
           let focusedElement = (focusedElementRef as! AXUIElement?) {
            if let s = readStringAttribute(focusedElement, kAXSelectedTextAttribute as CFString), !s.isEmpty {
                return AppResponse(success: true, result: s, error: nil)
            }
            if let v = readStringAttribute(focusedElement, kAXValueAttribute as CFString), !v.isEmpty {
                return AppResponse(success: true, result: v, error: nil)
            }
        }
        return AppResponse(success: true, result: "", error: nil)
    }
    response = selectedText()
case "isTextInputFocused":
    func isTextInputFocused() -> AppResponse {
        guard checkAccessibilityPermissions(promptUser: false) else {
            return AppResponse(success: false, result: nil, error: "Accessibility permissions required")
        }
        guard let activeApp = NSWorkspace.shared.frontmostApplication else {
            return AppResponse(success: false, result: nil, error: "No active application")
        }
        let appElement = AXUIElementCreateApplication(activeApp.processIdentifier)

        var focusedElementRef: CFTypeRef?
        if AXUIElementCopyAttributeValue(appElement, kAXFocusedUIElementAttribute as CFString, &focusedElementRef) == .success,
           let focusedElement = (focusedElementRef as! AXUIElement?) {
            let role = readStringAttribute(focusedElement, kAXRoleAttribute as CFString) ?? ""
            let subrole = readStringAttribute(focusedElement, kAXSubroleAttribute as CFString) ?? ""

            let isKnownTextRole: Bool = {
                let textRoles: Set<String> = [
                    "AXTextField",
                    "AXTextArea",
                    "AXComboBox"
                ]
                return textRoles.contains(role) || subrole == "AXSearchField"
            }()

            var settable = DarwinBoolean(false)
            let hasSettableValue = AXUIElementIsAttributeSettable(focusedElement, kAXValueAttribute as CFString, &settable) == .success && settable.boolValue

            if isKnownTextRole || hasSettableValue || role == "AXWebArea" {
                return AppResponse(success: true, result: "true", error: nil)
            }
        }
        return AppResponse(success: true, result: "false", error: nil)
    }
    response = isTextInputFocused()
case "getClipboardText":
    // Returns current plaintext from the system clipboard
    let pasteboard = NSPasteboard.general
    let text = pasteboard.string(forType: .string) ?? ""
    response = AppResponse(success: true, result: text, error: nil)
case "listRunningWindows":
    response = listRunningWindows()
case "switchToApplication":
    guard args.count >= 3 else {
        response = AppResponse(success: false, result: nil, error: "App name required")
        break
    }
    response = switchToApplication(args[2])
case "openApplication":
    guard args.count >= 3 else {
        response = AppResponse(success: false, result: nil, error: "App name required")
        break
    }
    response = openApplication(args[2])
case "stopScreenLock":
    response = stopScreenLock()
case "checkAccessibility":
    response = checkAccessibilityStatus()
case "requestAccessibility":
    response = requestAccessibilityPermissions()
case "checkAutomation":
    response = checkAutomationStatus()
case "runTerminalCommand":
    guard args.count >= 3 else {
        response = AppResponse(success: false, result: nil, error: "Terminal command required")
        break
    }
    response = runTerminalCommand(args[2])
case "startClickMonitoring":
    // This is a long-running process for continuous click monitoring
    let success = ClickMonitor.shared.startMonitoring()
    if success {
        // Send initial success response
        let successResponse = AppResponse(success: true, result: "Click monitoring started", error: nil)
        let data = try! JSONEncoder().encode(successResponse)
        print(String(data: data, encoding: .utf8)!)
        fflush(stdout)
        
        // Keep running and monitoring clicks
        RunLoop.current.run()
        exit(0)
    } else {
        response = AppResponse(success: false, result: nil, error: "Failed to start click monitoring - accessibility permissions required")
    }
case "stopClickMonitoring":
    response = stopClickMonitoring()
case "startKeyboardMonitoring":
    let success = KeyboardMonitor.shared.startMonitoring()
    if success {
        if args.count >= 3 {
            let jsonArg = args[2]
            NSLog("[KeyboardMonitor] Received JSON config: \(jsonArg)")
            if let data = jsonArg.data(using: .utf8) {
                struct ShortcutCfg: Decodable { let action: String; let keyCodes: [Int]; let requiresCmd: Bool; let requiresShift: Bool; let requiresFn: Bool }
                if let list = try? JSONDecoder().decode([ShortcutCfg].self, from: data) {
                    NSLog("[KeyboardMonitor] Successfully parsed \(list.count) shortcuts")
                    for s in list {
                        NSLog("[KeyboardMonitor] Registering: action=\(s.action), keyCodes=\(s.keyCodes), requiresCmd=\(s.requiresCmd), requiresShift=\(s.requiresShift), requiresFn=\(s.requiresFn)")
                        KeyboardMonitor.shared.registerShortcut(
                            action: s.action,
                            keyCodes: s.keyCodes.map { CGKeyCode($0) },
                            requiresCmd: s.requiresCmd,
                            requiresShift: s.requiresShift,
                            requiresFn: s.requiresFn
                        )
                    }
                } else {
                    NSLog("[KeyboardMonitor] ERROR: Failed to decode JSON config")
                }
            } else {
                NSLog("[KeyboardMonitor] ERROR: Failed to convert JSON string to data")
            }
        } else {
            NSLog("[KeyboardMonitor] No config provided, using defaults")
            KeyboardMonitor.shared.registerShortcut(action: "voice-normal-hold", keyCodes: [61], requiresCmd: false, requiresShift: false, requiresFn: false)
            KeyboardMonitor.shared.registerShortcut(action: "voice-autoinsert-hold", keyCodes: [], requiresCmd: false, requiresShift: false, requiresFn: true)
        }
        let successResponse = AppResponse(success: true, result: "Keyboard monitoring started", error: nil)
        let data = try! JSONEncoder().encode(successResponse)
        print(String(data: data, encoding: .utf8)!)
        fflush(stdout)
        RunLoop.current.run()
        exit(0)
    } else {
        response = AppResponse(success: false, result: nil, error: "Failed to start keyboard monitoring - accessibility permissions required")
    }
case "stopKeyboardMonitoring":
    response = stopKeyboardMonitoring()
default:
    response = AppResponse(success: false, result: nil, error: "Unknown command: \(command)")
}

let data = try! JSONEncoder().encode(response)
print(String(data: data, encoding: .utf8)!)

// Flush output and exit cleanly
fflush(stdout)
exit(0)
