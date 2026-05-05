import Foundation
import CoreGraphics

class ClickMonitor {
    static let shared = ClickMonitor()
    
    private var eventTap: CFMachPort?
    private var runLoopSource: CFRunLoopSource?
    private var isMonitoring = false
    private var startTime = CFAbsoluteTimeGetCurrent()
    
    private init() {}
    
    func startMonitoring() -> Bool {
        guard !isMonitoring else { return true }
        guard checkAccessibilityPermissions(promptUser: false) else { return false }
        
        startTime = CFAbsoluteTimeGetCurrent()
        
        let leftMouseDownMask = UInt64(1) << CGEventType.leftMouseDown.rawValue
        let leftMouseUpMask = UInt64(1) << CGEventType.leftMouseUp.rawValue
        let rightMouseDownMask = UInt64(1) << CGEventType.rightMouseDown.rawValue
        let rightMouseUpMask = UInt64(1) << CGEventType.rightMouseUp.rawValue
        let otherMouseDownMask = UInt64(1) << CGEventType.otherMouseDown.rawValue
        let otherMouseUpMask = UInt64(1) << CGEventType.otherMouseUp.rawValue
        
        let eventMask = leftMouseDownMask | leftMouseUpMask | 
                       rightMouseDownMask | rightMouseUpMask |
                       otherMouseDownMask | otherMouseUpMask
        
        eventTap = CGEvent.tapCreate(
            tap: .cgSessionEventTap,
            place: .headInsertEventTap,
            options: .listenOnly,
            eventsOfInterest: CGEventMask(eventMask),
            callback: { proxy, type, event, userInfo in
                let monitor = Unmanaged<ClickMonitor>.fromOpaque(userInfo!).takeUnretainedValue()
                monitor.handleMouseEvent(type: type, event: event)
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
        return true
    }
    
    private func handleMouseEvent(type: CGEventType, event: CGEvent) {
        let location = event.location
        let timestamp = (CFAbsoluteTimeGetCurrent() - startTime) * 1000
        
        var button = "left"
        var eventType = "click"
        
        switch type {
        case .leftMouseDown:
            button = "left"
            eventType = "mousedown"
        case .leftMouseUp:
            button = "left"
            eventType = "mouseup"
        case .rightMouseDown:
            button = "right"
            eventType = "mousedown"
        case .rightMouseUp:
            button = "right"
            eventType = "mouseup"
        case .otherMouseDown:
            let buttonNumber = event.getIntegerValueField(.mouseEventButtonNumber)
            button = buttonNumber == 2 ? "middle" : "other"
            eventType = "mousedown"
        case .otherMouseUp:
            let buttonNumber = event.getIntegerValueField(.mouseEventButtonNumber)
            button = buttonNumber == 2 ? "middle" : "other"
            eventType = "mouseup"
        default:
            return
        }
        
        let clickEvent = ClickEvent(
            x: location.x,
            y: location.y,
            timestamp: timestamp,
            button: button,
            type: eventType
        )
        
        if let data = try? JSONEncoder().encode(clickEvent),
           let jsonString = String(data: data, encoding: .utf8) {
            print(jsonString)
            fflush(stdout)
        }
    }
}

func startClickMonitoring() -> AppResponse {
    let success = ClickMonitor.shared.startMonitoring()
    if success {
        return AppResponse(success: true, result: "Click monitoring started", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Failed to start click monitoring - accessibility permissions required")
    }
}

func stopClickMonitoring() -> AppResponse {
    let success = ClickMonitor.shared.stopMonitoring()
    if success {
        return AppResponse(success: true, result: "Click monitoring stopped", error: nil)
    } else {
        return AppResponse(success: false, result: nil, error: "Failed to stop click monitoring")
    }
}


