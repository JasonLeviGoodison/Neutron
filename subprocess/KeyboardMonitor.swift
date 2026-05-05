import Foundation
import CoreGraphics
import AppKit
import ApplicationServices

struct KeyboardEvent: Codable {
    let action: String
    let state: String  // "keydown" or "keyup"
    let keyCode: Int
    let timestamp: Double
    let focused: Bool?
}

struct ShortcutConfig {
    let action: String
    let keyCodes: [CGKeyCode]
    let requiresCmd: Bool
    let requiresShift: Bool
    let requiresFn: Bool
}

class KeyboardMonitor {
    static let shared = KeyboardMonitor()
    
    private var eventTap: CFMachPort?
    private var runLoopSource: CFRunLoopSource?
    private var isMonitoring = false
    private var trackedShortcuts: [ShortcutConfig] = []
    private var startTime = CFAbsoluteTimeGetCurrent()
    // Track active shortcuts per keyCode that began on keyDown so we can emit keyUp
    // even if modifier keys (e.g., Command) are released before the tracked key.
    private var activeShortcutsByKeyCode: [CGKeyCode: [ShortcutConfig]] = [:]
    private var isFnPressed = false
    
    private init() {}
    
    func registerShortcut(action: String, keyCodes: [CGKeyCode], requiresCmd: Bool = false, requiresShift: Bool = false, requiresFn: Bool = false) {
        let config = ShortcutConfig(
            action: action,
            keyCodes: keyCodes,
            requiresCmd: requiresCmd,
            requiresShift: requiresShift,
            requiresFn: requiresFn
        )
        trackedShortcuts.append(config)
    }
    
    func startMonitoring() -> Bool {
        guard !isMonitoring else { return true }
        guard checkAccessibilityPermissions(promptUser: false) else { return false }
        
        startTime = CFAbsoluteTimeGetCurrent()
        isFnPressed = false
        
        // Listen for key down, key up, and flags changed events
        let keyDownMask = UInt64(1) << CGEventType.keyDown.rawValue
        let keyUpMask = UInt64(1) << CGEventType.keyUp.rawValue
        let flagsChangedMask = UInt64(1) << CGEventType.flagsChanged.rawValue
        
        let eventMask = keyDownMask | keyUpMask | flagsChangedMask
        
        eventTap = CGEvent.tapCreate(
            tap: .cgSessionEventTap,
            place: .headInsertEventTap,
            options: .listenOnly,  // Don't interfere with events, just observe
            eventsOfInterest: CGEventMask(eventMask),
            callback: { proxy, type, event, userInfo in
                let monitor = Unmanaged<KeyboardMonitor>.fromOpaque(userInfo!).takeUnretainedValue()
                monitor.handleKeyboardEvent(type: type, event: event)
                return Unmanaged.passUnretained(event)
            },
            userInfo: UnsafeMutableRawPointer(Unmanaged.passUnretained(self).toOpaque())
        )
        
        guard let eventTap else { return false }
        
        runLoopSource = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, eventTap, 0)
        guard let runLoopSource else { return false }
        
