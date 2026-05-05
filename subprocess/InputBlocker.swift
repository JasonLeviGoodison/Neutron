import Foundation
import ApplicationServices

class InputBlocker {
    static let shared = InputBlocker()
    
    private var eventTap: CFMachPort?
    private var runLoopSource: CFRunLoopSource?
    private var isBlocking = false
    
    private init() {}
    
    func startBlocking() -> Bool {
        guard !isBlocking else { return true }
        guard checkAccessibilityPermissions(promptUser: true) else { return false }
        
        let keyDownMask = UInt64(1) << CGEventType.keyDown.rawValue
        let keyUpMask   = UInt64(1) << CGEventType.keyUp.rawValue
        let eventMask   = keyDownMask | keyUpMask
        
        eventTap = CGEvent.tapCreate(
            tap: .cgSessionEventTap,
            place: .headInsertEventTap,
            options: .defaultTap,
            eventsOfInterest: CGEventMask(eventMask),
            callback: { proxy, type, event, _ in
                let srcPID: pid_t
                if #available(macOS 10.15, *) {
                    srcPID = pid_t(event.getIntegerValueField(.eventSourceUnixProcessID))
                } else {
                    let field = CGEventField(rawValue: 7)!
                    srcPID = pid_t(event.getIntegerValueField(field))
                }
                if srcPID == getpid() {
                    return Unmanaged.passUnretained(event)
                }
                if type == .keyDown {
                    let keyCode = event.getIntegerValueField(.keyboardEventKeycode)
                    if keyCode == 12 && event.flags.contains(.maskCommand) {
                        return Unmanaged.passUnretained(event)
                    }
                }
                return nil
            },
            userInfo: nil
        )
        
        guard let eventTap else { return false }
        
        runLoopSource = CFMachPortCreateRunLoopSource(kCFAllocatorDefault,
                                                      eventTap, 0)
        guard let runLoopSource else { return false }
        
        CFRunLoopAddSource(CFRunLoopGetCurrent(),
                           runLoopSource,
                           .commonModes)
        CGEvent.tapEnable(tap: eventTap, enable: true)
        isBlocking = true
        return true
    }
    
    func stopBlocking() -> Bool {
        guard isBlocking else { return true }
        
        if let eventTap {
            CGEvent.tapEnable(tap: eventTap, enable: false)
        }
        if let runLoopSource {
            CFRunLoopRemoveSource(CFRunLoopGetCurrent(),
                                  runLoopSource,
                                  .commonModes)
        }
        eventTap       = nil
        runLoopSource  = nil
        isBlocking     = false
        return true
    }
    
    func isCurrentlyBlocking() -> Bool { isBlocking }
}