        CFRunLoopAddSource(CFRunLoopGetCurrent(), runLoopSource, .commonModes)
        CGEvent.tapEnable(tap: eventTap, enable: true)
        isMonitoring = true
        return true
    }
    
    func stopMonitoring() -> Bool {
        guard isMonitoring else { return true }
        
        if let eventTap {
            CGEvent.tapEnable(tap: eventTap, enable: false)
        }
        if let runLoopSource {
            CFRunLoopRemoveSource(CFRunLoopGetCurrent(), runLoopSource, .commonModes)
        }
        eventTap = nil
        runLoopSource = nil
        isMonitoring = false
        trackedShortcuts.removeAll()
        isFnPressed = false
        return true
    }
    
    private func isTextInputFocused() -> Bool {
        guard checkAccessibilityPermissions(promptUser: false) else { return false }
        guard let activeApp = NSWorkspace.shared.frontmostApplication else { return false }
        let appElement = AXUIElementCreateApplication(activeApp.processIdentifier)

        var focusedElementRef: CFTypeRef?
        if AXUIElementCopyAttributeValue(appElement, kAXFocusedUIElementAttribute as CFString, &focusedElementRef) == .success,
           let focusedElement = (focusedElementRef as! AXUIElement?) {
            let role = readStringAttribute(focusedElement, kAXRoleAttribute as CFString) ?? ""
            let subrole = readStringAttribute(focusedElement, kAXSubroleAttribute as CFString) ?? ""

            let textRoles: Set<String> = ["AXTextField", "AXTextArea", "AXComboBox"]
            let isKnownTextRole = textRoles.contains(role) || subrole == "AXSearchField"

            var settable = DarwinBoolean(false)
            let hasSettableValue = AXUIElementIsAttributeSettable(focusedElement, kAXValueAttribute as CFString, &settable) == .success && settable.boolValue

            if isKnownTextRole || hasSettableValue || role == "AXWebArea" {
                return true
            }
        }
        return false
    }

    private func handleKeyboardEvent(type: CGEventType, event: CGEvent) {
        let keyCode = CGKeyCode(event.getIntegerValueField(.keyboardEventKeycode))
        let flags = event.flags
        let timestamp = (CFAbsoluteTimeGetCurrent() - startTime) * 1000

        let hasCmd = flags.contains(.maskCommand)
        let hasShift = flags.contains(.maskShift)
        let hasFn = flags.contains(.maskSecondaryFn)

        if type == .keyDown {
            // On keyDown, match against tracked shortcuts with required modifiers
            var activated: [ShortcutConfig] = []
            for shortcut in trackedShortcuts {
                guard shortcut.keyCodes.contains(keyCode) else { continue }
                guard shortcut.requiresCmd == hasCmd else { continue }
                guard shortcut.requiresShift == hasShift else { continue }
                guard shortcut.requiresFn == hasFn else { continue }

                // Emit keydown event for this shortcut
                let keyEvent = KeyboardEvent(
                    action: shortcut.action,
                    state: "keydown",
                    keyCode: Int(keyCode),
                    timestamp: timestamp,
                    focused: nil
                )
                if let data = try? JSONEncoder().encode(keyEvent),
                   let jsonString = String(data: data, encoding: .utf8) {
                    print(jsonString)
                    fflush(stdout)
                }

                activated.append(shortcut)
            }

            if !activated.isEmpty {
                // Track active shortcuts for this keyCode to ensure we emit keyUp later
                var existing = activeShortcutsByKeyCode[keyCode] ?? []
                // Avoid duplicates
                for a in activated {
                    if !existing.contains(where: { $0.action == a.action && $0.requiresCmd == a.requiresCmd && $0.requiresShift == a.requiresShift }) {
                        existing.append(a)
                    }
                }
                activeShortcutsByKeyCode[keyCode] = existing
            }
        } else if type == .keyUp {
            // On keyUp, emit for any shortcuts that were activated on keyDown for this keyCode,
            // regardless of current modifier flags. This handles cases where Command was released first.
            if let actives = activeShortcutsByKeyCode[keyCode], !actives.isEmpty {
                for shortcut in actives {
                    let keyEvent = KeyboardEvent(
                        action: shortcut.action,
                        state: "keyup",
                        keyCode: Int(keyCode),
                        timestamp: timestamp,
                        focused: nil
                    )
                    if let data = try? JSONEncoder().encode(keyEvent),
                       let jsonString = String(data: data, encoding: .utf8) {
                        print(jsonString)
                        fflush(stdout)
                    }
                }
                activeShortcutsByKeyCode[keyCode] = []
            }
        } else if type == .flagsChanged {
            // Handle modifier-only keys (e.g., Shift) and Fn-only
            // First, standard modifier keys for which we receive a keyCode
            let matching = trackedShortcuts.filter { $0.keyCodes.contains(keyCode) && $0.requiresCmd == hasCmd && $0.requiresShift == hasShift && $0.requiresFn == hasFn }
            if !matching.isEmpty {
                let currentlyActive = (activeShortcutsByKeyCode[keyCode] ?? []).isEmpty == false
                if !currentlyActive {
                    for shortcut in matching {
                        let keyEvent = KeyboardEvent(
                            action: shortcut.action,
                            state: "keydown",
                            keyCode: Int(keyCode),
                            timestamp: timestamp,
                            focused: nil
                        )
                        if let data = try? JSONEncoder().encode(keyEvent),
                           let jsonString = String(data: data, encoding: .utf8) {
                            print(jsonString)
                            fflush(stdout)
                        }
                    }
                    activeShortcutsByKeyCode[keyCode] = matching
                } else {
                    if let actives = activeShortcutsByKeyCode[keyCode] {
                        for shortcut in actives {
                            let keyEvent = KeyboardEvent(
                                action: shortcut.action,
                                state: "keyup",
                                keyCode: Int(keyCode),
                                timestamp: timestamp,
                                focused: nil
                            )
                            if let data = try? JSONEncoder().encode(keyEvent),
                               let jsonString = String(data: data, encoding: .utf8) {
                                print(jsonString)
                                fflush(stdout)
                            }
                        }
                    }
                    activeShortcutsByKeyCode[keyCode] = []
                }
            }

            // Then, Fn-only shortcuts: require requiresFn=true and no keyCodes
            let fnKey: CGKeyCode = 0xFFFF
            let matchingFnOnly = trackedShortcuts.filter { $0.keyCodes.isEmpty && $0.requiresFn }
            if !matchingFnOnly.isEmpty {
                let currentlyActiveFn = (activeShortcutsByKeyCode[fnKey] ?? []).isEmpty == false
                if hasFn && !currentlyActiveFn {
                    for shortcut in matchingFnOnly {
                        let keyEvent = KeyboardEvent(
                            action: shortcut.action,
                            state: "keydown",
                            keyCode: Int(fnKey),
                            timestamp: timestamp,
                            focused: nil
                        )
                        if let data = try? JSONEncoder().encode(keyEvent),
                           let jsonString = String(data: data, encoding: .utf8) {
                            print(jsonString)
                            fflush(stdout)
                        }
                    }
                    activeShortcutsByKeyCode[fnKey] = matchingFnOnly
                } else if !hasFn && currentlyActiveFn {
                    if let actives = activeShortcutsByKeyCode[fnKey] {
                        for shortcut in actives {
                            let keyEvent = KeyboardEvent(
                                action: shortcut.action,
                                state: "keyup",
                                keyCode: Int(fnKey),
                                timestamp: timestamp,
                                focused: nil
                            )
                            if let data = try? JSONEncoder().encode(keyEvent),
                               let jsonString = String(data: data, encoding: .utf8) {
                                print(jsonString)
                                fflush(stdout)
                            }
                        }
                    }
                    activeShortcutsByKeyCode[fnKey] = []
                }
            }

            if hasFn && !isFnPressed {
                let fnEvent = KeyboardEvent(
                    action: "__fn__",
                    state: "keydown",
                    keyCode: Int(fnKey),
                    timestamp: timestamp,
                    focused: nil
                )
                if let data = try? JSONEncoder().encode(fnEvent),
                   let jsonString = String(data: data, encoding: .utf8) {
                    print(jsonString)
                    fflush(stdout)
                }
                isFnPressed = true
            } else if !hasFn && isFnPressed {
                let fnEvent = KeyboardEvent(
                    action: "__fn__",
                    state: "keyup",
                    keyCode: Int(fnKey),
                    timestamp: timestamp,
                    focused: nil
                )
                if let data = try? JSONEncoder().encode(fnEvent),
                   let jsonString = String(data: data, encoding: .utf8) {
                    print(jsonString)
                    fflush(stdout)
                }
                isFnPressed = false
            }
        }
    }
}

func startKeyboardMonitoring() -> AppResponse {
    let success = KeyboardMonitor.shared.startMonitoring()
    if success {
        return AppResponse(success: true, result: "Keyboard monitoring started", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Failed to start keyboard monitoring - accessibility permissions required")
    }
}

func stopKeyboardMonitoring() -> AppResponse {
    let success = KeyboardMonitor.shared.stopMonitoring()
    if success {
        return AppResponse(success: true, result: "Keyboard monitoring stopped", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Failed to stop keyboard monitoring")
    }
}

func registerKeyboardShortcut(action: String, keyCode: Int, requiresCmd: Bool = false, requiresShift: Bool = false) -> AppResponse {
    KeyboardMonitor.shared.registerShortcut(
        action: action,
        keyCodes: [CGKeyCode(keyCode)],
        requiresCmd: requiresCmd,
        requiresShift: requiresShift
    )
    return AppResponse(success: true, result: "Shortcut registered", error: nil)
}


